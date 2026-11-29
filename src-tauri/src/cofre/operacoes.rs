//! Operações seguras de arquivo e pasta dentro do cofre aberto: renomear, duplicar, mover e apagar.
//! Valida todos os caminhos para impedir saída do cofre ou exclusão da raiz.

use super::caminhos::{caminho_dentro_da_raiz, texto_para_frontend};
use super::criacao::validar_nome_de_pasta;
use crate::notas::nome_da_nota::validar_nome_da_nota;
use std::fs;
use std::path::{Path, PathBuf};

/// Apaga um arquivo ou pasta dentro de `raiz_do_cofre`, recusando apagar a própria raiz.
pub(crate) fn apagar_no_cofre(raiz_do_cofre: &Path, caminho_recebido: &str) -> Result<(), String> {
    let alvo = caminho_dentro_da_raiz(raiz_do_cofre, Path::new(caminho_recebido))?;
    if alvo == raiz_do_cofre {
        return Err("não é possível apagar a pasta principal aberta".into());
    }
    if !alvo.exists() {
        return Err("o arquivo ou pasta não existe mais".into());
    }
    if alvo.is_dir() {
        fs::remove_dir_all(&alvo).map_err(|erro| erro.to_string())
    } else {
        fs::remove_file(&alvo).map_err(|erro| erro.to_string())
    }
}

/// Renomeia um arquivo ou pasta mantendo-o na mesma pasta pai. Para notas `.md`, preserva a extensão.
pub(crate) fn renomear_no_cofre(raiz_do_cofre: &Path, caminho_recebido: &str, novo_nome: &str) -> Result<String, String> {
    let alvo = caminho_dentro_da_raiz(raiz_do_cofre, Path::new(caminho_recebido))?;
    if alvo == raiz_do_cofre {
        return Err("não é possível renomear a pasta principal".into());
    }
    if !alvo.exists() {
        return Err("o arquivo ou pasta não existe".into());
    }

    let nome_final = if alvo.is_dir() {
        validar_nome_de_pasta(novo_nome)?
    } else {
        nome_de_arquivo_renomeado(&alvo, novo_nome)?
    };

    let destino = alvo.parent().ok_or("pasta pai inválida")?.join(nome_final);
    if destino == alvo {
        return Ok(texto_para_frontend(&alvo));
    }
    if destino.exists() {
        return Err("já existe um arquivo ou pasta com esse nome".into());
    }

    fs::rename(&alvo, &destino).map_err(|erro| erro.to_string())?;
    Ok(texto_para_frontend(&destino))
}

/// Cria uma cópia numerada (`Nome (cópia).md`) do arquivo na mesma pasta.
pub(crate) fn duplicar_no_cofre(raiz_do_cofre: &Path, caminho_recebido: &str) -> Result<String, String> {
    let origem = caminho_dentro_da_raiz(raiz_do_cofre, Path::new(caminho_recebido))?;
    if !origem.is_file() {
        return Err("somente arquivos podem ser duplicados".into());
    }
    let pasta_pai = origem.parent().ok_or("pasta pai inválida")?;
    let base = origem.file_stem().and_then(|s| s.to_str()).unwrap_or("Nota");
    let extensao = origem.extension().and_then(|s| s.to_str());

    let destino = proximo_nome_de_copia(pasta_pai, base, extensao);
    fs::copy(&origem, &destino).map_err(|erro| erro.to_string())?;
    Ok(texto_para_frontend(&destino))
}

/// Move um arquivo ou pasta para `pasta_destino`, evitando mover uma pasta para dentro de si mesma.
pub(crate) fn mover_no_cofre(
    raiz_do_cofre: &Path,
    caminho_recebido: &str,
    pasta_destino_recebida: &str,
) -> Result<String, String> {
    let origem = caminho_dentro_da_raiz(raiz_do_cofre, Path::new(caminho_recebido))?;
    if origem == raiz_do_cofre {
        return Err("não é possível mover a pasta principal".into());
    }
    if !origem.exists() {
        return Err("o item selecionado não existe".into());
    }
    let destino_pasta = caminho_dentro_da_raiz(raiz_do_cofre, Path::new(pasta_destino_recebida))?;
    if !destino_pasta.is_dir() {
        return Err("a pasta de destino não existe".into());
    }
    if origem.is_dir() && destino_pasta.starts_with(&origem) {
        return Err("não é possível mover uma pasta para dentro dela mesma".into());
    }

    let nome_item = origem.file_name().ok_or("nome de arquivo inválido")?;
    let destino = destino_pasta.join(nome_item);
    if destino == origem {
        return Ok(texto_para_frontend(&origem));
    }
    if destino.exists() {
        return Err("já existe um item com esse nome na pasta de destino".into());
    }

    fs::rename(&origem, &destino).map_err(|erro| erro.to_string())?;
    Ok(texto_para_frontend(&destino))
}

/// Preserva `.md` ao renomear notas caso o usuário digite apenas o título.
fn nome_de_arquivo_renomeado(alvo: &Path, novo_nome: &str) -> Result<String, String> {
    let extensao_atual = alvo.extension().and_then(|s| s.to_str()).unwrap_or("");
    if extensao_atual.eq_ignore_ascii_case("md") {
        let sem_ext = novo_nome.trim().strip_suffix(".md").or_else(|| novo_nome.trim().strip_suffix(".MD")).unwrap_or(novo_nome);
        let validado = validar_nome_da_nota(sem_ext)?;
        return Ok(format!("{validado}.md"));
    }
    validar_nome_de_pasta(novo_nome)
}

fn proximo_nome_de_copia(pasta_pai: &Path, base: &str, extensao: Option<&str>) -> PathBuf {
    for tentativa in 1..=999 {
        let sufixo = if tentativa == 1 {
            " (cópia)".to_string()
        } else {
            format!(" (cópia {tentativa})")
        };
        let nome = match extensao {
            Some(ext) if !ext.is_empty() => format!("{base}{sufixo}.{ext}"),
            _ => format!("{base}{sufixo}"),
        };
        let candidato = pasta_pai.join(nome);
        if !candidato.exists() {
            return candidato;
        }
    }
    pasta_pai.join(format!("{base} (cópia extra)"))
}

#[cfg(test)]
mod testes {
    use super::*;

    fn criar_area_teste(nome: &str) -> PathBuf {
        let raiz = std::env::temp_dir().join(format!("segundo-cerebro-ops-{nome}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&raiz);
        fs::create_dir_all(&raiz).unwrap();
        raiz.canonicalize().unwrap()
    }

    #[test]
    fn renomear_duplicar_mover_e_apagar_funcionam_dentro_do_cofre() {
        let raiz = criar_area_teste("completo");
        fs::create_dir_all(raiz.join("destino")).unwrap();
        let nota = raiz.join("ideia.md");
        fs::write(&nota, "# Ideia\n").unwrap();

        let renomeada = renomear_no_cofre(&raiz, &nota.to_string_lossy(), "conceito").unwrap();
        assert!(Path::new(&renomeada).ends_with("conceito.md"));

        let copia = duplicar_no_cofre(&raiz, &renomeada).unwrap();
        assert!(Path::new(&copia).ends_with("conceito (cópia).md"));

        let movida = mover_no_cofre(&raiz, &copia, &raiz.join("destino").to_string_lossy()).unwrap();
        let destino_esperado = PathBuf::from(texto_para_frontend(&raiz.join("destino")));
        assert!(Path::new(&movida).starts_with(&destino_esperado));

        apagar_no_cofre(&raiz, &movida).unwrap();
        assert!(!Path::new(&movida).exists());
        assert!(apagar_no_cofre(&raiz, &raiz.to_string_lossy()).is_err());

        fs::remove_dir_all(&raiz).unwrap();
    }

    #[test]
    fn recusa_mover_pasta_para_dentro_dela_mesma() {
        let raiz = criar_area_teste("ciclo");
        let pai = raiz.join("pai");
        let filho = pai.join("filho");
        fs::create_dir_all(&filho).unwrap();

        assert!(mover_no_cofre(&raiz, &pai.to_string_lossy(), &filho.to_string_lossy()).is_err());
        fs::remove_dir_all(&raiz).unwrap();
    }
}
