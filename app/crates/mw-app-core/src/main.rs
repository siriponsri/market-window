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
    if let ("g3-calculate", [method, input]) = (command.as_str(), rest) {
        println!("{}", mw_app_core::g3::calculate(method, &serde_json::from_str(input)?));
        return Ok(());
    }
    let session = Session::open(dir, &pins_from_json(&pins)?)?;
    let json = match (command.as_str(), rest) {
        ("research-read", [query, research_dir]) => {
            let pin = mw_app_core::research::trusted_pin(&pins).ok_or("Missing research manifest pin")?;
            serde_json::to_string(&mw_app_core::research::read(
                std::path::Path::new(research_dir), &pin, &serde_json::from_str(query)?,
                &session.summary().manifest_sha256,
            ))?
        }
        ("workflow-case", [request, research_dir]) => {
            use mw_app_core::{research, workflow::integration};
            let request: serde_json::Value = serde_json::from_str(request)?;
            let pin = research::trusted_pin(&pins).ok_or("Missing research manifest pin")?;
            let as_of = research::trusted_as_of(&pins).ok_or("Missing research edition date")?;
            integration::run(std::path::Path::new(research_dir), &pin, &session.summary().manifest_sha256,
                &as_of, &serde_json::from_value(request["query"].clone())?,
                request.get("records").cloned().map(serde_json::from_value).transpose()?.unwrap_or_default(),
                serde_json::from_value(request["action"].clone())?, request["now"].as_str().unwrap_or(""))?.to_string()
        }
        ("g3-base", [query]) => serde_json::to_string(&mw_app_core::g3::a::frozen_base(&session, &serde_json::from_str(query)?)?)?,
        ("g3-read", [query]) => serde_json::to_string(&mw_app_core::g3::read_lane(
            &session, &serde_json::from_str(query)?, &pins, std::env::var_os("MW_G3_DIR").as_deref().map(std::path::Path::new),
            &mw_app_core::g3::LocalRecords::new(),
        )?)?,
        ("g3-sidecar", [query]) => serde_json::to_string(&mw_app_core::g3::sidecar_json(mw_app_core::g3::open_sidecar(
            &session, &serde_json::from_str(query)?, &pins, std::env::var_os("MW_G3_DIR").as_deref().map(std::path::Path::new),
        )?))?,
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
