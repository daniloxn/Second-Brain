// Entrada do executável desktop. Abre somente o cofre de notas.
// Não atende ganchos de agentes.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
/// Inicia a aplicação Tauri.
fn main() { tauri_app_lib::run() }
