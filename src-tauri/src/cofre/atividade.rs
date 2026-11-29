//! Registro de atividade do cofre: contabiliza notas criadas, editadas e apagadas
//! (pelo próprio app ou por agentes/editores externos no disco) e gera série para gráfico.

use super::caminhos::raiz_do_cofre_ativo;
use crate::notas::indice::{coletar_caminhos_de_notas, nome_sem_extensao, PROFUNDIDADE_DE_BUSCA_DE_NOTAS};
use chrono::{Duration as ChronoDuration, Local, TimeZone};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;

const LIMITE_REGISTROS_SALVOS: usize = 500;
const LIMITE_REGISTROS_TELA: usize = 80;
const JANELA_SUPRESSAO_MS: u64 = 3500;

#[derive(Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContadoresDeAtividade {
    pub criadas: u64,
    pub editadas: u64,
    pub apagadas: u64,
    pub total: u64,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegistroDeAlteracao {
    pub id: String,
    pub data_hora_ms: u64,
    pub tipo: String,
    pub caminho: String,
    pub nome_da_nota: String,
    pub autor: String,
    pub origem: String,
    pub detalhe: Option<String>,
}

#[derive(Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
struct SnapshotNota {
    tamanho: u64,
    modificado_ns: u128,
}

#[derive(Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct BancoDeAtividade {
    contadores: ContadoresDeAtividade,
    snapshot: HashMap<String, SnapshotNota>,
    snapshot_inicializado: bool,
    registros: Vec<RegistroDeAlteracao>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiaDeAtividadeDto {
    pub dia: String,
    pub rotulo: String,
    pub criadas: u64,
    pub editadas: u64,
    pub apagadas: u64,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResumoDeAtividadeDto {
    pub totais: ContadoresDeAtividade,
    pub ultimos_dias: Vec<DiaDeAtividadeDto>,
    pub recentes: Vec<RegistroDeAlteracao>,
}

struct SupressaoRecente {
    caminho_rel: String,
    expira_em_ms: u64,
}

/// Coordena gravações concorrentes no arquivo de atividade e suprime ecos do observador para ações do app.
pub struct RegistroDeAtividade {
    trava_arquivo: Mutex<()>,
    supressoes: Mutex<Vec<SupressaoRecente>>,
}

impl RegistroDeAtividade {
    pub fn novo() -> Self {
        Self {
            trava_arquivo: Mutex::new(()),
            supressoes: Mutex::new(Vec::new()),
        }
    }

    fn marcar_supressao(&self, caminho_rel: &str) {
        let agora = agora_ms();
        if let Ok(mut lista) = self.supressoes.lock() {
            lista.retain(|item| item.expira_em_ms > agora);
            lista.push(SupressaoRecente {
                caminho_rel: normalizar_relativo_chave(caminho_rel),
                expira_em_ms: agora + JANELA_SUPRESSAO_MS,
            });
        }
    }

    fn foi_suprimido_recentemente(&self, caminho_rel: &str) -> bool {
        let agora = agora_ms();
        let chave = normalizar_relativo_chave(caminho_rel);
        let Ok(mut lista) = self.supressoes.lock() else {
            return false;
        };
        lista.retain(|item| item.expira_em_ms > agora);
        if let Some(pos) = lista.iter().position(|item| item.caminho_rel == chave) {
            lista.swap_remove(pos);
            return true;
        }
        false
    }
}

fn agora_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn normalizar_relativo(raiz: &Path, caminho: &Path) -> Option<String> {
    let relativo = caminho.strip_prefix(raiz).ok()?;
    Some(relativo.to_string_lossy().replace('\\', "/"))
}

fn normalizar_relativo_chave(relativo: &str) -> String {
    if cfg!(windows) {
        relativo.to_lowercase()
    } else {
        relativo.to_string()
    }
}

fn hash_fnv1a(texto: &str) -> String {
    let mut hash: u64 = 0xcbf29ce484222325;
    for byte in texto.as_bytes() {
        hash ^= *byte as u64;
        hash = hash.wrapping_mul(0x100000001b3);
    }
    format!("{hash:016x}")
}

fn arquivo_de_atividade(app: &tauri::AppHandle, raiz: &Path) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    let chave_raiz = normalizar_relativo_chave(&raiz.to_string_lossy().replace('\\', "/"));
    Ok(dir.join("atividade").join(format!("{}.json", hash_fnv1a(&chave_raiz))))
}

fn ler_banco(arquivo: &Path) -> BancoDeAtividade {
    fs::read_to_string(arquivo)
        .ok()
        .and_then(|texto| serde_json::from_str::<BancoDeAtividade>(&texto).ok())
        .unwrap_or_default()
}

fn salvar_banco(arquivo: &Path, banco: &BancoDeAtividade) -> Result<(), String> {
    if let Some(pasta) = arquivo.parent() {
        fs::create_dir_all(pasta).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(banco).map_err(|e| e.to_string())?;
    fs::write(arquivo, json).map_err(|e| e.to_string())
}

fn ler_snapshot_arquivo(caminho: &Path) -> Option<SnapshotNota> {
    let meta = fs::metadata(caminho).ok()?;
    let modificado_ns = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    Some(SnapshotNota {
        tamanho: meta.len(),
        modificado_ns,
    })
}

fn coletar_snapshot_atual(raiz: &Path) -> HashMap<String, SnapshotNota> {
    let mut caminhos = Vec::new();
    coletar_caminhos_de_notas(raiz, PROFUNDIDADE_DE_BUSCA_DE_NOTAS, &mut caminhos);
    let mut mapa = HashMap::new();
    for caminho in caminhos {
        if caminho.file_name().map(|n| n == "AGENTS.md").unwrap_or(false) {
            continue;
        }
        let Some(relativo) = normalizar_relativo(raiz, &caminho) else {
            continue;
        };
        if let Some(snap) = ler_snapshot_arquivo(&caminho) {
            mapa.insert(relativo, snap);
        }
    }
    mapa
}

fn adicionar_registro(
    banco: &mut BancoDeAtividade,
    tipo: &str,
    relativo: String,
    autor: &str,
    origem: &str,
    detalhe: Option<String>,
) {
    let timestamp = agora_ms();
    match tipo {
        "criada" => banco.contadores.criadas += 1,
        "editada" => banco.contadores.editadas += 1,
        "apagada" => banco.contadores.apagadas += 1,
        _ => {}
    }
    banco.contadores.total += 1;

    let nome_da_nota = nome_sem_extensao(Path::new(&relativo));
    let id = format!("{timestamp}-{}-{}", banco.contadores.total, hash_fnv1a(&relativo));
    banco.registros.insert(
        0,
        RegistroDeAlteracao {
            id,
            data_hora_ms: timestamp,
            tipo: tipo.to_string(),
            caminho: relativo,
            nome_da_nota,
            autor: autor.to_string(),
            origem: origem.to_string(),
            detalhe,
        },
    );
    if banco.registros.len() > LIMITE_REGISTROS_SALVOS {
        banco.registros.truncate(LIMITE_REGISTROS_SALVOS);
    }
}

/// Registra uma ação iniciada dentro da própria interface (autor = "Você (App)").
pub(crate) fn registrar_acao_no_app(
    app: &tauri::AppHandle,
    raiz: &Path,
    tipo: &str,
    caminho_absoluto: &Path,
    detalhe: Option<String>,
) {
    let Ok(arquivo) = arquivo_de_atividade(app, raiz) else {
        return;
    };
    let Some(relativo) = normalizar_relativo(raiz, caminho_absoluto) else {
        return;
    };
    if !relativo.to_lowercase().ends_with(".md") {
        return;
    }

    let estado = app.try_state::<RegistroDeAtividade>();
    if let Some(ref reg) = estado {
        reg.marcar_supressao(&relativo);
    }
    let _trava = estado.as_ref().and_then(|r| r.trava_arquivo.lock().ok());

    let mut banco = ler_banco(&arquivo);
    if !banco.snapshot_inicializado {
        banco.snapshot = coletar_snapshot_atual(raiz);
        banco.snapshot_inicializado = true;
    }

    if tipo == "apagada" {
        banco.snapshot.remove(&relativo);
    } else if let Some(snap) = ler_snapshot_arquivo(caminho_absoluto) {
        banco.snapshot.insert(relativo.clone(), snap);
    }

    adicionar_registro(&mut banco, tipo, relativo, "Você (App)", "app", detalhe);
    let _ = salvar_banco(&arquivo, &banco);
}

/// Atualiza o mapa de snapshots para renomeações/movimentações feitas no app e registra os eventos.
pub(crate) fn registrar_renomeacao_ou_movimento_no_app(
    app: &tauri::AppHandle,
    raiz: &Path,
    tipo: &str,
    antigo_absoluto: &Path,
    novo_absoluto: &Path,
) {
    let Ok(arquivo) = arquivo_de_atividade(app, raiz) else {
        return;
    };
    let Some(rel_antigo) = normalizar_relativo(raiz, antigo_absoluto) else {
        return;
    };
    let Some(rel_novo) = normalizar_relativo(raiz, novo_absoluto) else {
        return;
    };

    let estado = app.try_state::<RegistroDeAtividade>();
    if let Some(ref reg) = estado {
        reg.marcar_supressao(&rel_antigo);
        reg.marcar_supressao(&rel_novo);
    }
    let _trava = estado.as_ref().and_then(|r| r.trava_arquivo.lock().ok());

    let mut banco = ler_banco(&arquivo);
    if novo_absoluto.is_file() && rel_novo.to_lowercase().ends_with(".md") {
        banco.snapshot.remove(&rel_antigo);
        if let Some(snap) = ler_snapshot_arquivo(novo_absoluto) {
            banco.snapshot.insert(rel_novo.clone(), snap);
        }
        adicionar_registro(
            &mut banco,
            tipo,
            rel_novo,
            "Você (App)",
            "app",
            Some(format!("De {rel_antigo}")),
        );
    } else if novo_absoluto.is_dir() {
        let prefixo_antigo = format!("{rel_antigo}/");
        let chaves_antigas: Vec<String> = banco
            .snapshot
            .keys()
            .filter(|chave| chave.starts_with(&prefixo_antigo))
            .cloned()
            .collect();
        for chave in chaves_antigas {
            if let Some(snap) = banco.snapshot.remove(&chave) {
                let sufixo = chave.trim_start_matches(&prefixo_antigo);
                let destino_rel = format!("{rel_novo}/{sufixo}");
                if let Some(ref reg) = estado {
                    reg.marcar_supressao(&chave);
                    reg.marcar_supressao(&destino_rel);
                }
                banco.snapshot.insert(destino_rel.clone(), snap);
                adicionar_registro(
                    &mut banco,
                    tipo,
                    destino_rel,
                    "Você (App)",
                    "app",
                    Some(format!("De {chave}")),
                );
            }
        }
    }
    let _ = salvar_banco(&arquivo, &banco);
}

/// Compara os arquivos `.md` atuais do cofre com o último snapshot e registra mudanças externas.
pub(crate) fn sincronizar_atividade_do_cofre(app: &tauri::AppHandle, raiz: &Path) {
    if !raiz.is_dir() {
        return;
    }
    let Ok(arquivo) = arquivo_de_atividade(app, raiz) else {
        return;
    };
    let estado = app.try_state::<RegistroDeAtividade>();
    let _trava = estado.as_ref().and_then(|r| r.trava_arquivo.lock().ok());

    let mut banco = ler_banco(&arquivo);
    let atual = coletar_snapshot_atual(raiz);

    if !banco.snapshot_inicializado {
        banco.snapshot = atual;
        banco.snapshot_inicializado = true;
        let _ = salvar_banco(&arquivo, &banco);
        return;
    }

    let houve_mudanca = aplicar_diff_no_banco(&mut banco, &atual, |relativo| {
        estado
            .as_ref()
            .map(|r| r.foi_suprimido_recentemente(relativo))
            .unwrap_or(false)
    });

    if houve_mudanca {
        let _ = salvar_banco(&arquivo, &banco);
    }
}

fn aplicar_diff_no_banco<F>(
    banco: &mut BancoDeAtividade,
    atual: &HashMap<String, SnapshotNota>,
    mut suprimido: F,
) -> bool
where
    F: FnMut(&str) -> bool,
{
    let mut removidas: Vec<String> = banco
        .snapshot
        .keys()
        .filter(|caminho| !atual.contains_key(*caminho))
        .cloned()
        .collect();
    removidas.sort();

    let mut criadas: Vec<String> = atual
        .keys()
        .filter(|caminho| !banco.snapshot.contains_key(*caminho))
        .cloned()
        .collect();
    criadas.sort();

    let mut editadas: Vec<String> = atual
        .iter()
        .filter_map(|(caminho, snap_atual)| {
            banco
                .snapshot
                .get(caminho)
                .filter(|snap_anterior| *snap_anterior != snap_atual)
                .map(|_| caminho.clone())
        })
        .collect();
    editadas.sort();

    if removidas.is_empty() && criadas.is_empty() && editadas.is_empty() {
        return false;
    }

    for caminho in removidas {
        if !suprimido(&caminho) {
            adicionar_registro(banco, "apagada", caminho, "Externo (agente / editor)", "externo", None);
        }
    }
    for caminho in criadas {
        if !suprimido(&caminho) {
            adicionar_registro(banco, "criada", caminho, "Externo (agente / editor)", "externo", None);
        }
    }
    for caminho in editadas {
        if !suprimido(&caminho) {
            adicionar_registro(banco, "editada", caminho, "Externo (agente / editor)", "externo", None);
        }
    }

    banco.snapshot = atual.clone();
    true
}

fn montar_ultimos_dias(registros: &[RegistroDeAlteracao]) -> Vec<DiaDeAtividadeDto> {
    let hoje = Local::now().date_naive();
    let mut serie = BTreeMap::new();
    for deslocamento in (0..7).rev() {
        let data = hoje - ChronoDuration::days(deslocamento);
        let chave = data.format("%Y-%m-%d").to_string();
        let rotulo = data.format("%d/%m").to_string();
        serie.insert(
            chave.clone(),
            DiaDeAtividadeDto {
                dia: chave,
                rotulo,
                criadas: 0,
                editadas: 0,
                apagadas: 0,
            },
        );
    }

    for registro in registros {
        let Some(dt) = Local.timestamp_millis_opt(registro.data_hora_ms as i64).single() else {
            continue;
        };
        let chave = dt.date_naive().format("%Y-%m-%d").to_string();
        if let Some(dia) = serie.get_mut(&chave) {
            match registro.tipo.as_str() {
                "criada" => dia.criadas += 1,
                "editada" => dia.editadas += 1,
                "apagada" => dia.apagadas += 1,
                _ => {}
            }
        }
    }

    serie.into_values().collect()
}

/// Devolve contadores totais, série dos últimos 7 dias e lista das alterações recentes do cofre.
#[tauri::command]
pub fn resumo_de_atividade(app: tauri::AppHandle) -> Result<ResumoDeAtividadeDto, String> {
    let raiz = raiz_do_cofre_ativo(&app)?;
    sincronizar_atividade_do_cofre(&app, &raiz);
    let arquivo = arquivo_de_atividade(&app, &raiz)?;
    let banco = ler_banco(&arquivo);

    let ultimos_dias = montar_ultimos_dias(&banco.registros);
    let recentes = banco
        .registros
        .into_iter()
        .take(LIMITE_REGISTROS_TELA)
        .collect();

    Ok(ResumoDeAtividadeDto {
        totais: banco.contadores,
        ultimos_dias,
        recentes,
    })
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn diff_detecta_criada_editada_e_apagada_e_atualiza_contadores() {
        let mut banco = BancoDeAtividade::default();
        banco.snapshot_inicializado = true;
        banco.snapshot.insert("A.md".into(), SnapshotNota { tamanho: 10, modificado_ns: 100 });
        banco.snapshot.insert("B.md".into(), SnapshotNota { tamanho: 20, modificado_ns: 200 });

        let mut atual = HashMap::new();
        atual.insert("A.md".into(), SnapshotNota { tamanho: 18, modificado_ns: 150 });
        atual.insert("C.md".into(), SnapshotNota { tamanho: 30, modificado_ns: 300 });

        let mudou = aplicar_diff_no_banco(&mut banco, &atual, |_| false);
        assert!(mudou);
        assert_eq!(banco.contadores.criadas, 1);
        assert_eq!(banco.contadores.editadas, 1);
        assert_eq!(banco.contadores.apagadas, 1);
        assert_eq!(banco.contadores.total, 3);
        assert_eq!(banco.registros.len(), 3);
        assert!(banco.registros.iter().all(|r| r.origem == "externo"));
    }
}
