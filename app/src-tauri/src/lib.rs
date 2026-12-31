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

#[tauri::command]
fn g3_base(app: AppHandle, query: serde_json::Value) -> Result<serde_json::Value, String> {
    mw_app_core::g3::a::frozen_base(session(&app)?, &query).map_err(|error| error.to_string())
}

/// The bundled evidence edition named by its pin. `MW_G3_DIR` overrides it for development.
fn g3_dir(app: &AppHandle) -> Option<PathBuf> {
    if let Some(dir) = std::env::var_os("MW_G3_DIR") {
        return Some(PathBuf::from(dir));
    }
    let pins: serde_json::Value = serde_json::from_str(PINS).ok()?;
    let dir = app.path().resource_dir().ok()?.join("g3").join(pins["g3"].as_str()?);
    dir.is_dir().then_some(dir)
}

#[tauri::command]
fn g3_sidecar(app: AppHandle, query: serde_json::Value) -> Result<serde_json::Value, String> {
    if mw_app_core::g3::lane(&query["module"]) != Some("a") {
        return Err("G3 sidecar payload is outside the calculation lane".into());
    }
    let dir = g3_dir(&app);
    mw_app_core::g3::open_sidecar(session(&app)?, &query, PINS, dir.as_deref())
        .map(mw_app_core::g3::sidecar_json).map_err(|error| error.to_string())
}

#[tauri::command]
fn g3_calculate(method: String, input: serde_json::Value) -> serde_json::Value {
    mw_app_core::g3::calculate(&method, &input)
}

#[tauri::command]
fn g3_read(app: AppHandle, query: serde_json::Value, records: mw_app_core::g3::LocalRecords) -> Result<serde_json::Value, String> {
    let dir = g3_dir(&app);
    mw_app_core::g3::read_lane(session(&app)?, &query, PINS, dir.as_deref(), &records)
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn g3_action(app: AppHandle, query: serde_json::Value, action: serde_json::Value,
    mut records: mw_app_core::g3::LocalRecords) -> Result<serde_json::Value, String> {
    let dir = g3_dir(&app);
    let result = mw_app_core::g3::run_local_action(session(&app)?, &query, &action, PINS, dir.as_deref(), &mut records)
        .map_err(|error| error.to_string())?;
    Ok(serde_json::json!({"result":result,"records":records}))
}

#[tauri::command]
fn research_read(app: AppHandle, query: serde_json::Value) -> mw_app_core::research::Pane {
    use mw_app_core::research::{self, Pane, PaneState};
    if query.as_object().is_none_or(|keys| !keys.contains_key("binding")) {
        return Pane::empty(PaneState::Incompatible);
    }
    let (Some(pin), Ok(query), Ok(session), Ok(resources)) = (
        research::trusted_pin(PINS), serde_json::from_value(query), session(&app), app.path().resource_dir(),
    ) else {
        return Pane::empty(PaneState::Incompatible);
    };
    research::read(&resources.join("research").join(&pin), &pin, &query, &session.summary().manifest_sha256)
}

#[tauri::command]
fn workflow_case(
    app: AppHandle, query: mw_app_core::workflow::integration::Query,
    records: mw_app_core::workflow::integration::Records,
    action: Option<mw_app_core::workflow::integration::Action>, now: String,
) -> Result<serde_json::Value, String> {
    use mw_app_core::{research, workflow::integration};
    let pin = research::trusted_pin(PINS).ok_or("Missing research manifest pin")?;
    let as_of = research::trusted_as_of(PINS).ok_or("Missing research edition date")?;
    let resources = app.path().resource_dir().map_err(|error| error.to_string())?;
    integration::run(&resources.join("research").join(&pin), &pin, &session(&app)?.summary().manifest_sha256,
        &as_of, &query, records, action, &now).map_err(|error| error.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![pack_summary, search_drugs, get_dossier, list_replay_cases, open_replay_case, reveal_replay_case, g3_base, g3_sidecar, g3_calculate, g3_read, g3_action, research_read, workflow_case])
        .run(tauri::generate_context!())
        .expect("run Market Window");
}
