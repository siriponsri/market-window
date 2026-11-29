//! Tauri shell. Read commands over the verified pack. The WebView gets no filesystem, shell
//! or network permission; it can only call these commands.

use mw_app_core::{DossierView, PackSummary, ReplayCaseView, ReplayListView, ReplayRevealView, ReplaySession, SearchResult, Session, pins_from_json};
use std::path::PathBuf;
use std::sync::OnceLock;
use tauri::{AppHandle, Manager};

const PINS: &str = include_str!("../../pins.json");

/// The pack opened at first use. `MW_PACK_DIR` overrides the bundled `pack` resource for development.
static SESSION: OnceLock<Session> = OnceLock::new();
static REPLAY: OnceLock<ReplaySession> = OnceLock::new();

fn pack_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if let Some(dir) = std::env::var_os("MW_PACK_DIR") {
        return Ok(PathBuf::from(dir));
    }
    app.path()
        .resource_dir()
        .map(|dir| dir.join("pack"))
        .map_err(|error| error.to_string())
}

fn session(app: &AppHandle) -> Result<&'static Session, String> {
    if let Some(session) = SESSION.get() {
        return Ok(session);
    }
    let pins = pins_from_json(PINS).map_err(|error| error.to_string())?;
    let opened = Session::open(pack_dir(app)?, &pins).map_err(|error| error.to_string())?;
    Ok(SESSION.get_or_init(|| opened))
}

#[tauri::command]
fn pack_summary(app: AppHandle) -> Result<PackSummary, String> {
    Ok(session(&app)?.summary())
}

#[tauri::command]
fn search_drugs(app: AppHandle, query: String) -> Result<SearchResult, String> {
    Ok(session(&app)?.search(&query))
}

#[tauri::command]
fn get_dossier(app: AppHandle, drug_id: String) -> Result<Option<DossierView>, String> {
    Ok(session(&app)?.dossier(&drug_id))
}

fn replay_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if let Some(dir) = std::env::var_os("MW_REPLAY_DIR") {
        return Ok(PathBuf::from(dir));
    }
    app.path().resource_dir().map(|dir| dir.join("replay")).map_err(|error| error.to_string())
}

fn replay_session(app: &AppHandle) -> Result<&'static ReplaySession, String> {
    if let Some(session) = REPLAY.get() {
        return Ok(session);
    }
    let opened = ReplaySession::open(replay_dir(app)?.join("default"), PINS)
        .map_err(|error| error.to_string())?;
    Ok(REPLAY.get_or_init(|| opened))
}

#[tauri::command]
fn list_replay_cases(app: AppHandle) -> Result<ReplayListView<'static>, String> {
    Ok(replay_session(&app)?.list())
}

#[tauri::command]
fn open_replay_case(app: AppHandle, case_id: String) -> Result<Option<ReplayCaseView<'static>>, String> {
    Ok(replay_session(&app)?.case(&case_id))
}

#[tauri::command]
fn reveal_replay_case(app: AppHandle, case_id: String) -> Result<ReplayRevealView, String> {
    replay_session(&app)?.reveal(replay_dir(&app)?.join("reveals"), &case_id)
        .map_err(|error| error.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![pack_summary, search_drugs, get_dossier, list_replay_cases, open_replay_case, reveal_replay_case])
        .run(tauri::generate_context!())
        .expect("run Market Window");
}
