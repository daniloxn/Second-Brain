//! Metadados visuais das notas (marcadores/favoritos e cores personalizadas).
//! Armazenados na pasta de configuração do aplicativo para não sujar a pasta do usuário.

use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::Path;

/// Estado de marcadores e cores enviado ao frontend e salvo em JSON.
#[derive(Serialize, Deserialize, Default, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct MetadadosDasNotasDto {
    #[serde(default)]
    pub marcadores: Vec<String>,
    #[serde(default)]
    pub cores: BTreeMap<String, String>,
}

/// Lê os metadados do disco; devolve vazio se o arquivo ainda não existir.
pub(crate) fn ler_metadados(arquivo: &Path) -> Result<MetadadosDasNotasDto, String> {
    if !arquivo.is_file() {
        return Ok(MetadadosDasNotasDto::default());
    }
    let texto = fs::read_to_string(arquivo).map_err(|e| e.to_string())?;
    Ok(serde_json::from_str(&texto).unwrap_or_default())
}

/// Liga ou desliga o marcador de um caminho e grava no disco.
pub(crate) fn alternar_marcador_no_arquivo(arquivo: &Path, caminho: &str) -> Result<MetadadosDasNotasDto, String> {
    let mut dados = ler_metadados(arquivo)?;
    let mut conjunto: BTreeSet<String> = dados.marcadores.into_iter().collect();
    if !conjunto.remove(caminho) {
        conjunto.insert(caminho.to_string());
    }
    dados.marcadores = conjunto.into_iter().collect();
    gravar_metadados(arquivo, &dados)?;
    Ok(dados)
}

/// Define ou remove (`None` ou vazio) a cor hexadecimal de uma nota ou pasta.
pub(crate) fn definir_cor_no_arquivo(
    arquivo: &Path,
    caminho: &str,
    cor: Option<String>,
) -> Result<MetadadosDasNotasDto, String> {
    let mut dados = ler_metadados(arquivo)?;
    match cor.map(|texto| texto.trim().to_string()).filter(|texto| !texto.is_empty()) {
        Some(cor_valida) => {
            if !eh_cor_hexadecimal_valida(&cor_valida) {
                return Err("cor inválida; use formato #RRGGBB".into());
            }
            dados.cores.insert(caminho.to_string(), cor_valida);
        }
        None => {
            dados.cores.remove(caminho);
        }
    }
    gravar_metadados(arquivo, &dados)?;
    Ok(dados)
}

/// Atualiza o caminho nos metadados quando um arquivo é renomeado ou movido.
pub(crate) fn atualizar_caminho_nos_metadados(arquivo: &Path, antigo: &str, novo: &str) -> Result<(), String> {
    let mut dados = ler_metadados(arquivo)?;
    let mut mudou = false;
    for marcador in &mut dados.marcadores {
        if marcador == antigo {
            *marcador = novo.to_string();
            mudou = true;
        }
    }
    if let Some(cor) = dados.cores.remove(antigo) {
        dados.cores.insert(novo.to_string(), cor);
        mudou = true;
    }
    if mudou {
        gravar_metadados(arquivo, &dados)?;
    }
    Ok(())
}

fn eh_cor_hexadecimal_valida(texto: &str) -> bool {
    let bytes = texto.as_bytes();
    bytes.len() == 7 && bytes[0] == b'#' && bytes[1..].iter().all(|b| b.is_ascii_hexdigit())
}

fn gravar_metadados(arquivo: &Path, dados: &MetadadosDasNotasDto) -> Result<(), String> {
    if let Some(pai) = arquivo.parent() {
        fs::create_dir_all(pai).map_err(|e| e.to_string())?;
    }
    let texto = serde_json::to_string_pretty(dados).map_err(|e| e.to_string())?;
    fs::write(arquivo, texto).map_err(|e| e.to_string())
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn alterna_marcador_define_cor_e_migra_caminho() {
        let arquivo = std::env::temp_dir().join(format!("segundo-cerebro-meta-{}.json", std::process::id()));
        let _ = fs::remove_file(&arquivo);

        let d1 = alternar_marcador_no_arquivo(&arquivo, "C:/Cofre/a.md").unwrap();
        assert_eq!(d1.marcadores, vec!["C:/Cofre/a.md"]);

        let d2 = definir_cor_no_arquivo(&arquivo, "C:/Cofre/a.md", Some("#7ab8ff".into())).unwrap();
        assert_eq!(d2.cores.get("C:/Cofre/a.md").map(String::as_str), Some("#7ab8ff"));

        atualizar_caminho_nos_metadados(&arquivo, "C:/Cofre/a.md", "C:/Cofre/b.md").unwrap();
        let d3 = ler_metadados(&arquivo).unwrap();
        assert_eq!(d3.marcadores, vec!["C:/Cofre/b.md"]);
        assert_eq!(d3.cores.get("C:/Cofre/b.md").map(String::as_str), Some("#7ab8ff"));

        assert!(definir_cor_no_arquivo(&arquivo, "C:/Cofre/b.md", Some("vermelho".into())).is_err());
        fs::remove_file(&arquivo).unwrap();
    }
}
