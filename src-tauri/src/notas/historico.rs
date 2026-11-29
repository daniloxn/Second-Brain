//! Histórico local de versões das notas guardado na pasta de configuração do app.
//! Mantém até 25 revisões por arquivo sem criar pastas extras dentro da pasta do usuário.

use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const MAXIMO_DE_VERSOES_POR_NOTA: usize = 25;

/// Metadados resumidos de uma revisão salva para exibir na lista de histórico.
#[derive(Serialize, Clone, Debug, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct VersaoDaNotaDto {
    pub id: String,
    pub data_hora_ms: u64,
    pub tamanho_bytes: usize,
    pub previa: String,
}

/// Pasta exclusiva onde ficam os snapshots desta nota, identificada por hash estável do caminho.
fn pasta_de_versoes(raiz_historico: &Path, caminho_da_nota: &Path) -> PathBuf {
    let texto = caminho_da_nota.to_string_lossy();
    let mut hash: u64 = 0xcbf2_9ce4_8422_2325;
    for byte in texto.bytes() {
        hash ^= u64::from(byte);
        hash = hash.wrapping_mul(0x0000_0100_0000_01b3);
    }
    raiz_historico.join(format!("{hash:016x}"))
}

fn agora_em_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Grava um snapshot se o conteúdo for diferente da revisão mais recente, limitando o total.
pub(crate) fn registrar_versao_se_mudou(
    raiz_historico: &Path,
    caminho_da_nota: &Path,
    conteudo: &str,
) -> Result<(), String> {
    let pasta = pasta_de_versoes(raiz_historico, caminho_da_nota);
    fs::create_dir_all(&pasta).map_err(|e| e.to_string())?;

    let mut arquivos = listar_arquivos_ordenados(&pasta);
    if let Some(ultimo) = arquivos.first() {
        if let Ok(texto_ultimo) = fs::read_to_string(ultimo) {
            if texto_ultimo == conteudo {
                return Ok(());
            }
        }
    }

    let instante = agora_em_ms();
    let nome = format!("{instante:016}.md");
    fs::write(pasta.join(nome), conteudo).map_err(|e| e.to_string())?;

    arquivos = listar_arquivos_ordenados(&pasta);
    for antigo in arquivos.into_iter().skip(MAXIMO_DE_VERSOES_POR_NOTA) {
        let _ = fs::remove_file(antigo);
    }
    Ok(())
}

/// Lista as revisões disponíveis da mais recente para a mais antiga.
pub(crate) fn listar_versoes_na_pasta(
    raiz_historico: &Path,
    caminho_da_nota: &Path,
) -> Result<Vec<VersaoDaNotaDto>, String> {
    let pasta = pasta_de_versoes(raiz_historico, caminho_da_nota);
    if !pasta.is_dir() {
        return Ok(Vec::new());
    }
    let arquivos = listar_arquivos_ordenados(&pasta);
    let mut versoes = Vec::with_capacity(arquivos.len());
    for arquivo in arquivos {
        let Some(id) = arquivo.file_name().and_then(|s| s.to_str()).map(str::to_string) else {
            continue;
        };
        let data_hora_ms = id.trim_end_matches(".md").parse::<u64>().unwrap_or(0);
        let texto = fs::read_to_string(&arquivo).unwrap_or_default();
        let previa = texto
            .lines()
            .map(str::trim)
            .find(|linha| !linha.is_empty())
            .unwrap_or("(nota vazia)")
            .chars()
            .take(90)
            .collect();
        versoes.push(VersaoDaNotaDto {
            id,
            data_hora_ms,
            tamanho_bytes: texto.len(),
            previa,
        });
    }
    Ok(versoes)
}

/// Lê o texto integral de uma revisão específica.
pub(crate) fn ler_versao_na_pasta(
    raiz_historico: &Path,
    caminho_da_nota: &Path,
    id_versao: &str,
) -> Result<String, String> {
    if id_versao.contains('/') || id_versao.contains('\\') || id_versao.contains("..") {
        return Err("identificador de versão inválido".into());
    }
    let arquivo = pasta_de_versoes(raiz_historico, caminho_da_nota).join(id_versao);
    if !arquivo.is_file() {
        return Err("versão solicitada não encontrada".into());
    }
    fs::read_to_string(&arquivo).map_err(|e| e.to_string())
}

fn listar_arquivos_ordenados(pasta: &Path) -> Vec<PathBuf> {
    let Ok(entradas) = fs::read_dir(pasta) else {
        return Vec::new();
    };
    let mut arquivos: Vec<PathBuf> = entradas
        .flatten()
        .map(|entrada| entrada.path())
        .filter(|caminho| caminho.is_file())
        .collect();
    arquivos.sort_by(|a, b| b.file_name().cmp(&a.file_name()));
    arquivos
}

#[cfg(test)]
mod testes {
    use super::*;

    #[test]
    fn registra_lista_e_le_versoes_sem_duplicar_iguais() {
        let raiz = std::env::temp_dir().join(format!("segundo-cerebro-hist-{}", std::process::id()));
        let _ = fs::remove_dir_all(&raiz);
        let nota = Path::new("C:/Cofre/ideia.md");

        registrar_versao_se_mudou(&raiz, nota, "# V1\nPrimeiro texto").unwrap();
        registrar_versao_se_mudou(&raiz, nota, "# V1\nPrimeiro texto").unwrap();
        std::thread::sleep(std::time::Duration::from_millis(2));
        registrar_versao_se_mudou(&raiz, nota, "# V2\nSegundo texto").unwrap();

        let versoes = listar_versoes_na_pasta(&raiz, nota).unwrap();
        assert_eq!(versoes.len(), 2);
        let texto_mais_recente = ler_versao_na_pasta(&raiz, nota, &versoes[0].id).unwrap();
        assert_eq!(texto_mais_recente, "# V2\nSegundo texto");

        fs::remove_dir_all(&raiz).unwrap();
    }
}
