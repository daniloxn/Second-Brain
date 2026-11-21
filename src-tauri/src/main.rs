// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    // O Claude Code chama este mesmo executável como gancho de aprovação; nesse caso não abre janela.
    if std::env::args().nth(1).as_deref() == Some(tauri_app_lib::ARGUMENTO_DO_GANCHO_DE_APROVACAO) {
        tauri_app_lib::rodar_gancho_de_aprovacao();
        return;
    }
    tauri_app_lib::run()
}
