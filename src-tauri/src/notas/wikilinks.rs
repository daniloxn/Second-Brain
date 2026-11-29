//! Leitura de links internos de notas (`[[...]]` e `[texto](caminho/nota.md)`) numa linha.
//! Função pura: não toca no disco.

/// Lista os alvos de todos os links para notas `.md` de uma linha, já normalizados:
/// minúsculos, sem `|alias`, sem `#seção`, sem pasta e sem `.md`.
pub(crate) fn extrair_alvos_dos_wikilinks(linha: &str) -> Vec<String> {
    let mut alvos_encontrados = Vec::new();
    extrair_wikilinks_da_linha(linha, &mut alvos_encontrados);
    extrair_links_markdown_da_linha(linha, &mut alvos_encontrados);
    alvos_encontrados
}

fn extrair_wikilinks_da_linha(linha: &str, saida: &mut Vec<String>) {
    let mut restante = linha;
    while let Some(abertura) = restante.find("[[") {
        let depois = &restante[abertura + 2..];
        let Some(fechamento) = depois.find("]]") else {
            break;
        };
        let alvo = normalizar_alvo(&depois[..fechamento]);
        if !alvo.is_empty() {
            saida.push(alvo);
        }
        restante = &depois[fechamento + 2..];
    }
}

/// Extrai links Markdown padrão `[rótulo](destino.md)`, inclusive caminhos relativos com espaços.
fn extrair_links_markdown_da_linha(linha: &str, saida: &mut Vec<String>) {
    let bytes = linha.as_bytes();
    let mut cursor = 0;
    while cursor < bytes.len() {
        let Some(rel_abre) = linha[cursor..].find('[') else {
            break;
        };
        let pos_abre = cursor + rel_abre;
        // Ignora wikilinks `[[...]]` e imagens `![...]`.
        if pos_abre > 0 && bytes[pos_abre - 1] == b'!' {
            cursor = pos_abre + 1;
            continue;
        }
        if bytes.get(pos_abre + 1) == Some(&b'[') {
            cursor = pos_abre + 2;
            continue;
        }
        let Some(rel_fecha_colchete) = linha[pos_abre + 1..].find("](") else {
            cursor = pos_abre + 1;
            continue;
        };
        let inicio_destino = pos_abre + 1 + rel_fecha_colchete + 2;
        let Some(rel_fecha_par) = linha[inicio_destino..].find(')') else {
            cursor = inicio_destino;
            continue;
        };
        let destino_bruto = linha[inicio_destino..inicio_destino + rel_fecha_par].trim();
        if let Some(alvo) = normalizar_destino_markdown(destino_bruto) {
            saida.push(alvo);
        }
        cursor = inicio_destino + rel_fecha_par + 1;
    }
}

fn normalizar_destino_markdown(destino: &str) -> Option<String> {
    let limpo = destino.trim().trim_start_matches('<').trim_end_matches('>').trim();
    let minusculo = limpo.to_lowercase();
    if minusculo.is_empty()
        || minusculo.starts_with("http://")
        || minusculo.starts_with("https://")
        || minusculo.starts_with("mailto:")
        || minusculo.starts_with('#')
    {
        return None;
    }
    let sem_secao = limpo.split('#').next().unwrap_or("").trim();
    if !sem_secao.to_lowercase().ends_with(".md") {
        return None;
    }
    let decodificado = sem_secao.replace("%20", " ");
    let alvo = normalizar_alvo(&decodificado);
    (!alvo.is_empty()).then_some(alvo)
}

/// Reduz o conteúdo de um link ao nome da nota que ele aponta.
fn normalizar_alvo(conteudo_do_link: &str) -> String {
    let antes_do_alias = conteudo_do_link.split('|').next().unwrap_or("");
    let antes_da_secao = antes_do_alias.split('#').next().unwrap_or("").trim();
    let normalizado_barras = antes_da_secao.replace('\\', "/");
    let ultimo_trecho = normalizado_barras.rsplit('/').next().unwrap_or(&normalizado_barras).trim();
    let minusculo = ultimo_trecho.to_lowercase();
    minusculo.strip_suffix(".md").unwrap_or(&minusculo).to_string()
}

#[cfg(test)]
mod testes {
    use super::extrair_alvos_dos_wikilinks;

    #[test]
    fn extrai_nome_em_minusculas() {
        assert_eq!(extrair_alvos_dos_wikilinks("veja [[Projeto X]] agora"), vec!["projeto x"]);
    }

    #[test]
    fn ignora_alias_secao_e_pasta() {
        assert_eq!(extrair_alvos_dos_wikilinks("[[nota|apelido]]"), vec!["nota"]);
        assert_eq!(extrair_alvos_dos_wikilinks("[[nota#secao]]"), vec!["nota"]);
        assert_eq!(extrair_alvos_dos_wikilinks("[[pasta/nota.md]]"), vec!["nota"]);
    }

    #[test]
    fn ignora_colchete_sem_fechamento_e_link_vazio() {
        assert!(extrair_alvos_dos_wikilinks("[[sem fim").is_empty());
        assert!(extrair_alvos_dos_wikilinks("[[]]").is_empty());
    }

    #[test]
    fn encontra_varios_links_na_mesma_linha() {
        assert_eq!(extrair_alvos_dos_wikilinks("[[a]] e [[b]]"), vec!["a", "b"]);
    }

    #[test]
    fn extrai_links_markdown_com_espacos_e_caminhos_relativos() {
        let linha = "Consultar [Preferências de Trabalho](../Preferências de Trabalho.md), [Métodos](../Métodos%20e%20Critérios.md#topo), ![img](foto.png) e [site](https://exemplo.com/a.md).";
        assert_eq!(
            extrair_alvos_dos_wikilinks(linha),
            vec!["preferências de trabalho", "métodos e critérios"]
        );
    }
}
