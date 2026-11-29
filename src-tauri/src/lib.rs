//! Entrada do aplicativo de notas. Registra só cofre, notas e grafo.
//! Os arquivos de módulos antigos não participam da compilação nem da execução.
mod cofre;
mod configuracao;
mod grafo;
mod notas;

use std::path::Path;
use tauri::Manager;

/// Inicia a janela principal e os comandos de notas.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(cofre::observador::ObservadorDoCofre::novo())
        .manage(cofre::atividade::RegistroDeAtividade::novo())
        .manage(cofre::desfazer::PilhaDeDesfazer::novo())
        .setup(|app| {
            if let Ok(config) = configuracao::ler_configuracao(&app.handle()) {
                if let Some(caminho) = config.cofre {
                    let pasta = Path::new(&caminho);
                    if pasta.is_dir() {
                        cofre::atividade::sincronizar_atividade_do_cofre(&app.handle(), pasta);
                        let observador = app.state::<cofre::observador::ObservadorDoCofre>();
                        let _ = observador.observar_pasta(&app.handle(), pasta);
                    }
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            cofre::comandos::cofre_atual,
            cofre::comandos::abrir_cofre,
            cofre::comandos::criar_cofre,
            cofre::comandos::criar_pasta_no_cofre,
            cofre::comandos::listar_arvore,
            cofre::comandos::assinatura_do_cofre,
            cofre::comandos::apagar_caminho,
            cofre::comandos::renomear_caminho,
            cofre::comandos::duplicar_arquivo,
            cofre::comandos::mover_caminho,
            cofre::atividade::resumo_de_atividade,
            cofre::desfazer::desfazer_ultima_alteracao,
            notas::comandos::listar_notas,
            notas::comandos::ler_nota,
            notas::comandos::salvar_nota,
            notas::comandos::criar_nota,
            notas::comandos::backlinks,
            notas::comandos::guardar_copia_do_conflito,
            notas::comandos::listar_versoes_da_nota,
            notas::comandos::ler_versao_da_nota,
            notas::comandos::restaurar_versao_da_nota,
            notas::comandos::obter_metadados_notas,
            notas::comandos::alternar_marcador_nota,
            notas::comandos::definir_cor_nota,
            grafo::comandos::grafo_do_cofre,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
