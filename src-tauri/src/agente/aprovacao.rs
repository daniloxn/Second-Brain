//! Aprovação de edições na tela do agente, só para o Claude Code. Antes de cada edição o Claude Code chama um
//! gancho (o próprio executável do app com `--aprovar-ferramenta`), que deixa um pedido em uma pasta
//! temporária e espera a resposta do usuário. Este módulo tem os dois lados: o gancho e o vigia do app.
//! Não decide nada sozinho: a decisão vem da tela, ou de um "Sempre" dado antes na mesma sessão.

use serde::Serialize;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::Emitter;

/// Evento do Tauri com cada edição que espera a resposta do usuário. Espelha `src/agente/chamadasAgente.ts`.
pub const NOME_DO_EVENTO_DE_APROVACAO: &str = "agente-aprovacao";

/// Argumento que faz o executável do app agir como gancho, sem abrir janela.
pub const ARGUMENTO_DO_GANCHO: &str = "--aprovar-ferramenta";

/// Variável de ambiente com a pasta de troca de arquivos. Sem ela, o gancho não interfere.
pub const VARIAVEL_DA_PASTA: &str = "SEGUNDO_CEREBRO_APROVACOES";

/// Quanto tempo o gancho espera uma resposta. Passou disso, a edição é negada.
const LIMITE_DE_ESPERA: Duration = Duration::from_secs(10 * 60);

/// Intervalo entre duas olhadas na pasta de troca.
const INTERVALO_DA_ESPERA: Duration = Duration::from_millis(150);

const FINAL_DO_PEDIDO: &str = ".pedido.json";
const FINAL_DA_RESPOSTA: &str = ".resposta";

/// Edição esperando resposta. Espelha `PedidoDeAprovacao` em `src/agente/contratoAgente.ts`.
#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct PedidoDeAprovacao {
    pub id_da_rodada: String,
    pub id_do_pedido: String,
    pub ferramenta: String,
    /// Frase curta do que o agente quer fazer, ex.: "Editar notas/ideias.md".
    pub resumo: String,
}

/// Sessão da rodada em andamento: onde trocar arquivos e quais ferramentas o usuário liberou com "Sempre".
struct SessaoDeAprovacao {
    pasta: PathBuf,
    comando_do_gancho: String,
    ferramentas_liberadas: HashSet<String>,
    ferramenta_de_cada_pedido: HashMap<String, String>,
}

/// Só há uma rodada de edição por vez na tela, então uma sessão global basta.
static SESSAO: Mutex<Option<SessaoDeAprovacao>> = Mutex::new(None);

fn travar_sessao() -> std::sync::MutexGuard<'static, Option<SessaoDeAprovacao>> {
    SESSAO.lock().unwrap_or_else(|erro| erro.into_inner())
}

/// Pasta e comando do gancho da rodada atual, para o executor passar ao Claude Code. None sem sessão.
pub fn sessao_ativa() -> Option<(PathBuf, String)> {
    travar_sessao().as_ref().map(|sessao| (sessao.pasta.clone(), sessao.comando_do_gancho.clone()))
}

/// Encerra a sessão ao sair do escopo: para o vigia e apaga a pasta de troca.
pub struct GuardaDaSessao {
    parar: Arc<AtomicBool>,
    pasta: PathBuf,
}

impl Drop for GuardaDaSessao {
    fn drop(&mut self) {
        self.parar.store(true, Ordering::Relaxed);
        *travar_sessao() = None;
        let _ = std::fs::remove_dir_all(&self.pasta);
    }
}

/// Abre a sessão da rodada e começa a vigiar os pedidos do gancho. Devolve None se não der para criar a pasta.
pub fn iniciar_sessao(app: &tauri::AppHandle, id_da_rodada: &str) -> Option<GuardaDaSessao> {
    let executavel = std::env::current_exe().ok()?;
    // O Claude Code roda o gancho por um shell: barras normais e aspas evitam problema com espaços no caminho.
    let comando_do_gancho = format!("\"{}\" {ARGUMENTO_DO_GANCHO}", executavel.to_string_lossy().replace('\\', "/"));
    let pasta = std::env::temp_dir().join(format!("segundo-cerebro-aprovacoes-{}", std::process::id()));
    std::fs::create_dir_all(&pasta).ok()?;
    *travar_sessao() = Some(SessaoDeAprovacao {
        pasta: pasta.clone(),
        comando_do_gancho,
        ferramentas_liberadas: HashSet::new(),
        ferramenta_de_cada_pedido: HashMap::new(),
    });

    let parar = Arc::new(AtomicBool::new(false));
    let parar_do_vigia = Arc::clone(&parar);
    let app = app.clone();
    let pasta_do_vigia = pasta.clone();
    let id_da_rodada = id_da_rodada.to_string();
    std::thread::spawn(move || vigiar_pedidos(&app, &pasta_do_vigia, &id_da_rodada, &parar_do_vigia));
    Some(GuardaDaSessao { parar, pasta })
}

/// Olha a pasta de troca até a rodada acabar. Pedido de ferramenta já liberada é respondido na hora;
/// os outros viram evento para a tela.
fn vigiar_pedidos(app: &tauri::AppHandle, pasta: &Path, id_da_rodada: &str, parar: &AtomicBool) {
    let mut vistos: HashSet<String> = HashSet::new();
    while !parar.load(Ordering::Relaxed) {
        for id_do_pedido in ids_dos_pedidos_novos(pasta, &vistos) {
            vistos.insert(id_do_pedido.clone());
            let Some(entrada) = ler_entrada_do_gancho(pasta, &id_do_pedido) else { continue };
            let ferramenta = entrada["tool_name"].as_str().unwrap_or("ferramenta").to_string();
            let ja_liberada = {
                let mut sessao = travar_sessao();
                let Some(sessao) = sessao.as_mut() else { return };
                sessao.ferramenta_de_cada_pedido.insert(id_do_pedido.clone(), ferramenta.clone());
                sessao.ferramentas_liberadas.contains(&ferramenta)
            };
            if ja_liberada {
                let _ = escrever_resposta(pasta, &id_do_pedido, "permitir");
                continue;
            }
            let _ = app.emit(NOME_DO_EVENTO_DE_APROVACAO, PedidoDeAprovacao {
                id_da_rodada: id_da_rodada.to_string(),
                id_do_pedido,
                resumo: resumo_da_ferramenta(&ferramenta, &entrada["tool_input"]),
                ferramenta,
            });
        }
        std::thread::sleep(INTERVALO_DA_ESPERA);
    }
}

/// Ids dos pedidos que apareceram na pasta e ainda não foram vistos.
fn ids_dos_pedidos_novos(pasta: &Path, vistos: &HashSet<String>) -> Vec<String> {
    let Ok(arquivos) = std::fs::read_dir(pasta) else { return Vec::new() };
    arquivos
        .filter_map(|arquivo| arquivo.ok()?.file_name().into_string().ok())
        .filter_map(|nome| nome.strip_suffix(FINAL_DO_PEDIDO).map(str::to_string))
        .filter(|id| !vistos.contains(id))
        .collect()
}

fn ler_entrada_do_gancho(pasta: &Path, id_do_pedido: &str) -> Option<Value> {
    let texto = std::fs::read_to_string(pasta.join(format!("{id_do_pedido}{FINAL_DO_PEDIDO}"))).ok()?;
    serde_json::from_str(&texto).ok()
}

/// Id vindo da tela vira parte de um nome de arquivo: só letras, números e hífen, para não sair da pasta.
fn id_do_pedido_e_valido(id: &str) -> bool {
    !id.is_empty() && id.len() <= 64 && id.chars().all(|letra| letra.is_ascii_alphanumeric() || letra == '-')
}

/// Grava a resposta ("permitir" ou "negar") por um arquivo temporário e um rename, para o gancho
/// nunca ler a resposta pela metade.
fn escrever_resposta(pasta: &Path, id_do_pedido: &str, decisao: &str) -> Result<(), String> {
    let temporario = pasta.join(format!("{id_do_pedido}.tmp"));
    std::fs::write(&temporario, decisao).map_err(|erro| erro.to_string())?;
    std::fs::rename(&temporario, pasta.join(format!("{id_do_pedido}{FINAL_DA_RESPOSTA}"))).map_err(|erro| erro.to_string())
}

/// Resposta do usuário a uma edição: "permitir", "negar" ou "sempre" (permite esta ferramenta até o fim da rodada).
#[tauri::command]
pub fn responder_aprovacao_do_agente(id_do_pedido: String, decisao: String) -> Result<(), String> {
    if !id_do_pedido_e_valido(&id_do_pedido) {
        return Err("pedido de aprovação inválido".into());
    }
    let resposta_ao_gancho = match decisao.as_str() {
        "permitir" | "sempre" => "permitir",
        "negar" => "negar",
        _ => return Err("decisão desconhecida".into()),
    };
    let mut sessao = travar_sessao();
    let sessao = sessao.as_mut().ok_or("nenhuma rodada esperando aprovação")?;
    if decisao == "sempre" {
        if let Some(ferramenta) = sessao.ferramenta_de_cada_pedido.get(&id_do_pedido) {
            sessao.ferramentas_liberadas.insert(ferramenta.clone());
        }
    }
    escrever_resposta(&sessao.pasta, &id_do_pedido, resposta_ao_gancho)
}

/// Frase curta do que a ferramenta vai fazer, com o arquivo quando o Claude Code informa um.
fn resumo_da_ferramenta(ferramenta: &str, entrada: &Value) -> String {
    let arquivo = entrada["file_path"].as_str().or_else(|| entrada["notebook_path"].as_str());
    let verbo = match ferramenta {
        "Write" => "Escrever",
        "Edit" | "MultiEdit" | "NotebookEdit" => "Editar",
        _ => "Usar",
    };
    match arquivo {
        Some(caminho) => format!("{verbo} {caminho}"),
        None => format!("{verbo} ({ferramenta})"),
    }
}

/// Configuração `--settings` que liga o gancho às ferramentas de edição. As outras ferramentas seguem o modo normal.
pub fn configuracao_do_gancho(comando_do_gancho: &str) -> String {
    json!({
        "hooks": { "PreToolUse": [{
            "matcher": "Write|Edit|MultiEdit|NotebookEdit",
            "hooks": [{ "type": "command", "command": comando_do_gancho }]
        }]}
    })
    .to_string()
}

/// JSON que o Claude Code espera do gancho para permitir ou negar a ferramenta.
fn saida_do_gancho(permitir: bool, motivo: &str) -> String {
    json!({ "hookSpecificOutput": {
        "hookEventName": "PreToolUse",
        "permissionDecision": if permitir { "allow" } else { "deny" },
        "permissionDecisionReason": motivo,
    }})
    .to_string()
}

/// Lado do gancho: lê o pedido do Claude Code na entrada padrão, deixa na pasta de troca e espera a resposta.
/// Sem a variável de ambiente (ou sem pasta), não imprime nada e o Claude Code segue o fluxo normal.
pub fn rodar_gancho() {
    let Some(pasta) = std::env::var_os(VARIAVEL_DA_PASTA).map(PathBuf::from).filter(|pasta| pasta.is_dir()) else { return };
    let mut entrada = String::new();
    if std::io::stdin().read_to_string(&mut entrada).is_err() || serde_json::from_str::<Value>(&entrada).is_err() {
        return;
    }
    let id_do_pedido = format!(
        "{}-{}",
        std::process::id(),
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|tempo| tempo.as_nanos()).unwrap_or(0)
    );
    let temporario = pasta.join(format!("{id_do_pedido}.entrada"));
    let pedido = pasta.join(format!("{id_do_pedido}{FINAL_DO_PEDIDO}"));
    if std::fs::write(&temporario, &entrada).and_then(|_| std::fs::rename(&temporario, &pedido)).is_err() {
        return;
    }

    let arquivo_da_resposta = pasta.join(format!("{id_do_pedido}{FINAL_DA_RESPOSTA}"));
    let inicio = Instant::now();
    let decisao = loop {
        if let Ok(texto) = std::fs::read_to_string(&arquivo_da_resposta) {
            break texto.trim().to_string();
        }
        if inicio.elapsed() > LIMITE_DE_ESPERA {
            break "tempo".to_string();
        }
        std::thread::sleep(INTERVALO_DA_ESPERA);
    };
    let _ = std::fs::remove_file(&pedido);
    let _ = std::fs::remove_file(&arquivo_da_resposta);
    let saida = match decisao.as_str() {
        "permitir" => saida_do_gancho(true, "Permitido pelo usuário"),
        "tempo" => saida_do_gancho(false, "Sem resposta do usuário a tempo"),
        _ => saida_do_gancho(false, "Negado pelo usuário"),
    };
    println!("{saida}");
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn resumo_mostra_o_arquivo_da_edicao() {
        let entrada = json!({ "file_path": "C:/cofre/notas/ideias.md" });
        assert_eq!(resumo_da_ferramenta("Write", &entrada), "Escrever C:/cofre/notas/ideias.md");
        assert_eq!(resumo_da_ferramenta("Edit", &entrada), "Editar C:/cofre/notas/ideias.md");
        assert_eq!(resumo_da_ferramenta("Edit", &json!({})), "Editar (Edit)");
    }

    #[test]
    fn id_do_pedido_recusa_caminhos() {
        assert!(id_do_pedido_e_valido("1234-98765"));
        assert!(!id_do_pedido_e_valido(""));
        assert!(!id_do_pedido_e_valido("../fora"));
        assert!(!id_do_pedido_e_valido("a\\b"));
    }

    #[test]
    fn saida_do_gancho_tem_a_decisao_no_formato_do_claude() {
        let permitido: Value = serde_json::from_str(&saida_do_gancho(true, "ok")).unwrap();
        assert_eq!(permitido["hookSpecificOutput"]["permissionDecision"], "allow");
        let negado: Value = serde_json::from_str(&saida_do_gancho(false, "não")).unwrap();
        assert_eq!(negado["hookSpecificOutput"]["permissionDecision"], "deny");
        assert_eq!(negado["hookSpecificOutput"]["hookEventName"], "PreToolUse");
    }

    #[test]
    fn configuracao_liga_o_gancho_so_as_ferramentas_de_edicao() {
        let configuracao: Value = serde_json::from_str(&configuracao_do_gancho("\"C:/app.exe\" --aprovar-ferramenta")).unwrap();
        let entrada = &configuracao["hooks"]["PreToolUse"][0];
        assert_eq!(entrada["matcher"], "Write|Edit|MultiEdit|NotebookEdit");
        assert_eq!(entrada["hooks"][0]["command"], "\"C:/app.exe\" --aprovar-ferramenta");
    }

    #[test]
    fn pedido_novo_aparece_uma_vez_e_resposta_chega_inteira() {
        let pasta = std::env::temp_dir().join(format!("segundo-cerebro-teste-aprovacao-{}", std::process::id()));
        std::fs::create_dir_all(&pasta).unwrap();
        std::fs::write(pasta.join("7-1.pedido.json"), r#"{"tool_name":"Write"}"#).unwrap();
        let mut vistos = HashSet::new();
        assert_eq!(ids_dos_pedidos_novos(&pasta, &vistos), vec!["7-1".to_string()]);
        vistos.insert("7-1".to_string());
        assert!(ids_dos_pedidos_novos(&pasta, &vistos).is_empty());
        escrever_resposta(&pasta, "7-1", "permitir").unwrap();
        assert_eq!(std::fs::read_to_string(pasta.join("7-1.resposta")).unwrap(), "permitir");
        let _ = std::fs::remove_dir_all(&pasta);
    }
}
