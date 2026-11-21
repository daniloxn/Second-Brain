//! Janela do chat: pequena no topo, independente da janela de trabalho.
use tauri::{Emitter, Manager};

// Limita a área visível e clicável dentro da janela fixa do Windows.
#[cfg(windows)]
fn recortar_ilha(janela: &tauri::WebviewWindow, largura: u32, altura: u32, escala: f64, tamanho_visivel: (f64, f64, f64)) -> Result<(), String> {
    use std::ffi::c_void;

    #[link(name = "user32")]
    unsafe extern "system" {
        fn SetWindowRgn(hwnd: *mut c_void, regiao: *mut c_void, redesenhar: i32) -> i32;
    }
    #[link(name = "gdi32")]
    unsafe extern "system" {
        fn CreateRectRgn(esquerda: i32, topo: i32, direita: i32, base: i32) -> *mut c_void;
        fn CreateRoundRectRgn(esquerda: i32, topo: i32, direita: i32, base: i32, largura_elipse: i32, altura_elipse: i32) -> *mut c_void;
        fn CombineRgn(destino: *mut c_void, primeira: *mut c_void, segunda: *mut c_void, modo: i32) -> i32;
        fn DeleteObject(objeto: *mut c_void) -> i32;
    }

    let hwnd = janela.hwnd().map_err(|erro| erro.to_string())?;
    let regiao = {
        let (largura_visivel, altura_visivel, raio_inferior) = tamanho_visivel;
        let largura_da_aba = ((largura_visivel * escala).ceil() as u32).min(largura);
        let altura_da_aba = ((altura_visivel * escala).ceil() as u32).min(altura);
        let esquerda = (largura - largura_da_aba) / 2;
        let direita = largura - esquerda;
        // Arredonda para fora para preservar as bordas em escalas fracionárias.
        let raio = ((raio_inferior * escala).round() as i32)
            .min(altura_da_aba as i32 / 2)
            .min((direita - esquerda) as i32 / 2);
        let regiao = unsafe {
            if raio > 0 {
                CreateRoundRectRgn(esquerda as i32, 0, direita as i32 + 1, altura_da_aba as i32 + 1, 2 * raio, 2 * raio)
            } else {
                CreateRectRgn(esquerda as i32, 0, direita as i32, altura_da_aba as i32)
            }
        };
        if regiao.is_null() { return Err("Não foi possível criar a região da ilha".into()); }
        if raio > 0 {
            // Preenche os cantos superiores, preservando apenas as curvas de baixo.
            const RGN_OR: i32 = 2;
            let topo = unsafe { CreateRectRgn(esquerda as i32, 0, direita as i32, raio) };
            let combinada = !topo.is_null() && unsafe { CombineRgn(regiao, regiao, topo, RGN_OR) } != 0;
            if !topo.is_null() { unsafe { DeleteObject(topo) }; }
            if !combinada {
                unsafe { DeleteObject(regiao) };
                return Err("Não foi possível completar a região da ilha".into());
            }
        }
        regiao
    };

    // Após sucesso o Windows assume a região. Em caso de falha ela ainda é nossa.
    if unsafe { SetWindowRgn(hwnd.0, regiao, 1) } == 0 {
        if !regiao.is_null() { unsafe { DeleteObject(regiao) }; }
        return Err("Não foi possível aplicar a região da ilha".into());
    }
    Ok(())
}

// Aplica o retângulo inteiro em uma operação para a ilha continuar centralizada.
#[cfg(windows)]
fn aplicar_retangulo(janela: &tauri::WebviewWindow, x: i32, y: i32, largura: u32, altura: u32) -> Result<(), String> {
    use std::ffi::c_void;

    #[link(name = "user32")]
    unsafe extern "system" {
        fn SetWindowPos(hwnd: *mut c_void, ordem: *mut c_void, x: i32, y: i32, largura: i32, altura: i32, opcoes: u32) -> i32;
    }

    const SWP_NOZORDER: u32 = 0x0004;
    const SWP_NOACTIVATE: u32 = 0x0010;
    let hwnd = janela.hwnd().map_err(|erro| erro.to_string())?;
    // O handle pertence à janela viva e os sinalizadores preservam foco e ordem.
    let aplicado = unsafe {
        SetWindowPos(hwnd.0, std::ptr::null_mut(), x, y, largura as i32, altura as i32, SWP_NOZORDER | SWP_NOACTIVATE)
    };
    if aplicado == 0 { return Err(std::io::Error::last_os_error().to_string()); }
    Ok(())
}

// Usa a geometria portátil do Tauri fora do Windows.
#[cfg(not(windows))]
fn aplicar_retangulo(janela: &tauri::WebviewWindow, x: i32, y: i32, largura: u32, altura: u32) -> Result<(), String> {
    janela.set_size(tauri::PhysicalSize::new(largura, altura)).map_err(|erro| erro.to_string())?;
    janela.set_position(tauri::PhysicalPosition::new(x, y)).map_err(|erro| erro.to_string())
}

// Centraliza a ilha na área útil e encaixa sua borda superior no topo.
fn posicionar(janela: &tauri::WebviewWindow, expandida: bool, conversa: bool, repouso: bool) -> Result<(), String> {
    let monitor = janela.current_monitor().map_err(|e| e.to_string())?
        .or(janela.primary_monitor().map_err(|e| e.to_string())?)
        .ok_or("Não foi possível localizar o monitor da ilha")?;
    let area = monitor.work_area();
    let escala = monitor.scale_factor();
    let tamanho_visivel = match (expandida, conversa, repouso) {
        (false, _, true) => (56.0, 22.0, 10.0),
        (false, _, _) => (248.0, 36.0, 17.0),
        (true, false, _) => (520.0, 144.0, 24.0),
        (true, true, _) => (440.0, 340.0, 24.0),
    };
    // Um WebView estável evita um quadro com a origem nova e a viewport antiga.
    let (largura, altura) = if cfg!(windows) { (520.0, 340.0) } else { (tamanho_visivel.0, tamanho_visivel.1) };
    let largura = (largura * escala) as u32;
    let altura = (altura * escala) as u32;
    let margem_lateral = (12.0 * escala) as u32;
    let margem_inferior = (12.0 * escala) as u32;
    let largura = largura.min(area.size.width.saturating_sub(margem_lateral * 2).max(1));
    let altura = altura.min(area.size.height.saturating_sub(margem_inferior).max(1));
    let x = area.position.x + (area.size.width as i32 - largura as i32) / 2;
    let y = area.position.y;
    let tamanho = tauri::PhysicalSize::new(largura, altura);
    let posicao = tauri::PhysicalPosition::new(x, y);
    if janela.outer_size().ok() != Some(tamanho) || janela.outer_position().ok() != Some(posicao) {
        aplicar_retangulo(janela, x, y, largura, altura)?;
    }
    #[cfg(windows)]
    recortar_ilha(janela, largura, altura, escala, tamanho_visivel)?;
    Ok(())
}

#[tauri::command]
// Segue a forma animada da ilha sem alterar a posição nem o tamanho do WebView.
pub fn recortar_quadro_da_ilha(app: tauri::AppHandle, largura: f64, altura: f64, raio: f64) -> Result<(), String> {
    #[cfg(windows)]
    {
        if ![largura, altura, raio].iter().all(|medida| medida.is_finite())
            || largura <= 0.0 || altura <= 0.0 || raio < 0.0
        {
            return Err("Geometria inválida para o recorte da ilha".into());
        }
        let janela = app.get_webview_window("ilha").ok_or("Ilha indisponível")?;
        let tamanho = janela.outer_size().map_err(|erro| erro.to_string())?;
        let escala = janela.scale_factor().map_err(|erro| erro.to_string())?;
        recortar_ilha(&janela, tamanho.width, tamanho.height, escala, (largura, altura, raio))?;
    }
    #[cfg(not(windows))]
    let _ = (app, largura, altura, raio);
    Ok(())
}

#[tauri::command]
pub fn dimensionar_ilha(app: tauri::AppHandle, expandida: bool, conversa: Option<bool>, repouso: Option<bool>) -> Result<(), String> {
    let janela = app.get_webview_window("ilha").ok_or("Ilha indisponível")?;
    posicionar(&janela, expandida, conversa.unwrap_or(false), repouso.unwrap_or(false))?;
    if !janela.is_visible().map_err(|erro| erro.to_string())? {
        janela.show().map_err(|erro| erro.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn abrir_chat_na_ilha(app: tauri::AppHandle, pedido: Option<String>) -> Result<(), String> {
    let janela = app.get_webview_window("ilha").ok_or("Ilha indisponível")?;
    janela.emit("ilha-abrir", pedido).map_err(|e| e.to_string())?;
    janela.set_focus().map_err(|e| e.to_string())
}

#[derive(Clone, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SecaoDaJanelaPrincipal { Configuracoes, Tarefas, Projetos, Notas }

// Abre a janela principal e, quando solicitada, seleciona a seção do atalho.
#[tauri::command]
pub fn abrir_janela_principal(app: tauri::AppHandle, secao: Option<SecaoDaJanelaPrincipal>) -> Result<(), String> {
    let janela = app.get_webview_window("main").ok_or("Janela indisponível")?;
    janela.show().map_err(|e| e.to_string())?;
    janela.unminimize().map_err(|e| e.to_string())?;
    if let Some(secao) = secao {
        janela.emit("abrir-secao-da-ilha", secao).map_err(|erro| erro.to_string())?;
    }
    janela.set_focus().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn encerrar_aplicativo(app: tauri::AppHandle) { app.exit(0); }
