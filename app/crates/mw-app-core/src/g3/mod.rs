//! G3 lane registration and verification, separate from the frozen G2 pack.
pub mod a;
pub mod b;
pub mod c;

use crate::{Result, Session};
use serde_json::{Value, json};
use std::{collections::BTreeMap, fs, io::Read, path::Path};

pub const VERSION: &str = "mw-g3/1.0.0";
const MAX_MANIFEST: usize = 32 * 1024;
const MAX_MEMBER: usize = 8 * 1024 * 1024;

#[derive(serde::Serialize)]
pub struct LaneContext {
    pub edition: Value,
    pub members: BTreeMap<String, Value>,
}

pub type LocalRecords = BTreeMap<String, Value>;

pub fn lane(module: &Value) -> Option<&'static str> {
    match module.as_str()? {
        "scout" | "studio" | "portfolio" => Some("a"),
        "market" | "competitor" | "regulatory" => Some("b"),
        "scientific" | "patent" | "fto" => Some("c"),
        _ => None,
    }
}

fn current_evidence(session: &Session, query: &Value) -> bool {
    let meta = session.pack().metadata();
    matches!(meta.kind, mw_pack::Kind::TrackA)
        || (matches!(meta.kind, mw_pack::Kind::HistoricalFixture) && lane(&query["module"]) == Some("b")
            && matches!(query["drugId"].as_str(), Some("FICTIONAL SAMPLE 1" | "FICTIONAL SAMPLE 2" |
                "FICTIONAL SAMPLE 3" | "FICTIONAL SAMPLE 4" | "FICTIONAL SAMPLE 5")))
}

pub fn scope(session: &Session, query: &Value) -> Result<Value> {
    let meta = session.pack().metadata();
    let digest = session.pack().manifest_sha256();
    let release = query["release"].as_str();
    if lane(&query["module"]).is_none()
        || ![meta.release_id.as_str(), meta.release_version.as_str(), digest].iter().any(|id| release == Some(id))
        || query["cutoff"] != meta.cutoff
        || query.get("evidenceCutoff").is_some_and(|value| {
            !current_evidence(session, query) || a::date_month(value).is_none()
        })
        || !matches!(query["horizon"].as_u64(), Some(12 | 24))
        || !query["territory"].as_str().is_some_and(|s| (s.len() == 2 && s.bytes().all(|b| b.is_ascii_uppercase()))
            || (s == "ALL" && lane(&query["module"]) == Some("b")))
        || query.get("drugId").is_some_and(|id| !id.as_str().is_some_and(|s| !s.is_empty()))
    {
        return Err("G3 query is outside the installed release scope".into());
    }
    Ok(json!({"id":meta.release_id,"baseDigest":digest,"asOf":meta.cutoff}))
}

const MANIFEST: &[u8] = include_bytes!("../../../../../data-pack/g3/manifest.json");
const MANIFEST_A: &[u8] = include_bytes!("../../../../../data-pack/g3/a/manifest.json");

fn read(dir: Option<&Path>, name: &str, cap: usize) -> Result<Option<Vec<u8>>> {
    if let Some(dir) = dir {
        let file = match fs::File::open(dir.join(name)) {
            Ok(file) => file,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            Err(error) => return Err(error.into()),
        };
        let mut bytes = Vec::new();
        file.take((cap + 1) as u64).read_to_end(&mut bytes)?;
        return Ok(Some(bytes));
    }
    let bytes: &[u8] = match name {
        "manifest.json" => MANIFEST,
        "a/manifest.json" => MANIFEST_A,
        "a/portfolio.json" => include_bytes!("../../../../../data-pack/g3/a/portfolio.json"),
        "a/scout.json" => include_bytes!("../../../../../data-pack/g3/a/scout.json"),
        "a/studio.json" => include_bytes!("../../../../../data-pack/g3/a/studio.json"),
        "b/manifest.json" => include_bytes!("../../../../../data-pack/g3/b/manifest.json"),
        "b/modules.json" => include_bytes!("../../../../../data-pack/g3/b/modules.json"),
        "b/captured-observations.json" => include_bytes!("../../../../../data-pack/g3/b/captured-observations.json"),
        "b/orange-book.json" => include_bytes!("../../../../../data-pack/g3/b/orange-book.json"),
        "b/us-products.json" => include_bytes!("../../../../../data-pack/g3/b/us-products.json"),
        "b/thai.json" => include_bytes!("../../../../../data-pack/g3/b/thai.json"),
        "b/medicaid.json" => include_bytes!("../../../../../data-pack/g3/b/medicaid.json"),
        "b/approvals.json" => include_bytes!("../../../../../data-pack/g3/b/approvals.json"),
        "b/england.json" => include_bytes!("../../../../../data-pack/g3/b/england.json"),
        "c/manifest.json" => include_bytes!("../../../../../data-pack/g3/c/manifest.json"),
        "c/patent.json" => include_bytes!("../../../../../data-pack/g3/c/patent.json"),
        "c/patent-editions.json" => include_bytes!("../../../../../data-pack/g3/c/patent-editions.json"),
        "c/fto.json" => include_bytes!("../../../../../data-pack/g3/c/fto.json"),
        "c/fto-fixture.json" => include_bytes!("../../../../../data-pack/g3/c/fto-fixture.json"),
        "c/scientific-fixture.json" => include_bytes!("../../../../../data-pack/g3/c/scientific-fixture.json"),
        "c/chembl.json" => include_bytes!("../../../../../data-pack/g3/c/chembl.json"),
        "c/orange-book.json" => include_bytes!("../../../../../data-pack/g3/c/orange-book.json"),
        "c/us-listings.json" => include_bytes!("../../../../../data-pack/g3/c/us-listings.json"),
        "c/trials.json" => include_bytes!("../../../../../data-pack/g3/c/trials.json"),
        "c/trials-pack.json" => include_bytes!("../../../../../data-pack/g3/c/trials-pack.json"),
        "c/mechanisms.json" => include_bytes!("../../../../../data-pack/g3/c/mechanisms.json"),
        _ => return Ok(None),
    };
    Ok(Some(bytes.to_vec()))
}

fn checked(bytes: &[u8], hash: &Value, size: usize, cap: usize) -> Result<Value> {
    if bytes.len() != size || size > cap || hash.as_str() != Some(mw_pack::sha256(bytes).as_str()) {
        return Err("G3 digest or size mismatch".into());
    }
    Ok(serde_json::from_slice(bytes)?)
}

pub fn open_sidecar(session: &Session, query: &Value, pins: &str, dir: Option<&Path>) -> Result<Option<LaneContext>> {
    let base = scope(session, query)?;
    let lane = lane(&query["module"]).expect("scope validates lane");
    let trusted: Value = serde_json::from_str(pins)?;
    let Some(root_bytes) = read(dir, "manifest.json", MAX_MANIFEST)? else { return Ok(None); };
    let root = checked(&root_bytes, &trusted["g3"], root_bytes.len(), MAX_MANIFEST)?;
    if root["version"] != VERSION { return Err("Unsupported G3 registrar version".into()); }
    let Some(entry) = root["lanes"].get(lane) else { return Ok(None); };
    let descriptor_bytes = read(dir, &format!("{lane}/manifest.json"), MAX_MANIFEST)?
        .ok_or("Missing G3 lane manifest")?;
    let descriptor = checked(&descriptor_bytes, &entry["sha256"], entry["size_bytes"].as_u64().unwrap_or(0) as usize, MAX_MANIFEST)?;
    let rights = &descriptor["rights"];
    if descriptor["version"] != VERSION || descriptor["lane"] != lane
        || !descriptor["edition"].as_str().is_some_and(|s| !s.is_empty())
        || a::date_month(&descriptor["asOf"]).is_none()
        || !descriptor["compatibleBaseDigests"].as_array().is_some_and(|digests| digests.contains(&base["baseDigest"]))
        || rights["redistribution"] != true || rights["commercialUse"] != true
        || !["license", "attribution"].iter().all(|field| rights[field].as_str().is_some_and(|s| !s.is_empty()))
    {
        return Err("Incompatible or unadmitted G3 sidecar".into());
    }
    // asOf is the assembly date. Lane adapters project the eligible rows against the query cutoff.
    if descriptor.get("evidenceThrough").is_some_and(|date| a::date_month(date).is_none()) {
        return Err("Invalid G3 evidence cutoff".into());
    }
    let cutoff = if current_evidence(session, query) {
        query.get("evidenceCutoff").unwrap_or(&descriptor["asOf"])
    } else {
        &query["cutoff"]
    };
    if descriptor.get("evidenceThrough").is_some_and(|date| date.as_str() > cutoff.as_str()) {
        return Ok(None);
    }
    let inventory = descriptor["members"].as_object().ok_or("Invalid G3 member inventory")?;
    if inventory.is_empty() || inventory.len() > 64 { return Err("Invalid G3 member inventory".into()); }
    let mut total = 0usize;
    let mut members = BTreeMap::new();
    for (file, member) in inventory {
        let Some(size) = member["size_bytes"].as_u64().filter(|n| (1..=MAX_MEMBER as u64).contains(n)) else {
            return Err("Invalid G3 member size".into());
        };
        let stem = file.strip_suffix(".json").ok_or("Invalid G3 member extension")?;
        if stem.is_empty() || stem == "manifest" || !stem.as_bytes()[0].is_ascii_alphanumeric()
            || !stem.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
        {
            return Err("Invalid G3 member name".into());
        }
        let size = size as usize;
        total += size;
        if total > 32 * 1024 * 1024 { return Err("G3 member inventory exceeds size limit".into()); }
        let bytes = read(dir, &format!("{lane}/{file}"), size)?.ok_or("Missing G3 sidecar member")?;
        members.insert(file.clone(), checked(&bytes, &member["sha256"], size, MAX_MEMBER)?);
    }
    Ok(Some(LaneContext { edition: json!({"id":descriptor["edition"],"asOf":descriptor["asOf"],
        "baseDigest":base["baseDigest"],"sidecarDigest":entry["sha256"]}), members }))
}

/// Wire projection for the lane A renderer. Digests come from the pinned manifest bytes.
pub fn sidecar_json(context: Option<LaneContext>) -> Value {
    let Some(context) = context else { return Value::Null; };
    let manifest: Value = serde_json::from_slice(MANIFEST_A).expect("embedded manifest");
    let digests: BTreeMap<_, _> = manifest["members"].as_object().into_iter().flatten()
        .map(|(name, entry)| (name.clone(), entry["sha256"].clone())).collect();
    json!({"edition":context.edition,"members":context.members,"memberDigests":digests})
}

pub fn calculate(method: &str, input: &Value) -> Value {
    match method {
        "studio" => a::calculate_studio(input),
        "preference" => a::calculate_preference(input),
        _ => a::failure("method", "", "unsupported_action", "Unknown calculation."),
    }
}

pub fn empty_view(query: &Value, edition: Value, status: &str) -> Value {
    let mut view = json!({"version":VERSION,"module":query["module"],"status":status,"edition":edition,
        "rows":[],"units":{},"sources":[],"openTasks":[{"id":format!("sidecar/{}",query["module"].as_str().unwrap_or("")),
            "label":"Open a compatible verified sidecar edition."}]});
    if query["module"] == "fto" {
        view["disclaimer"] = json!("Decision support only. Qualified counsel determines freedom to operate.");
    }
    view
}

fn effective_query(session: &Session, query: &Value, context: &LaneContext) -> Value {
    let mut active = query.clone();
    if current_evidence(session, query) {
        active["cutoff"] = query.get("evidenceCutoff").unwrap_or(&context.edition["asOf"]).clone();
    }
    if active["cutoff"].as_str() > context.edition["asOf"].as_str() {
        active["cutoff"] = context.edition["asOf"].clone();
    }
    active
}

pub fn read_lane(session: &Session, query: &Value, pins: &str, dir: Option<&Path>, records: &LocalRecords) -> Result<Value> {
    let edition = scope(session, query)?;
    match open_sidecar(session, query, pins, dir) {
        Ok(Some(context)) => {
            let active = effective_query(session, query, &context);
            match lane(&query["module"]) {
                Some("b") => Ok(b::read_module(&active, &context)),
                Some("c") => Ok(c::read_module_with_records(&active, &context, records)),
                _ => Ok(empty_view(query, edition, "unavailable")),
            }
        },
        Ok(None) => Ok(empty_view(query, edition, "unavailable")),
        Err(_) => Ok(empty_view(query, edition, "incompatible")),
    }
}

pub fn run_local_action(session: &Session, query: &Value, action: &Value, pins: &str, dir: Option<&Path>,
    records: &mut LocalRecords) -> Result<Value> {
    let lane = lane(&query["module"]);
    if action["module"] != query["module"] || !matches!(lane, Some("b" | "c")) {
        return Ok(a::failure("module", "", "out_of_scope", "Choose an action for the current projection."));
    }
    let Some(mut context) = open_sidecar(session, query, pins, dir)? else {
        return Ok(a::failure("action", "", "unavailable", "Open a verified module before running a local action."));
    };
    let active = effective_query(session, query, &context);
    let view = if lane == Some("b") {
        b::read_module(&active, &context)
    } else {
        c::read_module_with_records(&active, &context, records)
    };
    let row_id = &action["payload"]["rowId"];
    if let Some(id) = row_id.as_str() {
        if !view["rows"].as_array().is_some_and(|rows| rows.iter().any(|row| row["id"] == id)) {
            return Ok(a::failure("rowId", id, "out_of_scope", "Choose a row from the current projection."));
        }
    } else if lane == Some("c") {
        return Ok(a::failure("rowId", "", "out_of_scope", "Choose a row from the current projection."));
    }
    if lane == Some("b") && action["action"] == "exportReferral" {
        let payload = &action["payload"];
        let releases = [&query["release"], &context.edition["id"], &context.edition["baseDigest"]];
        if payload["drugId"] != active["drugId"] || payload["territory"] != active["territory"]
            || (payload["cutoff"] != active["cutoff"] && payload["cutoff"] != query["cutoff"])
            || !releases.contains(&&payload["release"]) {
            return Ok(a::failure("payload", "", "out_of_scope", "Use the current regulatory projection."));
        }
        let mut projection = action.clone();
        projection["payload"] = json!({"drugId":active["drugId"],"territory":active["territory"],
            "cutoff":active["cutoff"],"release":context.edition["id"]});
        return Ok(b::run_local_action(&projection, &context, records));
    }
    if lane == Some("c") && active["cutoff"].as_str() < context.edition["asOf"].as_str() {
        context.edition["asOf"] = active["cutoff"].clone();
    }
    Ok(if lane == Some("b") { b::run_local_action(action, &context, records) }
        else { c::run_local_action(action, &context, records) })
}
