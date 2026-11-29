//! Comandos Tauri da funcionalidade cofre. Cada comando só recebe os dados, chama a lógica
//! do módulo certo e devolve o resultado.

use super::arvore::{montar_arvore_padrao, NoArvore};
use super::atividade::{
    registrar_acao_no_app, registrar_renomeacao_ou_movimento_no_app, sincronizar_atividade_do_cofre,
};
use super::caminhos::{caminho_dentro_da_raiz, caminho_dentro_do_cofre, raiz_do_cofre_ativo, texto_para_frontend};
use super::criacao::{criar_cofre_novo, criar_pasta_no_cofre_ativo};
use super::desfazer::{preparar_backup_exclusao, registrar_acao_desfazer, AcaoReversivel};
use super::observador::{calcular_assinatura_do_cofre, ObservadorDoCofre};
use super::operacoes::{apagar_no_cofre, duplicar_no_cofre, mover_no_cofre, renomear_no_cofre};
use crate::configuracao::{gravar_configuracao, ler_configuracao, Configuracao};
use crate::notas::comandos::caminho_do_arquivo_de_metadados;
use crate::notas::metadados::atualizar_caminho_nos_metadados;
use serde::Serialize;
use std::path::{Path, PathBuf};

/// Resposta de `abrir_cofre`. Mantida compatível com o contrato do frontend.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AberturaDoCofreDto {
    pub caminho: Option<String>,
    pub precisa_confirmar: bool,
}

/// Caminho da pasta ativa salva na configuração, se ela ainda existir no disco.
#[tauri::command]
pub fn cofre_atual(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let cofre_salvo = ler_configuracao(&app)?.cofre;
    Ok(cofre_salvo.filter(|caminho| Path::new(caminho).is_dir()))
}

/// Abre qualquer pasta escolhida no estilo Obsidian, sem criar subpastas padrão dentro dela.
#[tauri::command]
pub fn abrir_cofre(
    app: tauri::AppHandle,
    observador: tauri::State<'_, ObservadorDoCofre>,
    caminho: String,
    _converter_pasta: bool,
) -> Result<AberturaDoCofreDto, String> {
    let pasta_escolhida = PathBuf::from(&caminho);
    let caminho_canonico = validar_pasta_aberta(&pasta_escolhida)?;
    gravar_cofre_ativo(&app, &caminho_canonico)?;
    sincronizar_atividade_do_cofre(&app, Path::new(&caminho_canonico));
    let _ = observador.observar_pasta(&app, Path::new(&caminho_canonico));
    Ok(AberturaDoCofreDto {
        caminho: Some(caminho_canonico),
        precisa_confirmar: false,
    })
}

/// Valida e canoniza a pasta escolhida sem criar arquivos ou subpastas dentro dela.
fn validar_pasta_aberta(pasta_escolhida: &Path) -> Result<String, String> {
    if !pasta_escolhida.is_dir() {
        return Err("a pasta escolhida não existe".into());
    }
    let canonico = pasta_escolhida.canonicalize().map_err(|erro| erro.to_string())?;
    Ok(texto_para_frontend(&canonico))
}

/// Cria um cofre novo (pasta `nome` dentro de `pasta_pai`), com a estrutura padrão, e o deixa ativo.
#[tauri::command]
pub fn criar_cofre(
    app: tauri::AppHandle,
    observador: tauri::State<'_, ObservadorDoCofre>,
    pasta_pai: String,
    nome: String,
) -> Result<String, String> {
    let cofre_criado = criar_cofre_novo(Path::new(&pasta_pai), &nome)?;
    let caminho_canonico = texto_para_frontend(&cofre_criado.canonicalize().map_err(|erro| erro.to_string())?);
    gravar_cofre_ativo(&app, &caminho_canonico)?;
    sincronizar_atividade_do_cofre(&app, Path::new(&caminho_canonico));
    let _ = observador.observar_pasta(&app, Path::new(&caminho_canonico));
    Ok(caminho_canonico)
}

/// Assinatura leve dos arquivos e pastas visíveis do cofre aberto, usada para detectar alterações externas.
#[tauri::command]
pub fn assinatura_do_cofre(app: tauri::AppHandle) -> Result<String, String> {
    let configuracao = ler_configuracao(&app)?;
    let Some(caminho_salvo) = configuracao.cofre else {
        return Ok("sem-cofre".into());
    };
    let pasta = Path::new(&caminho_salvo);
    if !pasta.is_dir() {
        return Ok("pasta-ausente".into());
    }
    let Ok(canonico) = pasta.canonicalize() else {
        return Ok("pasta-ausente".into());
    };
    calcular_assinatura_do_cofre(&canonico)
}

/// Cria uma pasta dentro do cofre ativo. Aceita vários níveis, como `projetos/app`.
#[tauri::command]
pub fn criar_pasta_no_cofre(app: tauri::AppHandle, caminho_relativo: String) -> Result<String, String> {
    let criada = criar_pasta_no_cofre_ativo(&app, &caminho_relativo)?;
    if let Ok(raiz) = raiz_do_cofre_ativo(&app) {
        let nome = Path::new(&criada)
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| caminho_relativo.clone());
        registrar_acao_desfazer(
            &app,
            &raiz,
            AcaoReversivel::CriarPasta {
                caminho_criado: criada.clone(),
                descricao: format!("Criar pasta {nome}"),
            },
        );
    }
    Ok(criada)
}

/// Árvore de arquivos de uma pasta dentro do cofre ativo.
#[tauri::command]
pub fn listar_arvore(app: tauri::AppHandle, caminho: String) -> Result<NoArvore, String> {
    let pasta_alvo = caminho_dentro_do_cofre(&app, &caminho)?;
    if !pasta_alvo.is_dir() {
        return Err(format!("{} não existe", pasta_alvo.display()));
    }
    montar_arvore_padrao(&pasta_alvo)
}

/// Apaga um arquivo ou subpasta dentro da pasta aberta.
#[tauri::command]
pub fn apagar_caminho(app: tauri::AppHandle, caminho: String) -> Result<(), String> {
    let raiz = raiz_do_cofre_ativo(&app)?;
    let alvo = caminho_dentro_da_raiz(&raiz, Path::new(&caminho))?;
    if alvo == raiz {
        return Err("não é possível apagar a pasta principal aberta".into());
    }
    let backup = preparar_backup_exclusao(&app, &alvo).ok();
    let nome_alvo = alvo
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "item".into());
    let destino_original = texto_para_frontend(&alvo);

    let mut notas_apagadas = Vec::new();
    if alvo.is_dir() {
        crate::notas::indice::coletar_caminhos_de_notas(
            &alvo,
            crate::notas::indice::PROFUNDIDADE_DE_BUSCA_DE_NOTAS,
            &mut notas_apagadas,
        );
    } else if alvo.is_file() && crate::notas::indice::e_arquivo_de_nota(&alvo) {
        notas_apagadas.push(alvo);
    }

    apagar_no_cofre(&raiz, &caminho)?;
    if let Some((pasta_backup, era_pasta)) = backup {
        registrar_acao_desfazer(
            &app,
            &raiz,
            AcaoReversivel::RestaurarExclusao {
                pasta_backup,
                destino_original,
                era_pasta,
                descricao: format!("Apagar {nome_alvo}"),
            },
        );
    }
    for nota in notas_apagadas {
        registrar_acao_no_app(&app, &raiz, "apagada", &nota, None);
    }
    Ok(())
}

/// Renomeia um arquivo ou subpasta e preserva o marcador/cor associados.
#[tauri::command]
pub fn renomear_caminho(app: tauri::AppHandle, caminho: String, novo_nome: String) -> Result<String, String> {
    let raiz = raiz_do_cofre_ativo(&app)?;
    let caminho_original = caminho_dentro_da_raiz(&raiz, Path::new(&caminho)).map(|p| texto_para_frontend(&p)).unwrap_or_else(|_| caminho.clone());
    let novo_caminho = renomear_no_cofre(&raiz, &caminho, &novo_nome)?;
    if let Ok(arquivo_meta) = caminho_do_arquivo_de_metadados(&app) {
        let _ = atualizar_caminho_nos_metadados(&arquivo_meta, &caminho, &novo_caminho);
    }
    registrar_renomeacao_ou_movimento_no_app(&app, &raiz, "renomeada", Path::new(&caminho_original), Path::new(&novo_caminho));
    if caminho_original != novo_caminho {
        let nome = Path::new(&novo_caminho)
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| novo_nome.clone());
        registrar_acao_desfazer(
            &app,
            &raiz,
            AcaoReversivel::MoverOuRenomear {
                caminho_antes: caminho_original,
                caminho_depois: novo_caminho.clone(),
                descricao: format!("Renomear para {nome}"),
            },
        );
    }
    Ok(novo_caminho)
}

/// Cria uma cópia de um arquivo na mesma pasta.
#[tauri::command]
pub fn duplicar_arquivo(app: tauri::AppHandle, caminho: String) -> Result<String, String> {
    let raiz = raiz_do_cofre_ativo(&app)?;
    let copia = duplicar_no_cofre(&raiz, &caminho)?;
    registrar_acao_no_app(&app, &raiz, "criada", Path::new(&copia), Some("Cópia criada no app".into()));
    let nome = Path::new(&copia)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_else(|| "cópia".into());
    registrar_acao_desfazer(
        &app,
        &raiz,
        AcaoReversivel::CriarArquivo {
            caminho_criado: copia.clone(),
            descricao: format!("Duplicar {nome}"),
        },
    );
    Ok(copia)
}

/// Move um arquivo ou subpasta para outra pasta dentro da pasta aberta.
#[tauri::command]
pub fn mover_caminho(app: tauri::AppHandle, caminho: String, pasta_destino: String) -> Result<String, String> {
    let raiz = raiz_do_cofre_ativo(&app)?;
    let caminho_original = caminho_dentro_da_raiz(&raiz, Path::new(&caminho)).map(|p| texto_para_frontend(&p)).unwrap_or_else(|_| caminho.clone());
    let novo_caminho = mover_no_cofre(&raiz, &caminho, &pasta_destino)?;
    if let Ok(arquivo_meta) = caminho_do_arquivo_de_metadados(&app) {
        let _ = atualizar_caminho_nos_metadados(&arquivo_meta, &caminho, &novo_caminho);
    }
    registrar_renomeacao_ou_movimento_no_app(&app, &raiz, "movida", Path::new(&caminho_original), Path::new(&novo_caminho));
    if caminho_original != novo_caminho {
        let nome = Path::new(&novo_caminho)
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_else(|| "item".into());
        registrar_acao_desfazer(
            &app,
            &raiz,
            AcaoReversivel::MoverOuRenomear {
                caminho_antes: caminho_original,
                caminho_depois: novo_caminho.clone(),
                descricao: format!("Mover {nome}"),
            },
        );
    }
    Ok(novo_caminho)
}

/// Grava na configuração qual é o cofre ativo. Lê a configuração antes, para não apagar os outros campos (atalhos).
fn gravar_cofre_ativo(app: &tauri::AppHandle, caminho_do_cofre: &str) -> Result<(), String> {
    let mut configuracao: Configuracao = ler_configuracao(app)?;
    configuracao.cofre = Some(caminho_do_cofre.to_string());
    gravar_configuracao(app, &configuracao)?;
    let _ = tauri::Emitter::emit(app, "cofre-alterado", caminho_do_cofre);
    Ok(())
}

#[cfg(test)]
mod testes {
    use super::*;
    use std::fs;

    #[test]
    fn abrir_qualquer_pasta_nao_cria_subpastas_padrao() {
        let pasta = std::env::temp_dir().join(format!("segundo-cerebro-obsidian-{}", std::process::id()));
        let _ = fs::remove_dir_all(&pasta);
        fs::create_dir_all(&pasta).unwrap();
        fs::write(pasta.join("ideia.md"), "# Ideia\n").unwrap();

        let caminho = validar_pasta_aberta(&pasta).unwrap();
        assert!(!caminho.is_empty());
        assert!(!pasta.join("notas").exists());
        assert!(!pasta.join("_sistema").exists());

        fs::remove_dir_all(&pasta).unwrap();
    }
}
