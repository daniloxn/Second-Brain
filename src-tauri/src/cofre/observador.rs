//! Observador em tempo real da pasta aberta: detecta alterações externas (agentes, outro
//! editor ou gerenciador de arquivos), agrupa rajadas e avisa a interface para recarregar.

use super::atividade::sincronizar_atividade_do_cofre;
use super::caminhos::texto_para_frontend;
use notify::{Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{self, RecvTimeoutError};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant, UNIX_EPOCH};
use tauri::Emitter;

const NOME_EVENTO_ALTERACAO: &str = "cofre://alteracao-externa";
const ATRASO_AGRUPAMENTO_MS: u64 = 220;
const INTERVALO_ESPERA_MS: u64 = 120;
const INTERVALO_CHECAGEM_RAIZ_MS: u64 = 1200;

const PASTAS_IGNORADAS: &[&str] = &[
    "node_modules",
    "target",
    "_sistema",
    "_segredos",
    "tarefas",
    "projetos",
    "documentos",
    "prompts",
    "skills",
];

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct PayloadAlteracaoExterna {
    raiz: String,
}

struct ControleDoObservador {
    raiz: PathBuf,
    ativo: Arc<AtomicBool>,
    _vigia: RecommendedWatcher,
}

/// Gerencia um observador ativo por janela, encerrando o anterior quando o usuário troca de pasta.
pub struct ObservadorDoCofre {
    controle: Mutex<Option<ControleDoObservador>>,
}

impl ObservadorDoCofre {
    pub fn novo() -> Self {
        Self {
            controle: Mutex::new(None),
        }
    }

    /// Passa a monitorar recursivamente `pasta_raiz`, emitindo eventos ao frontend quando arquivos mudarem.
    pub fn observar_pasta(&self, app: &tauri::AppHandle, pasta_raiz: &Path) -> Result<(), String> {
        let raiz_canonica = pasta_raiz.canonicalize().map_err(|erro| erro.to_string())?;
        let mut guarda = self
            .controle
            .lock()
            .map_err(|_| "falha ao acessar o observador do cofre".to_string())?;

        if let Some(atual) = guarda.as_ref() {
            if atual.raiz == raiz_canonica && atual.ativo.load(Ordering::Acquire) {
                return Ok(());
            }
        }

        if let Some(anterior) = guarda.take() {
            anterior.ativo.store(false, Ordering::Release);
        }

        let (transmissor, receptor) = mpsc::channel::<notify::Result<Event>>();
        let mut vigia = notify::recommended_watcher(move |resultado| {
            let _ = transmissor.send(resultado);
        })
        .map_err(|erro| format!("não foi possível iniciar observação da pasta: {erro}"))?;

        vigia
            .watch(&raiz_canonica, RecursiveMode::Recursive)
            .map_err(|erro| format!("não foi possível observar a pasta: {erro}"))?;

        let ativo = Arc::new(AtomicBool::new(true));
        let ativo_thread = Arc::clone(&ativo);
        let raiz_thread = raiz_canonica.clone();
        let app_copia = app.clone();

        std::thread::Builder::new()
            .name("observador-cofre".into())
            .spawn(move || {
                loop_observador(app_copia, raiz_thread, receptor, ativo_thread);
            })
            .map_err(|erro| format!("não foi possível criar thread do observador: {erro}"))?;

        *guarda = Some(ControleDoObservador {
            raiz: raiz_canonica,
            ativo,
            _vigia: vigia,
        });
        Ok(())
    }
}

fn loop_observador(
    app: tauri::AppHandle,
    raiz: PathBuf,
    receptor: mpsc::Receiver<notify::Result<Event>>,
    ativo: Arc<AtomicBool>,
) {
    let mut alteracao_pendente = false;
    let mut instante_ultima_mudanca = Instant::now();
    let mut ultima_checagem_raiz = Instant::now();

    while ativo.load(Ordering::Acquire) {
        match receptor.recv_timeout(Duration::from_millis(INTERVALO_ESPERA_MS)) {
            Ok(Ok(evento)) => {
                if evento_relevante_do_cofre(&evento, &raiz) {
                    alteracao_pendente = true;
                    instante_ultima_mudanca = Instant::now();
                }
            }
            Ok(Err(_)) => {
                alteracao_pendente = true;
                instante_ultima_mudanca = Instant::now();
            }
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => break,
        }

        if !ativo.load(Ordering::Acquire) {
            break;
        }

        if alteracao_pendente && instante_ultima_mudanca.elapsed() >= Duration::from_millis(ATRASO_AGRUPAMENTO_MS) {
            alteracao_pendente = false;
            emitir_alteracao(&app, &raiz);
            if !raiz.is_dir() {
                break;
            }
            ultima_checagem_raiz = Instant::now();
        } else if ultima_checagem_raiz.elapsed() >= Duration::from_millis(INTERVALO_CHECAGEM_RAIZ_MS) {
            ultima_checagem_raiz = Instant::now();
            if !raiz.is_dir() {
                emitir_alteracao(&app, &raiz);
                break;
            }
        }
    }
}

fn emitir_alteracao(app: &tauri::AppHandle, raiz: &Path) {
    sincronizar_atividade_do_cofre(app, raiz);
    let payload = PayloadAlteracaoExterna {
        raiz: texto_para_frontend(raiz),
    };
    let _ = app.emit(NOME_EVENTO_ALTERACAO, payload);
}

/// Filtra leituras puras e caminhos em pastas ocultas ou legadas ignoradas pela árvore.
pub(crate) fn evento_relevante_do_cofre(evento: &Event, raiz: &Path) -> bool {
    if matches!(evento.kind, EventKind::Access(_)) {
        return false;
    }
    if evento.paths.is_empty() {
        return true;
    }
    evento
        .paths
        .iter()
        .any(|caminho| caminho_visivel_no_cofre(caminho, raiz))
}

fn nome_ignorado(nome: &str) -> bool {
    nome.starts_with('.') || nome == "AGENTS.md" || PASTAS_IGNORADAS.contains(&nome)
}

fn caminho_visivel_no_cofre(caminho: &Path, raiz: &Path) -> bool {
    let relativo = caminho.strip_prefix(raiz).unwrap_or(caminho);
    for componente in relativo.components() {
        if let Component::Normal(parte) = componente {
            let nome = parte.to_string_lossy();
            if nome_ignorado(&nome) {
                return false;
            }
        }
    }
    true
}

/// Gera uma assinatura determinística dos arquivos e pastas visíveis no cofre.
/// Permite conferir rapidamente se houve alteração externa sem reconstruir o grafo à toa.
pub(crate) fn calcular_assinatura_do_cofre(raiz: &Path) -> Result<String, String> {
    if !raiz.is_dir() {
        return Ok("pasta-ausente".into());
    }

    let mut registros = Vec::new();
    coletar_registros_assinatura(raiz, raiz, 12, &mut registros);
    registros.sort_unstable();

    let mut hash: u64 = 0xcbf29ce484222325;
    for linha in registros {
        for byte in linha.as_bytes() {
            hash ^= *byte as u64;
            hash = hash.wrapping_mul(0x100000001b3);
        }
    }
    Ok(format!("{hash:016x}"))
}

fn coletar_registros_assinatura(raiz: &Path, pasta: &Path, profundidade: u8, saida: &mut Vec<String>) {
    if profundidade == 0 {
        return;
    }
    let Ok(entradas) = fs::read_dir(pasta) else {
        return;
    };

    for entrada in entradas.flatten() {
        let nome = entrada.file_name().to_string_lossy().into_owned();
        if nome_ignorado(&nome) {
            continue;
        }
        let Ok(tipo) = entrada.file_type() else {
            continue;
        };
        let caminho = entrada.path();
        let relativo = caminho
            .strip_prefix(raiz)
            .unwrap_or(&caminho)
            .to_string_lossy()
            .replace('\\', "/");

        if tipo.is_dir() {
            saida.push(format!("D|{relativo}"));
            coletar_registros_assinatura(raiz, &caminho, profundidade - 1, saida);
        } else if tipo.is_file() {
            let (tamanho, modificado_ns) = fs::metadata(&caminho)
                .map(|meta| {
                    let nanos = meta
                        .modified()
                        .ok()
                        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                        .map(|d| d.as_nanos())
                        .unwrap_or(0);
                    (meta.len(), nanos)
                })
                .unwrap_or((0, 0));
            saida.push(format!("F|{relativo}|{tamanho}|{modificado_ns}"));
        }
    }
}

#[cfg(test)]
mod testes {
    use super::*;
    use notify::event::{AccessKind, CreateKind, RemoveKind};

    #[test]
    fn filtra_eventos_irrelevantes_e_mantem_mudancas_de_notas() {
        let raiz = PathBuf::from("C:/CofreTeste");

        let leitura = Event {
            kind: EventKind::Access(AccessKind::Read),
            paths: vec![raiz.join("Nota.md")],
            attrs: Default::default(),
        };
        assert!(!evento_relevante_do_cofre(&leitura, &raiz));

        let git = Event {
            kind: EventKind::Create(CreateKind::File),
            paths: vec![raiz.join(".git").join("index.lock")],
            attrs: Default::default(),
        };
        assert!(!evento_relevante_do_cofre(&git, &raiz));

        let remocao_nota = Event {
            kind: EventKind::Remove(RemoveKind::File),
            paths: vec![raiz.join("Projetos").join("Plano.md")],
            attrs: Default::default(),
        };
        assert!(evento_relevante_do_cofre(&remocao_nota, &raiz));
    }

    #[test]
    fn assinatura_muda_ao_criar_editar_e_apagar_arquivo_por_fora() {
        let pasta = std::env::temp_dir().join(format!("segundo-cerebro-assinatura-{}", std::process::id()));
        let _ = fs::remove_dir_all(&pasta);
        fs::create_dir_all(pasta.join(".git")).unwrap();

        let inicial = calcular_assinatura_do_cofre(&pasta).unwrap();
        fs::write(pasta.join(".git").join("config"), "ignorar").unwrap();
        assert_eq!(inicial, calcular_assinatura_do_cofre(&pasta).unwrap());

        let nota = pasta.join("NotaExterna.md");
        fs::write(&nota, "# Oi\n").unwrap();
        let apos_criar = calcular_assinatura_do_cofre(&pasta).unwrap();
        assert_ne!(inicial, apos_criar);

        fs::write(&nota, "# Oi editado por agente\n").unwrap();
        let apos_editar = calcular_assinatura_do_cofre(&pasta).unwrap();
        assert_ne!(apos_criar, apos_editar);

        fs::remove_file(&nota).unwrap();
        let apos_apagar = calcular_assinatura_do_cofre(&pasta).unwrap();
        assert_eq!(inicial, apos_apagar);

        let _ = fs::remove_dir_all(&pasta);
    }
}
