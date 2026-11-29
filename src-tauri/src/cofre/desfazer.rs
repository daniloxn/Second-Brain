//! Pilha de desfazer (Ctrl+Z) por cofre: armazena a última operação reversível de arquivo,
//! pasta ou conteúdo realizada no aplicativo e permite restaurar o estado anterior com segurança.

use super::atividade::{registrar_acao_no_app, registrar_renomeacao_ou_movimento_no_app};
use super::caminhos::{caminho_dentro_da_raiz, raiz_do_cofre_ativo, texto_para_frontend};
use crate::notas::comandos::caminho_do_arquivo_de_metadados;
use crate::notas::historico::registrar_versao_se_mudou;
use crate::notas::indice::{coletar_caminhos_de_notas, e_arquivo_de_nota, PROFUNDIDADE_DE_BUSCA_DE_NOTAS};
use crate::notas::metadados::atualizar_caminho_nos_metadados;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use tauri::Manager;

const LIMITE_PILHA_DESFAZER: usize = 40;
static CONTADOR_BACKUP: AtomicU64 = AtomicU64::new(1);

#[derive(Clone)]
pub(crate) enum AcaoReversivel {
    MoverOuRenomear {
        caminho_antes: String,
        caminho_depois: String,
        descricao: String,
    },
    CriarArquivo {
        caminho_criado: String,
        descricao: String,
    },
    CriarPasta {
        caminho_criado: String,
        descricao: String,
    },
    RestaurarConteudo {
        caminho: String,
        conteudo_anterior: String,
        descricao: String,
    },
    RestaurarExclusao {
        pasta_backup: PathBuf,
        destino_original: String,
        era_pasta: bool,
        descricao: String,
    },
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResultadoDesfazerDto {
    pub desfeito: bool,
    pub descricao: String,
    pub caminho_selecionado: Option<String>,
    pub caminho_removido: Option<String>,
}

/// Mantém em memória a pilha de operações reversíveis separada por pasta do cofre.
pub struct PilhaDeDesfazer {
    por_cofre: Mutex<HashMap<String, Vec<AcaoReversivel>>>,
}

impl PilhaDeDesfazer {
    pub fn novo() -> Self {
        Self {
            por_cofre: Mutex::new(HashMap::new()),
        }
    }

    pub(crate) fn empilhar(&self, raiz: &Path, acao: AcaoReversivel) {
        let chave = chave_cofre(raiz);
        let Ok(mut mapa) = self.por_cofre.lock() else {
            return;
        };
        let pilha = mapa.entry(chave).or_default();
        pilha.push(acao);
        while pilha.len() > LIMITE_PILHA_DESFAZER {
            let removida = pilha.remove(0);
            limpar_backup_se_houver(removida);
        }
    }

    pub(crate) fn desempilhar(&self, raiz: &Path) -> Option<AcaoReversivel> {
        let chave = chave_cofre(raiz);
        let Ok(mut mapa) = self.por_cofre.lock() else {
            return None;
        };
        mapa.get_mut(&chave)?.pop()
    }
}

fn chave_cofre(raiz: &Path) -> String {
    let texto = raiz.to_string_lossy().replace('\\', "/");
    if cfg!(windows) {
        texto.to_lowercase()
    } else {
        texto
    }
}

fn limpar_backup_se_houver(acao: AcaoReversivel) {
    if let AcaoReversivel::RestaurarExclusao { pasta_backup, .. } = acao {
        let _ = fs::remove_dir_all(pasta_backup);
    }
}

/// Cria uma cópia de segurança em `app_config_dir()/desfazer/` antes de apagar um arquivo ou pasta.
pub(crate) fn preparar_backup_exclusao(
    app: &tauri::AppHandle,
    alvo: &Path,
) -> Result<(PathBuf, bool), String> {
    let dir_config = app.path().app_config_dir().map_err(|e| e.to_string())?;
    let sequencia = CONTADOR_BACKUP.fetch_add(1, Ordering::Relaxed);
    let pasta_backup = dir_config.join("desfazer").join(format!("item-{sequencia}"));
    let destino_backup = pasta_backup.join("conteudo");
    let era_pasta = alvo.is_dir();

    if era_pasta {
        copiar_pasta_recursiva(alvo, &destino_backup)?;
    } else {
        fs::create_dir_all(&pasta_backup).map_err(|e| e.to_string())?;
        fs::copy(alvo, &destino_backup).map_err(|e| e.to_string())?;
    }
    Ok((pasta_backup, era_pasta))
}

fn copiar_pasta_recursiva(origem: &Path, destino: &Path) -> Result<(), String> {
    fs::create_dir_all(destino).map_err(|e| e.to_string())?;
    for entrada in fs::read_dir(origem).map_err(|e| e.to_string())?.flatten() {
        let origem_item = entrada.path();
        let destino_item = destino.join(entrada.file_name());
        let tipo = entrada.file_type().map_err(|e| e.to_string())?;
        if tipo.is_dir() {
            copiar_pasta_recursiva(&origem_item, &destino_item)?;
        } else if tipo.is_file() {
            fs::copy(&origem_item, &destino_item).map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

/// Registra uma ação reversível na pilha gerenciada do aplicativo.
pub(crate) fn registrar_acao_desfazer(app: &tauri::AppHandle, raiz: &Path, acao: AcaoReversivel) {
    if let Some(pilha) = app.try_state::<PilhaDeDesfazer>() {
        pilha.empilhar(raiz, acao);
    }
}

/// Desfaz a última operação de arquivo, pasta ou alteração de nota registrada neste cofre.
#[tauri::command]
pub fn desfazer_ultima_alteracao(app: tauri::AppHandle) -> Result<ResultadoDesfazerDto, String> {
    let raiz = raiz_do_cofre_ativo(&app)?;
    let Some(pilha) = app.try_state::<PilhaDeDesfazer>() else {
        return Ok(ResultadoDesfazerDto {
            desfeito: false,
            descricao: "Nada para desfazer".into(),
            caminho_selecionado: None,
            caminho_removido: None,
        });
    };

    let Some(acao) = pilha.desempilhar(&raiz) else {
        return Ok(ResultadoDesfazerDto {
            desfeito: false,
            descricao: "Nada para desfazer".into(),
            caminho_selecionado: None,
            caminho_removido: None,
        });
    };

    aplicar_desfazer_com_app(&app, &raiz, acao)
}

fn aplicar_desfazer_com_app(
    app: &tauri::AppHandle,
    raiz: &Path,
    acao: AcaoReversivel,
) -> Result<ResultadoDesfazerDto, String> {
    match acao {
        AcaoReversivel::MoverOuRenomear {
            caminho_antes,
            caminho_depois,
            descricao,
        } => {
            let origem_atual = caminho_dentro_da_raiz(raiz, Path::new(&caminho_depois))?;
            let destino_original = caminho_dentro_da_raiz(raiz, Path::new(&caminho_antes))?;
            if !origem_atual.exists() {
                return Err("o item alterado não existe mais no local esperado".into());
            }
            if destino_original.exists() {
                return Err("já existe outro item no caminho original".into());
            }
            if let Some(pai) = destino_original.parent() {
                fs::create_dir_all(pai).map_err(|e| e.to_string())?;
            }
            fs::rename(&origem_atual, &destino_original).map_err(|e| e.to_string())?;
            if let Ok(arquivo_meta) = caminho_do_arquivo_de_metadados(app) {
                let _ = atualizar_caminho_nos_metadados(&arquivo_meta, &caminho_depois, &caminho_antes);
            }
            registrar_renomeacao_ou_movimento_no_app(app, raiz, "movida", &origem_atual, &destino_original);
            let selecionado = if destino_original.is_file() && e_arquivo_de_nota(&destino_original) {
                Some(texto_para_frontend(&destino_original))
            } else {
                None
            };
            Ok(ResultadoDesfazerDto {
                desfeito: true,
                descricao,
                caminho_selecionado: selecionado,
                caminho_removido: Some(caminho_depois),
            })
        }
        AcaoReversivel::CriarArquivo {
            caminho_criado,
            descricao,
        } => {
            let alvo = caminho_dentro_da_raiz(raiz, Path::new(&caminho_criado))?;
            if !alvo.is_file() {
                return Err("o arquivo criado não existe mais".into());
            }
            fs::remove_file(&alvo).map_err(|e| e.to_string())?;
            registrar_acao_no_app(app, raiz, "apagada", &alvo, Some("Desfeito (Ctrl+Z)".into()));
            Ok(ResultadoDesfazerDto {
                desfeito: true,
                descricao,
                caminho_selecionado: None,
                caminho_removido: Some(caminho_criado),
            })
        }
        AcaoReversivel::CriarPasta {
            caminho_criado,
            descricao,
        } => {
            let alvo = caminho_dentro_da_raiz(raiz, Path::new(&caminho_criado))?;
            if !alvo.is_dir() {
                return Err("a pasta criada não existe mais".into());
            }
            if fs::read_dir(&alvo).map_err(|e| e.to_string())?.next().is_some() {
                return Err("a pasta já possui arquivos dentro e não foi removida".into());
            }
            fs::remove_dir(&alvo).map_err(|e| e.to_string())?;
            Ok(ResultadoDesfazerDto {
                desfeito: true,
                descricao,
                caminho_selecionado: None,
                caminho_removido: Some(caminho_criado),
            })
        }
        AcaoReversivel::RestaurarConteudo {
            caminho,
            conteudo_anterior,
            descricao,
        } => {
            let alvo = caminho_dentro_da_raiz(raiz, Path::new(&caminho))?;
            if !alvo.is_file() || !e_arquivo_de_nota(&alvo) {
                return Err("a nota editada não existe mais".into());
            }
            if let Ok(dir) = app.path().app_config_dir() {
                if let Ok(atual) = fs::read_to_string(&alvo) {
                    let _ = registrar_versao_se_mudou(&dir.join("historico"), &alvo, &atual);
                }
            }
            fs::write(&alvo, &conteudo_anterior).map_err(|e| e.to_string())?;
            registrar_acao_no_app(app, raiz, "editada", &alvo, Some("Desfeito (Ctrl+Z)".into()));
            Ok(ResultadoDesfazerDto {
                desfeito: true,
                descricao,
                caminho_selecionado: Some(texto_para_frontend(&alvo)),
                caminho_removido: None,
            })
        }
        AcaoReversivel::RestaurarExclusao {
            pasta_backup,
            destino_original,
            era_pasta,
            descricao,
        } => {
            let origem_backup = pasta_backup.join("conteudo");
            let destino = caminho_dentro_da_raiz(raiz, Path::new(&destino_original))?;
            if destino.exists() {
                return Err("já existe um arquivo ou pasta no local original".into());
            }
            if let Some(pai) = destino.parent() {
                fs::create_dir_all(pai).map_err(|e| e.to_string())?;
            }
            if era_pasta {
                copiar_pasta_recursiva(&origem_backup, &destino)?;
                let mut restauradas = Vec::new();
                coletar_caminhos_de_notas(&destino, PROFUNDIDADE_DE_BUSCA_DE_NOTAS, &mut restauradas);
                for nota in restauradas {
                    registrar_acao_no_app(app, raiz, "criada", &nota, Some("Restaurada por Ctrl+Z".into()));
                }
            } else {
                fs::copy(&origem_backup, &destino).map_err(|e| e.to_string())?;
                if e_arquivo_de_nota(&destino) {
                    registrar_acao_no_app(app, raiz, "criada", &destino, Some("Restaurada por Ctrl+Z".into()));
                }
            }
            let _ = fs::remove_dir_all(&pasta_backup);
            let selecionado = if !era_pasta && e_arquivo_de_nota(&destino) {
                Some(texto_para_frontend(&destino))
            } else {
                None
            };
            Ok(ResultadoDesfazerDto {
                desfeito: true,
                descricao,
                caminho_selecionado: selecionado,
                caminho_removido: None,
            })
        }
    }
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn pilha_desempilha_na_ordem_inversa_e_respeita_cofre() {
        let pilha = PilhaDeDesfazer::novo();
        let cofre_a = Path::new("C:/CofreA");
        let cofre_b = Path::new("C:/CofreB");

        pilha.empilhar(
            cofre_a,
            AcaoReversivel::CriarArquivo {
                caminho_criado: "C:/CofreA/1.md".into(),
                descricao: "Criar 1".into(),
            },
        );
        pilha.empilhar(
            cofre_a,
            AcaoReversivel::CriarArquivo {
                caminho_criado: "C:/CofreA/2.md".into(),
                descricao: "Criar 2".into(),
            },
        );

        assert!(pilha.desempilhar(cofre_b).is_none());
        let ultima = pilha.desempilhar(cofre_a).unwrap();
        assert!(matches!(ultima, AcaoReversivel::CriarArquivo { caminho_criado, .. } if caminho_criado == "C:/CofreA/2.md"));
        let primeira = pilha.desempilhar(cofre_a).unwrap();
        assert!(matches!(primeira, AcaoReversivel::CriarArquivo { caminho_criado, .. } if caminho_criado == "C:/CofreA/1.md"));
    }

    #[test]
    fn copiar_pasta_recursiva_preserva_subpastas_para_restauracao() {
        let base = std::env::temp_dir().join(format!("segundo-cerebro-undo-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let origem = base.join("origem");
        fs::create_dir_all(origem.join("sub")).unwrap();
        fs::write(origem.join("sub").join("Nota.md"), "# Conteúdo").unwrap();

        let copia = base.join("copia");
        copiar_pasta_recursiva(&origem, &copia).unwrap();
        assert_eq!(fs::read_to_string(copia.join("sub").join("Nota.md")).unwrap(), "# Conteúdo");

        let _ = fs::remove_dir_all(&base);
    }
}
