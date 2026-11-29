//! Comandos Tauri da funcionalidade notas. Cada comando valida a entrada,
//! chama a lógica do módulo certo e devolve o resultado.

use super::backlinks::{procurar_backlinks, Backlink};
use super::conflito::gravar_copia_do_conflito;
use super::historico::{
    ler_versao_na_pasta, listar_versoes_na_pasta, registrar_versao_se_mudou, VersaoDaNotaDto,
};
use super::indice::{e_arquivo_de_nota, listar_notas_do_cofre, NotaIndice};
use super::metadados::{
    alternar_marcador_no_arquivo, definir_cor_no_arquivo, ler_metadados, MetadadosDasNotasDto,
};
use super::nome_da_nota::validar_nome_da_nota;
use super::versao::versao_do_arquivo;
use crate::cofre::atividade::registrar_acao_no_app;
use crate::cofre::caminhos::{caminho_dentro_do_cofre, raiz_do_cofre_ativo, texto_para_frontend};
use crate::cofre::desfazer::{registrar_acao_desfazer, AcaoReversivel};
use serde::Serialize;
use std::fs;
use std::path::PathBuf;
use tauri::Manager;

/// Texto de uma nota e a versão do arquivo no momento da leitura.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NotaLida {
    pub texto: String,
    pub versao: u64,
}

/// Resultado de um salvamento. `gravado: false` quer dizer que a nota mudou no disco
/// desde a versão conhecida: nada foi escrito, e `versao` é a versão atual do disco.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ResultadoDoSalvamento {
    pub gravado: bool,
    pub versao: u64,
}

/// Todas as notas do cofre ativo, para o índice e para resolver wikilinks.
#[tauri::command]
pub fn listar_notas(app: tauri::AppHandle) -> Result<Vec<NotaIndice>, String> {
    listar_notas_do_cofre(&app)
}

/// Texto completo de uma nota, com a versão do arquivo. Recusa arquivos que não são .md.
#[tauri::command]
pub fn ler_nota(app: tauri::AppHandle, caminho: String) -> Result<NotaLida, String> {
    let caminho_da_nota = caminho_dentro_do_cofre(&app, &caminho)?;
    if !e_arquivo_de_nota(&caminho_da_nota) {
        return Err("não é uma nota .md".into());
    }
    let texto = fs::read_to_string(&caminho_da_nota).map_err(|e| e.to_string())?;
    let versao = versao_do_arquivo(&caminho_da_nota)?;
    Ok(NotaLida { texto, versao })
}

/// Grava o texto inteiro de uma nota existente. Só grava se a versão do disco ainda for
/// a `versao_conhecida`; caso contrário devolve `gravado: false` e não toca no arquivo.
#[tauri::command]
pub fn salvar_nota(
    app: tauri::AppHandle,
    caminho: String,
    conteudo: String,
    versao_conhecida: u64,
) -> Result<ResultadoDoSalvamento, String> {
    let caminho_da_nota = caminho_dentro_do_cofre(&app, &caminho)?;
    if !e_arquivo_de_nota(&caminho_da_nota) {
        return Err("não é uma nota .md".into());
    }
    let versao_no_disco = versao_do_arquivo(&caminho_da_nota)?;
    if versao_no_disco != versao_conhecida {
        return Ok(ResultadoDoSalvamento { gravado: false, versao: versao_no_disco });
    }
    let texto_anterior = fs::read_to_string(&caminho_da_nota).ok();
    if let Ok(raiz_hist) = pasta_do_historico_do_app(&app) {
        if let Some(ref anterior) = texto_anterior {
            let _ = registrar_versao_se_mudou(&raiz_hist, &caminho_da_nota, anterior);
        }
        let _ = registrar_versao_se_mudou(&raiz_hist, &caminho_da_nota, &conteudo);
    }
    fs::write(&caminho_da_nota, &conteudo).map_err(|e| e.to_string())?;
    if texto_anterior.as_deref() != Some(conteudo.as_str()) {
        if let Ok(raiz_cofre) = raiz_do_cofre_ativo(&app) {
            registrar_acao_no_app(&app, &raiz_cofre, "editada", &caminho_da_nota, None);
            if let Some(anterior) = texto_anterior {
                let nome = caminho_da_nota
                    .file_stem()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_else(|| "nota".into());
                registrar_acao_desfazer(
                    &app,
                    &raiz_cofre,
                    AcaoReversivel::RestaurarConteudo {
                        caminho: texto_para_frontend(&caminho_da_nota),
                        conteudo_anterior: anterior,
                        descricao: format!("Edição em {nome}"),
                    },
                );
            }
        }
    }
    let versao_depois_de_gravar = versao_do_arquivo(&caminho_da_nota)?;
    Ok(ResultadoDoSalvamento { gravado: true, versao: versao_depois_de_gravar })
}

/// Guarda em `_sistema/conflitos/` um texto que não pôde ser salvo na nota. Devolve o caminho da cópia.
#[tauri::command]
pub fn guardar_copia_do_conflito(app: tauri::AppHandle, caminho: String, conteudo: String) -> Result<String, String> {
    gravar_copia_do_conflito(&app, &caminho, &conteudo)
}

/// Cria uma nota nova com título inicial dentro de `pasta`. Recusa nome inválido
/// e nome que já existe nessa pasta. Devolve o caminho do arquivo criado.
#[tauri::command]
pub fn criar_nota(app: tauri::AppHandle, pasta: String, nome: String) -> Result<String, String> {
    let nome_validado = validar_nome_da_nota(&nome)?;

    let pasta_de_destino = caminho_dentro_do_cofre(&app, &pasta)?;
    if !pasta_de_destino.is_dir() {
        return Err("a pasta de destino não existe".into());
    }

    let caminho_da_nova_nota: PathBuf = pasta_de_destino.join(format!("{nome_validado}.md"));
    if caminho_da_nova_nota.exists() {
        return Err("já existe uma nota com esse nome nesta pasta".into());
    }
    fs::write(&caminho_da_nova_nota, format!("# {nome_validado}\n\n")).map_err(|e| e.to_string())?;
    let caminho_texto = texto_para_frontend(&caminho_da_nova_nota);
    if let Ok(raiz_cofre) = raiz_do_cofre_ativo(&app) {
        registrar_acao_no_app(&app, &raiz_cofre, "criada", &caminho_da_nova_nota, None);
        registrar_acao_desfazer(
            &app,
            &raiz_cofre,
            AcaoReversivel::CriarArquivo {
                caminho_criado: caminho_texto.clone(),
                descricao: format!("Criar {nome_validado}.md"),
            },
        );
    }
    Ok(caminho_texto)
}

/// Notas que apontam por wikilink para a nota em `caminho`.
#[tauri::command]
pub fn backlinks(app: tauri::AppHandle, caminho: String) -> Result<Vec<Backlink>, String> {
    procurar_backlinks(&app, &caminho)
}

/// Pasta onde o histórico de versões é salvo dentro da configuração do aplicativo.
fn pasta_do_historico_do_app(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    Ok(dir.join("historico"))
}

/// Caminho do arquivo de metadados (marcadores e cores) na pasta de configuração do app.
pub(crate) fn caminho_do_arquivo_de_metadados(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    Ok(dir.join("metadados-notas.json"))
}

/// Lista todas as revisões salvas para uma nota.
#[tauri::command]
pub fn listar_versoes_da_nota(app: tauri::AppHandle, caminho: String) -> Result<Vec<VersaoDaNotaDto>, String> {
    let caminho_da_nota = caminho_dentro_do_cofre(&app, &caminho)?;
    let raiz = pasta_do_historico_do_app(&app)?;
    listar_versoes_na_pasta(&raiz, &caminho_da_nota)
}

/// Lê o conteúdo de uma revisão histórica da nota.
#[tauri::command]
pub fn ler_versao_da_nota(app: tauri::AppHandle, caminho: String, id_versao: String) -> Result<String, String> {
    let caminho_da_nota = caminho_dentro_do_cofre(&app, &caminho)?;
    let raiz = pasta_do_historico_do_app(&app)?;
    ler_versao_na_pasta(&raiz, &caminho_da_nota, &id_versao)
}

/// Restaura uma revisão histórica salvando antes a versão atual no histórico.
#[tauri::command]
pub fn restaurar_versao_da_nota(app: tauri::AppHandle, caminho: String, id_versao: String) -> Result<NotaLida, String> {
    let caminho_da_nota = caminho_dentro_do_cofre(&app, &caminho)?;
    if !e_arquivo_de_nota(&caminho_da_nota) {
        return Err("não é uma nota .md".into());
    }
    let raiz = pasta_do_historico_do_app(&app)?;
    let texto_atual = fs::read_to_string(&caminho_da_nota).ok();
    if let Some(ref atual) = texto_atual {
        let _ = registrar_versao_se_mudou(&raiz, &caminho_da_nota, atual);
    }
    let texto_restaurado = ler_versao_na_pasta(&raiz, &caminho_da_nota, &id_versao)?;
    fs::write(&caminho_da_nota, &texto_restaurado).map_err(|e| e.to_string())?;
    if let Ok(raiz_cofre) = raiz_do_cofre_ativo(&app) {
        registrar_acao_no_app(&app, &raiz_cofre, "editada", &caminho_da_nota, Some("Versão restaurada".into()));
        if let Some(anterior) = texto_atual {
            if anterior != texto_restaurado {
                let nome = caminho_da_nota
                    .file_stem()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_else(|| "nota".into());
                registrar_acao_desfazer(
                    &app,
                    &raiz_cofre,
                    AcaoReversivel::RestaurarConteudo {
                        caminho: texto_para_frontend(&caminho_da_nota),
                        conteudo_anterior: anterior,
                        descricao: format!("Restaurar versão de {nome}"),
                    },
                );
            }
        }
    }
    let versao = versao_do_arquivo(&caminho_da_nota)?;
    Ok(NotaLida { texto: texto_restaurado, versao })
}

/// Devolve marcadores e cores salvos para as notas.
#[tauri::command]
pub fn obter_metadados_notas(app: tauri::AppHandle) -> Result<MetadadosDasNotasDto, String> {
    let arquivo = caminho_do_arquivo_de_metadados(&app)?;
    ler_metadados(&arquivo)
}

/// Marca ou desmarca uma nota como favorita/marcador.
#[tauri::command]
pub fn alternar_marcador_nota(app: tauri::AppHandle, caminho: String) -> Result<MetadadosDasNotasDto, String> {
    let caminho_validado = texto_para_frontend(&caminho_dentro_do_cofre(&app, &caminho)?);
    let arquivo = caminho_do_arquivo_de_metadados(&app)?;
    alternar_marcador_no_arquivo(&arquivo, &caminho_validado)
}

/// Define ou remove a cor personalizada de uma nota ou pasta.
#[tauri::command]
pub fn definir_cor_nota(app: tauri::AppHandle, caminho: String, cor: Option<String>) -> Result<MetadadosDasNotasDto, String> {
    let caminho_validado = texto_para_frontend(&caminho_dentro_do_cofre(&app, &caminho)?);
    let arquivo = caminho_do_arquivo_de_metadados(&app)?;
    definir_cor_no_arquivo(&arquivo, &caminho_validado, cor)
}
