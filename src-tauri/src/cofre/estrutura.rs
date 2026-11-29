//! Estrutura mínima de um cofre de notas.
//! Cria pastas ausentes sem alterar arquivos existentes.

use std::fs;
use std::path::Path;

/// Pastas que todo cofre precisa ter, relativas à raiz.
const PASTAS_PADRAO_DO_COFRE: &[&str] = &[
    "notas/anotacoes",
];

/// Cria a pasta raiz (se preciso) e a pasta padrão das notas.
/// Não altera arquivos que já existam.
pub(crate) fn criar_estrutura_padrao_do_cofre(pasta_raiz: &Path) -> Result<(), String> {
    if pasta_raiz.exists() && !pasta_raiz.is_dir() {
        return Err(format!("{} não é uma pasta", pasta_raiz.display()));
    }
    fs::create_dir_all(pasta_raiz).map_err(|e| e.to_string())?;

    for pasta_relativa in PASTAS_PADRAO_DO_COFRE {
        fs::create_dir_all(pasta_raiz.join(pasta_relativa)).map_err(|e| e.to_string())?;
    }

    Ok(())
}
