//! Prints the command layer's JSON so it can be compared with the web reader.
//! Usage: mw-app-json PACK_DIR PINS_JSON summary | search QUERY | dossier DRUG_ID
use mw_app_core::{ReplaySession, Result, Session, pins_from_json};
use std::{env, fs};

fn run() -> Result<()> {
    let args: Vec<String> = env::args().skip(1).collect();
    let [dir, pins, command, rest @ ..] = args.as_slice() else {
        return Err("Usage: mw-app-json PACK_DIR PINS_JSON summary | search QUERY | dossier DRUG_ID".into());
    };
    let pins = fs::read_to_string(pins)?;
    if matches!(command.as_str(), "replay-list" | "replay-case" | "reveal") {
        let dir = std::path::Path::new(dir);
        let replay = ReplaySession::open(dir.join("default"), &pins)?;
        let json = match (command.as_str(), rest) {
            ("replay-list", []) => serde_json::to_string(&replay.list())?,
            ("replay-case", [id]) => serde_json::to_string(&replay.case(id))?,
            ("reveal", [id]) => serde_json::to_string(&replay.reveal(dir.join("reveals"), id)?)?,
            _ => return Err("Unknown replay command".into()),
        };
        println!("{json}");
        return Ok(());
    }
    let session = Session::open(dir, &pins_from_json(&pins)?)?;
    let json = match (command.as_str(), rest) {
        ("summary", []) => serde_json::to_string(&session.summary())?,
        ("search", [query]) => serde_json::to_string(&session.search(query))?,
        ("dossier", [id]) => serde_json::to_string(&session.dossier(id))?,
        _ => return Err("Unknown command".into()),
    };
    println!("{json}");
    Ok(())
}

fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
