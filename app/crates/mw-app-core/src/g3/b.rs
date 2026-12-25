//! Market, Competitor and Regulatory projections from verified lane B members.
use super::{LaneContext, LocalRecords, VERSION};
use serde_json::{Map, Value, json};
use std::collections::HashSet;

const EXPORT_FIELDS: &[&str] = &[
    "id", "country", "authority", "edition", "status", "kind", "form", "route", "strength",
    "registrationStatus", "beWaiverStatus", "nationalAdoptionStatus", "registrationDate", "applicationNumber",
    "approvalDate", "availableOn",
];
const SOURCE_FIELDS: &[&str] = &["sourceId", "edition", "sha256", "locator", "url", "synthetic", "issuer", "license", "termsUrl", "capturedAt", "coverageState"];
const TASK_FIELDS: &[&str] = &["id", "label", "rowId", "owner"];

fn iso_date(value: &str) -> bool {
    let bytes = value.as_bytes();
    bytes.len() == 10 && bytes.iter().enumerate().all(|(index, byte)| {
        if matches!(index, 4 | 7) { *byte == b'-' } else { byte.is_ascii_digit() }
    })
}

fn competitor_counts(rows: &[Value]) -> Value {
    let presentations = rows.iter()
        .filter(|row| row["kind"] == "presentation")
        .map(|row| (&row["country"], &row["id"]))
        .collect::<HashSet<_>>().len();
    let mut counts = json!({"presentations": presentations});
    for role in ["holder", "manufacturer", "sponsor", "applicant", "recorded-assignee"] {
        let kind = if role == "sponsor" { "pipeline-lead" } else { "company-role" };
        let distinct = rows.iter()
            .filter(|row| row["kind"] == kind && row["role"] == role)
            .filter_map(|row| {
                let name = row["originalName"].as_str().filter(|name| !name.is_empty())?;
                let trial = if role == "sponsor" {
                    row["trialId"].as_str().filter(|id| !id.is_empty())?
                } else {
                    ""
                };
                Some((&row["country"], name, trial))
            })
            .collect::<HashSet<_>>().len();
        counts[role] = json!(distinct);
    }
    counts
}

/// The national files keep one list per measure. Each quarter becomes an ordinary market point here.
fn series_entries(name: &str, drug_id: &str, context: &LaneContext) -> Vec<Value> {
    let Some(member) = context.members.get(&format!("{name}.json"))
        .filter(|member| member["schema"] == format!("mw-g3b-{name}/1")) else {
        return Vec::new();
    };
    let count = if name == "medicaid" { "packages" } else { "substances" };
    let drug = &member["drugs"][drug_id];
    let (Some(units), Some(all)) = (member["units"].as_object(), member["periods"].as_array()) else {
        return Vec::new();
    };
    let Some(first) = all.iter().position(|period| *period == drug["from"]) else { return Vec::new() };
    units.iter().flat_map(|(measure, unit)| all[first..].iter().enumerate().map(move |(index, period)| {
        let value = &drug[measure][index];
        let period = period.as_str().unwrap_or("");
        let mut sources = vec![member["sources"][period.get(..4).unwrap_or("")].clone()];
        if name == "medicaid" {
            sources.push(member["sources"]["packages"].clone());
        }
        json!({
            "module": "market", "drugId": drug_id, "availableOn": member["availableOn"], "tasks": [],
            "row": {
                "id": format!("{name}:{measure}:{period}"), "country": member["country"], "measure": measure,
                "kind": "market-point", "unit": unit, "channel": member["channel"], "period": period,
                "value": if value.is_number() { value.clone() } else { Value::Null },
                "coverage": if value.is_number() { "reported" } else { value.as_str().unwrap_or("missing-quarter") },
                "lastObservation": all.last(), count: drug[count],
            },
            "sources": sources,
        })
    })).collect()
}

/// First FDA approvals. The source of each row points at FDA's own page of that application.
fn approval_entries(drug_id: &str, context: &LaneContext) -> Vec<Value> {
    let Some(member) = context.members.get("approvals.json").filter(|m| m["schema"] == "mw-g3b-approvals/1") else {
        return Vec::new();
    };
    member["drugs"][drug_id].as_array().into_iter().flatten().map(|approval| {
        let application = approval["applicationNumber"].as_str().unwrap_or("");
        let mut row = approval.clone();
        row["id"] = json!(format!("drugs-at-fda:{application}"));
        row["country"] = json!("US");
        row["authority"] = json!("FDA");
        row["kind"] = json!("approval");
        row["edition"] = member["source"]["edition"].clone();
        let mut source = member["source"].clone();
        for field in ["url", "locator"] {
            source[field] = json!(format!("{}{}", source[field].as_str().unwrap_or(""), application.get(3..).unwrap_or("")));
        }
        json!({"module": "regulatory", "drugId": drug_id, "availableOn": member["availableOn"], "tasks": [],
            "row": row, "sources": [source]})
    }).collect()
}

pub fn read_module(query: &Value, context: &LaneContext) -> Value {
    let mut rows = Vec::new();
    let mut sources = Vec::new();
    let mut tasks = Vec::new();
    let mut units = Map::new();
    let mut source_ids = HashSet::new();
    let mut task_ids = HashSet::new();
    let territory = query["territory"].as_str().unwrap_or("").trim().to_ascii_uppercase();
    let cutoff = query["cutoff"].as_str().filter(|value| iso_date(value));
    if let Some(cutoff) = cutoff {
        let drug_id = query["drugId"].as_str().unwrap_or("");
        let mut compact = approval_entries(drug_id, context);
        compact.extend(series_entries("medicaid", drug_id, context));
        compact.extend(series_entries("england", drug_id, context));
        let entries = ["modules.json", "captured-observations.json", "us-products.json", "thai.json"].into_iter()
            .filter_map(|name| context.members.get(name))
            .filter(|member| member["schema"] == "mw-g3b/1")
            .filter_map(|member| member["entries"].as_array())
            .flatten()
            .chain(&compact);
        for entry in entries {
            let row = &entry["row"];
            let Some(available) = entry["availableOn"].as_str() else { continue };
            if entry["module"] != query["module"]
                || !query["drugId"].is_string()
                || entry["drugId"] != query["drugId"]
                || available > cutoff
                || (territory != "ALL" && row["country"] != territory)
            {
                continue;
            }
            let Some(mut projected) = row.as_object().cloned() else { continue };
            if let (Some(measure), Some(unit)) = (row["measure"].as_str(), row["unit"].as_str()) {
                units.insert(measure.to_owned(), json!(unit));
            }
            projected.insert("availableOn".into(), entry["availableOn"].clone());
            projected.insert("sourceRefs".into(), entry["sources"].clone());
            rows.push(Value::Object(projected));
            for source in entry["sources"].as_array().into_iter().flatten() {
                let key = ["sourceId", "edition", "sha256", "locator"].map(|field| source[field].clone());
                if source_ids.insert(key) {
                    sources.push(source.clone());
                }
            }
            for task in entry["tasks"].as_array().into_iter().flatten() {
                if task_ids.insert(task["id"].clone()) {
                    tasks.push(task.clone());
                }
            }
        }
    }
    let mut view = json!({
        "version": VERSION, "module": query["module"],
        "status": if rows.is_empty() { "unavailable" } else { "partial" },
        "rows": rows, "units": units, "sources": sources, "openTasks": tasks, "edition": context.edition,
    });
    if query["module"] == "competitor" {
        view["counts"] = competitor_counts(&rows);
    }
    view
}

fn pick(value: &Value, keys: &[&str]) -> Value {
    Value::Object(keys.iter().filter_map(|&field| value.get(field).map(|v| (field.to_owned(), v.clone()))).collect())
}

fn project_list(value: &Value, fields: &[&str]) -> Vec<Value> {
    value.as_array().into_iter().flatten().map(|item| pick(item, fields)).collect()
}

fn reject(code: &str, field: &str, message: &str) -> Value {
    json!({"ok":false,"errors":[{"code":code,"field":field,"rowId":"","message":message}]})
}

pub fn run_local_action(action: &Value, context: &LaneContext, _storage: &mut LocalRecords) -> Value {
    if action["module"] != "regulatory" || action["action"] != "exportReferral" {
        return reject("unsupported-action", "action", "Lane B supports a regulatory export preview.");
    }
    let payload = &action["payload"];
    if !payload["drugId"].is_string() || !payload["territory"].is_string()
        || !payload["cutoff"].as_str().is_some_and(iso_date) {
        return reject("invalid-scope", "payload", "Provide the drug, territory and ISO cutoff for the preview.");
    }
    if !payload["release"].is_string()
        || (payload["release"] != context.edition["id"] && payload["release"] != context.edition["baseDigest"]) {
        return reject("invalid-scope", "release", "Select the verified edition or base digest.");
    }
    let query = json!({
        "drugId": payload["drugId"], "module": "regulatory", "territory": payload["territory"],
        "cutoff": payload["cutoff"], "release": payload["release"], "horizon": 24,
    });
    let view = read_module(&query, context);
    if view["status"] == "unavailable" {
        return reject("unavailable", "drugId", "No regulatory rows in this scope.");
    }
    let rows: Vec<_> = view["rows"].as_array().into_iter().flatten().map(|row| {
        let mut projected = pick(row, EXPORT_FIELDS);
        projected["sourceRefs"] = json!(project_list(&row["sourceRefs"], SOURCE_FIELDS));
        projected
    }).collect();
    json!({"ok":true,"data": {
        "version":view["version"], "edition":view["edition"], "cutoff":payload["cutoff"], "rows":rows,
        "sources":project_list(&view["sources"], SOURCE_FIELDS),
        "openTasks":project_list(&view["openTasks"], TASK_FIELDS),
        "disclaimer":"Decision support only. Qualified counsel determines freedom to operate.",
    }})
}

#[cfg(test)]
mod tests {
    use super::*;

    fn context() -> LaneContext {
        let modules = include_str!("../../../../../data-pack/g3/b/modules.json");
        LaneContext {
            edition: json!({"id":"mw-g3-b/3","asOf":"2026-12-20","baseDigest":"fixture-base"}),
            members: [
                ("modules.json".into(), serde_json::from_str(modules).unwrap()),
                ("captured-observations.json".into(), serde_json::from_str(
                    include_str!("../../../../../data-pack/g3/b/captured-observations.json")
                ).unwrap()),
            ].into(),
        }
    }

    fn query(module: &str, territory: &str, cutoff: &str) -> Value {
        json!({"module": module, "territory": territory, "cutoff": cutoff, "drugId":"FICTIONAL SAMPLE 1",
            "release": "fixture-base", "horizon":24})
    }

    #[test]
    fn market_keeps_gaps_zero_and_unallocated_tender() {
        let view = read_module(&query("market", "ALL", "2026-11-30"), &context());
        assert_eq!(view["status"], "partial");
        let rows = view["rows"].as_array().unwrap();
        let row = |id: &str| rows.iter().find(|row| row["id"] == id).unwrap();
        assert_eq!(row("egp:2568:FIC-001:FIC-C1:1")["duplicateCount"], 1);
        assert_eq!(row("egp:2568:FIC-001:FIC-C1:1")["itemPrice"], "10.00");
        let tender = row("egp:2568:FIC-002:FIC-C2:");
        assert_eq!(tender["tenderValue"], 9000);
        assert!(tender["value"].is_null());
        assert_eq!(row("cms:FFSU:prescriptions:2025-Q2")["coverage"], "suppressed");
        assert_eq!(row("cms:FFSU:prescriptions:2025-Q3")["coverage"], "missing-quarter");
        assert_eq!(row("cms:FFSU:prescriptions:2025-Q4")["value"], 0);
        assert_eq!(row("cms:FFSU:prescriptions:2026-Q1")["coverage"], "after-observation");
        let outage = row("fixture:cms:unavailable");
        assert_eq!(outage["coverage"], "source-unavailable");
        assert_eq!(outage["value"], Value::Null);
        assert_eq!(outage["sourceRefs"][0]["coverageState"], "SOURCE-UNAVAILABLE");
        assert_eq!(row("cms:FFSU:prescriptions:2025-Q2")["sourceRefs"][0]["coverageState"], "NOT_RUN");
        let earlier = read_module(&query("market", "ALL", "2026-06-29"), &context());
        assert!(!earlier["rows"].as_array().unwrap().iter().any(|row| row["id"] == "fixture:cms:unavailable"));
    }

    #[test]
    fn competitor_counts_per_role_and_keeps_launch_blank() {
        let view = read_module(&query("competitor", "SG", "2026-11-30"), &context());
        let rows = view["rows"].as_array().unwrap();
        assert_eq!(rows.iter().filter(|row| row["kind"] == "presentation").count(), 2);
        assert_eq!(rows.iter().filter(|row| row["role"] == "holder").count(), 1);
        assert_eq!(rows.iter().filter(|row| row["role"] == "manufacturer").count(), 2);
        assert_eq!(rows.iter().filter(|row| row["kind"] == "pipeline-lead").count(), 1);
        assert!(rows.iter().filter(|row| row["kind"] == "presentation").all(|row| row["launchDate"].is_null()));
        assert_eq!(view["openTasks"].as_array().unwrap().len(), 1);
        assert_eq!(view["counts"], json!({"presentations":2,"holder":1,"manufacturer":2,
            "sponsor":1,"applicant":1,"recorded-assignee":1}));
        let excluded = read_module(&query("competitor", "US", "2026-11-30"), &context());
        assert_eq!(excluded["counts"], json!({"presentations":0,"holder":0,"manufacturer":0,
            "sponsor":0,"applicant":0,"recorded-assignee":0}));
    }

    #[test]
    fn genuine_source_states_preserve_their_distinct_provenance() {
        let ctx = context();
        let mut scope = query("regulatory", "SG", "2026-12-20");
        scope["drugId"] = json!("U:N0F8P22L1P");
        let action = json!({"module":"regulatory","action":"exportReferral","payload":scope});
        let exported = run_local_action(&action, &ctx, &mut LocalRecords::new());
        let sources = exported["data"]["sources"].as_array().unwrap();
        assert_eq!(sources.len(), 2);
        assert_eq!(sources[0]["sourceId"], "hsa");
        assert_eq!(sources[0]["coverageState"], "CAPTURED-SCOPED");
        assert_eq!(sources[0]["issuer"], "Singapore Health Sciences Authority");
        assert_eq!(sources[0]["license"], "Singapore Open Data Licence 1.0");
        assert!(sources[0]["termsUrl"].is_string() && sources[0]["capturedAt"].is_string());
        assert_eq!(sources[1]["coverageState"], "CAPTURED-SCOPED");
        assert_eq!(sources[1]["issuer"], "Market Window");
        assert!(sources[1].get("capturedAt").is_none());
    }

    #[test]
    fn regulatory_preview_scopes_rows_and_drops_caller_data() {
        let ctx = context();
        let mut payload = query("regulatory", "ALL", "2026-11-30");
        payload["privateNotes"] = json!("G3B_PRIVATE_SENTINEL");
        let action = json!({"module":"regulatory","action":"exportReferral","payload":payload});
        let result = run_local_action(&action, &ctx, &mut LocalRecords::new());
        assert_eq!(result["ok"], true);
        let rows = result["data"]["rows"].as_array().unwrap();
        assert_eq!(rows.len(), 4);
        assert_eq!(rows[0]["status"], "draft");
        assert!(rows[2]["registrationStatus"].is_null());
        assert!(rows[2]["beWaiverStatus"].is_null());
        assert!(rows[3]["nationalAdoptionStatus"].is_null());
        assert!(!result.to_string().contains("G3B_PRIVATE_SENTINEL"));
        let th = read_module(&query("regulatory", "TH", "2026-11-30"), &ctx);
        assert_eq!(th["rows"].as_array().unwrap().len(), 1);
        assert_eq!(th["sources"].as_array().unwrap().len(), 1);
        let past = read_module(&query("regulatory", "ALL", "2014-01-01"), &ctx);
        assert_eq!(past["status"], "unavailable");
        assert_eq!(past["sources"], json!([]));
    }
}
