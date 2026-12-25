//! Lane C scientific and patent projections and deterministic local FTO review.
use super::{LaneContext, LocalRecords, VERSION};
use serde_json::{Value, json};
use std::collections::{BTreeMap, HashSet};

const DISCLAIMER: &str = "Decision support only. Qualified counsel determines freedom to operate.";
const ROLES: [&str; 3] = ["Patent analyst", "Regulatory affairs", "Counsel"];

fn text<'a>(value: &'a Value, field: &str) -> &'a str {
    value[field].as_str().unwrap_or_default()
}

fn list<'a>(value: &'a Value, field: &str) -> &'a [Value] {
    value[field].as_array().map_or(&[], Vec::as_slice)
}

fn snapshot<'a>(members: &'a BTreeMap<String, Value>, file: &str, cutoff: &str) -> Option<&'a Value> {
    list(members.get(file).unwrap_or(&Value::Null), "snapshots")
        .iter()
        .rev()
        .find(|edition| text(edition, "availableFrom") <= cutoff)
}

fn source_projection(rows: &[Value], sources: &[Value]) -> Vec<Value> {
    let reachable: HashSet<_> = rows
        .iter()
        .flat_map(|row| list(row, "sourceIds"))
        .filter_map(Value::as_str)
        .collect();
    let mut projected: Vec<Value> = Vec::new();
    for source in sources {
        let id = text(source, "sourceId");
        if reachable.contains(id) {
            if let Some(prior) = projected.iter_mut().find(|row| text(row, "sourceId") == id) {
                *prior = source.clone();
            } else {
                projected.push(source.clone());
            }
        }
    }
    projected
}

fn scope(row: &Value) -> Vec<Value> {
    ["drugId", "territory", "intendedAct", "route", "form", "feature"]
        .iter()
        .map(|key| row[key].clone())
        .collect()
}

fn record_key(row: &Value, edition: &Value) -> String {
    let mut key = vec![edition["baseDigest"].clone(), row["id"].clone()];
    key.extend(scope(row));
    format!("g3c/fto/{}", json!(key))
}

fn revision(row: &Value, evidence: &Value) -> String {
    let mut key = scope(row);
    key.extend(
        ["originalClaimNumber", "originalClaimSpan", "parentClaimNumber", "parentAvailable",
         "evidenceRoute", "datedStatus", "statusDate"]
            .iter()
            .map(|field| row[field].clone()),
    );
    let dependency: Vec<_> = source_projection(std::slice::from_ref(row), list(evidence, "sources"))
        .iter()
        .map(|source| json!([source["sourceId"], source["edition"], source["sha256"], source["locator"]]))
        .collect();
    key.push(json!(dependency));
    json!(key).to_string()
}

const REVIEW_FIELDS: [&str; 9] = [
    "verifiedBy", "verifiedAt", "verifiedByName", "verifiedOn",
    "lockedBy", "lockedAt", "lockedByName", "lockedOn", "signoff",
];

fn open_flag(entry: &Value) -> Option<usize> {
    list(entry, "flags").iter().position(|flag| flag["resolved"].is_null())
}

fn withdraw(review: &mut Value) -> Value {
    if review["verifiedAt"].is_string() {
        review["withdrawn"] = json!(true);
    }
    let mut fields = serde_json::Map::new();
    if let Some(record) = review.as_object_mut() {
        for field in REVIEW_FIELDS {
            if let Some(value) = record.remove(field) {
                fields.insert(field.to_owned(), value);
            }
        }
    }
    Value::Object(fields)
}

fn valid_time(at: &str) -> bool {
    let parts = at.as_bytes();
    if !matches!(parts.len(), 20 | 24) {
        return false;
    }
    for (index, byte) in parts.iter().copied().enumerate() {
        let expected = match index {
            4 | 7 => b'-',
            10 => b'T',
            13 | 16 => b':',
            19 if parts.len() == 24 => b'.',
            x if x == parts.len() - 1 => b'Z',
            _ if byte.is_ascii_digit() => continue,
            _ => return false,
        };
        if byte != expected {
            return false;
        }
    }
    let number = |start, end| at.get(start..end).and_then(|s| s.parse::<u32>().ok()).unwrap_or(0);
    let (year, month, day) = (number(0, 4), number(5, 7), number(8, 10));
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days = match month {
        2 if leap => 29,
        2 => 28,
        4 | 6 | 9 | 11 => 30,
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        _ => 0,
    };
    (1..=days).contains(&day) && number(11, 13) < 24
        && number(14, 16) < 60 && number(17, 19) < 60
}

fn trimmed(value: &str, min: usize, max: usize) -> Option<&str> {
    // Use the same whitespace set as ECMAScript String.trim().
    let clean = value.trim_matches(|c| matches!(c,
        '\u{0009}'..='\u{000d}' | ' ' | '\u{00a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}'
        | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}'));
    (min..=max).contains(&clean.chars().count()).then_some(clean)
}

fn review_row(row: &Value, evidence: &Value, history: &[Value]) -> Value {
    let token = revision(row, evidence);
    let current = history.iter().find(|entry| entry["revision"] == token);
    let active_flag = history.iter().find_map(|entry| open_flag(entry).map(|index| &entry["flags"][index]));
    let prior_review = history.iter().any(|entry| entry["verifiedAt"].is_string() || entry["withdrawn"] == true);
    let (status, action) = if active_flag.is_some() {
        ("flagged", "resolve-flag")
    } else if row["kind"] == "thaiReview" {
        ("unresolved", "lookup")
    } else if row["route"] != row["evidenceRoute"] {
        ("rejected", "seek-matching-evidence")
    } else if row["parentClaimNumber"].is_string() && row["parentAvailable"] != true {
        ("parent-missing", "lookup-parent")
    } else if row["kind"] == "claimReview" && text(row, "originalClaimSpan").is_empty() {
        ("claim-missing", "lookup-claim")
    } else if current.is_some_and(|entry| entry["lockedAt"].is_string()) {
        ("locked", "none")
    } else if current.is_some_and(|entry| entry["verifiedAt"].is_string()) {
        ("verified", "lock")
    } else if prior_review {
        ("reopened", "verify")
    } else {
        ("unreviewed", "verify")
    };
    let mut projected = row.clone();
    projected["owner"] = current.and_then(|entry| entry.get("owner")).filter(|owner| !owner.is_null())
        .unwrap_or(&row["owner"]).clone();
    projected["revision"] = json!(token);
    projected["reviewStatus"] = json!(status);
    projected["reviewAction"] = json!(action);
    projected["evidenceEdition"] = evidence["edition"].clone();
    projected["disclaimer"] = json!(DISCLAIMER);
    for field in REVIEW_FIELDS {
        projected[field] = if status == "locked" || (status == "verified" && field != "signoff") {
            current.map_or(Value::Null, |entry| entry[field].clone())
        } else {
            Value::Null
        };
    }
    for (field, source) in [("flagReason", "reason"), ("flaggedBy", "by"),
        ("flaggedByName", "byName"), ("flaggedOn", "on")] {
        projected[field] = active_flag.map_or(Value::Null, |flag| flag[source].clone());
    }
    projected
}

fn task(row: &Value) -> Option<Value> {
    let row_id = text(row, "id");
    let status = text(row, "reviewStatus");
    let owner = row["owner"].as_str().unwrap_or("Patent analyst");
    let label = match status {
        "parent-missing" => "Locate the original parent claim",
        "claim-missing" => "Locate the original claim text",
        "rejected" => "Find evidence for the tablet presentation",
        "unresolved" => "Verify Thai patent status with the national authority",
        "reopened" => "Reverify the revised evidence",
        "unreviewed" => "Review the claim evidence for this scope",
        "verified" => "Lock the verified row for this scope",
        "flagged" => "Resolve the flagged issue",
        _ if row["kind"] == "thaiLookup" => {
            return Some(json!({"id": format!("lookup/{row_id}"), "rowId": row_id,
                "owner": owner, "label": "Verify the Thai patent record"}));
        }
        _ => return None,
    };
    Some(json!({"id": format!("review/{row_id}"), "rowId": row_id,
        "owner": owner, "label": label, "labelKey": format!("fto.{status}")}))
}

fn matches(row: &Value, query: &Value, cutoff: &str) -> bool {
    let territory = text(query, "territory");
    let kind = text(row, "kind");
    text(row, "availableFrom") <= cutoff
        && (query["drugId"].is_null() || query["drugId"] == row["drugId"])
        && (row["territory"] == territory || row["territory"] == "GLOBAL"
            || (query["module"] == "scientific" && territory == "TH" && row["scientificReference"] == true)
            || (query["module"] == "fto" && territory == "TH" && row["territory"] == "US")
            || (query["module"] == "patent" && ["TH", "US"].contains(&territory)
                && ["usGrant", "thaiLookup", "listedConstraintRevision", "orangeBookPatentListing",
                    "orangeBookExclusivity"].contains(&kind)))
}

fn pack_drug<'a>(
    members: &'a BTreeMap<String, Value>,
    file: &str,
    schema: &str,
    drug_id: &str,
) -> Option<(&'a Value, &'a Value)> {
    let pack = members.get(file).filter(|pack| pack["schema"] == schema)?;
    Some((pack, pack["drugs"].get(drug_id)?))
}

fn pack_source(pack: &Value, source_id: &str, locator: String, url: String) -> Value {
    let mut source = pack["source"].clone();
    source["sourceId"] = json!(source_id);
    source["locator"] = json!(locator);
    source["url"] = json!(url);
    source
}

/// Expand the registered studies of one drug: the latest few of each group beside the full count.
fn study_evidence(members: &BTreeMap<String, Value>, drug_id: &str) -> Option<Value> {
    let (pack, drug) = pack_drug(members, "trials-pack.json", "mw-g3c-trials/1", drug_id)?;
    let mut rows = Vec::new();
    let mut sources = Vec::new();
    for group in ["be", "phase3"] {
        for study in list(&drug[group], "studies") {
            let id = text(study, "id");
            rows.push(json!({"id": id, "kind": "trial", "drugId": drug_id, "territory": "GLOBAL",
                "availableFrom": pack["availableFrom"], "trialId": id, "group": group,
                "groupTotal": drug[group]["total"], "processed": pack["processed"], "registry": study,
                "hasResults": study["results"], "synthetic": false, "sourceIds": [id]}));
            sources.push(pack_source(pack, id, format!("nctId={id}"),
                format!("https://clinicaltrials.gov/study/{id}")));
        }
    }
    Some(json!({"edition": pack["source"]["edition"], "availableFrom": pack["availableFrom"],
        "rows": rows, "sources": sources}))
}

/// Expand the parent molecule of one drug and its mechanisms of action.
fn molecule_evidence(members: &BTreeMap<String, Value>, drug_id: &str) -> Option<Value> {
    let (pack, drug) = pack_drug(members, "mechanisms.json", "mw-g3c-mechanisms/1", drug_id)?;
    let molecule = text(drug, "molecule");
    let source_id = format!("chembl37/{molecule}");
    let mut rows = vec![json!({"id": source_id, "kind": "molecule", "drugId": drug_id,
        "territory": "GLOBAL", "availableFrom": pack["availableFrom"], "moleculeId": molecule,
        "synthetic": false, "sourceIds": [source_id], "identity": drug["name"],
        "parentMoleculeId": null})];
    rows.extend(list(drug, "mechanisms").iter().map(|item| {
        json!({"id": format!("chembl37/mechanism/{}", item["id"]), "kind": "mechanism",
            "drugId": drug_id, "territory": "GLOBAL", "availableFrom": pack["availableFrom"],
            "moleculeId": molecule, "synthetic": false, "sourceIds": [source_id],
            "mechanism": item["text"], "actionType": item["action"], "targetId": item["target"]})
    }));
    let source = pack_source(pack, &source_id, format!("molecule_chembl_id={molecule}"),
        format!("https://www.ebi.ac.uk/chembl/explore/compound/{molecule}"));
    Some(json!({"edition": pack["source"]["edition"], "availableFrom": pack["availableFrom"],
        "rows": rows, "sources": [source]}))
}

fn read(
    query: &Value,
    edition: &Value,
    members: &BTreeMap<String, Value>,
    history: impl Fn(&str) -> Option<Value>,
) -> Value {
    let cutoff = text(query, "cutoff").min(text(edition, "asOf"));
    let module = text(query, "module");
    let mut rows = Vec::new();
    let mut sources = Vec::new();
    let mut include = |evidence: &Value, accepts: fn(&Value) -> bool| {
        if text(evidence, "availableFrom") > cutoff {
            return;
        }
        for row in list(evidence, "rows").iter().filter(|row| accepts(row) && matches(row, query, cutoff)) {
            let projected = if module == "fto" {
                let saved = history(&record_key(row, edition)).unwrap_or_default();
                let saved = saved.as_array().map_or(&[][..], Vec::as_slice);
                review_row(row, evidence, saved)
            } else {
                let mut projected = row.clone();
                projected["evidenceEdition"] = evidence["edition"].clone();
                projected
            };
            rows.push(projected);
        }
        sources.extend_from_slice(list(evidence, "sources"));
    };
    match module {
        "scientific" => {
            if !real_pack(members, edition) {
                include(members.get("scientific-fixture.json").unwrap_or(&Value::Null), |_| true);
            }
            for name in ["chembl.json", "trials.json"] {
                include(members.get(name).unwrap_or(&Value::Null), |_| true);
            }
            let drug_id = text(query, "drugId");
            for evidence in [molecule_evidence(members, drug_id), study_evidence(members, drug_id)] {
                include(evidence.as_ref().unwrap_or(&Value::Null), |_| true);
            }
            include(members.get("orange-book.json").unwrap_or(&Value::Null), |row| {
                row["scientificReference"] == true
            });
        }
        "patent" => {
            for name in ["patent.json", "orange-book.json", "patent-bq.json", "us-listings.json"] {
                include(members.get(name).unwrap_or(&Value::Null), |_| true);
            }
            let editions = snapshot(members, "patent-editions.json", cutoff);
            if let Some(evidence) = editions.filter(|_| !real_pack(members, edition)) {
                include(evidence, |_| true);
            }
        }
        "fto" => {
            if let Some(evidence) = fto_evidence(members, edition, cutoff) {
                include(evidence, |_| true);
            }
        }
        _ => (),
    }
    let mut tasks: Vec<_> = rows.iter().filter_map(task).collect();
    for row in rows.iter().filter(|row| row["kind"] == "thaiLookup") {
        tasks.push(json!({"id": format!("registration/{}", text(row, "id")),
            "rowId": row["id"], "owner": "Regulatory affairs",
            "label": "Verify Thai registration with Thai FDA"}));
    }
    let units = if module == "scientific" {
        if !rows.is_empty() {
            tasks.push(json!({"id": "technical-feasibility", "owner": "R&D",
                "label": "Assess technical feasibility using local plant inputs"}));
        }
        json!({"assayValue": "per row assayUnit", "strength": "per presentation"})
    } else {
        json!({})
    };
    let status = if rows.is_empty() { "unavailable" } else if module == "fto" {
        "available"
    } else {
        "partial"
    };
    let mut view = json!({"version": VERSION, "module": module, "status": status, "rows": rows,
         "sources": source_projection(&rows, &sources), "units": units, "openTasks": tasks, "edition": edition});
    if module == "fto" {
        view["disclaimer"] = json!(DISCLAIMER);
    } else if module == "scientific" {
        if let Some(fixture) = members.get("scientific-fixture.json") {
            let coverage = &fixture["memberCoverage"]["trials.json"];
            if coverage["asOf"].as_str().is_some_and(|date| date <= cutoff) {
                view["memberCoverage"] = json!({"trials.json": coverage});
            }
        }
    }
    view
}

/// The packs named in `fto.json` hold real drugs, so they never show the fictional rows.
fn real_pack(members: &BTreeMap<String, Value>, edition: &Value) -> bool {
    members.get("fto.json").is_some_and(|listed| list(listed, "baseDigests").contains(&edition["baseDigest"]))
}

fn fto_evidence<'a>(members: &'a BTreeMap<String, Value>, edition: &Value, cutoff: &str) -> Option<&'a Value> {
    if real_pack(members, edition) {
        members.get("fto.json")
    } else {
        snapshot(members, "fto-fixture.json", cutoff)
    }
}

fn failure(code: &str, field: &str, row_id: &str, message: &str) -> Value {
    json!({"ok": false, "errors": [
        {"code": code, "field": field, "rowId": row_id, "message": message, "disclaimer": DISCLAIMER}
    ]})
}

fn success(data: Value) -> Value {
    json!({"ok": true, "data": data})
}

enum ReviewWrite {
    Set(String, Value),
    Remove(String),
}

fn act(
    action: &Value,
    edition: &Value,
    members: &BTreeMap<String, Value>,
    history: impl Fn(&str) -> Option<Value>,
) -> (Value, Option<ReviewWrite>) {
    let payload = &action["payload"];
    let row_id = text(payload, "rowId");
    let error = |code, field, message| (failure(code, field, row_id, message), None);
    if action["module"] != "fto" {
        return error("unsupported_action", "module", "This action requires the FTO workspace.");
    }
    let evidence = fto_evidence(members, edition, text(edition, "asOf")).unwrap_or(&Value::Null);
    let Some(seed) = list(evidence, "rows").iter().find(|item| item["id"] == row_id) else {
        return error("row_unavailable", "rowId", "Select an available FTO row.");
    };
    let key = record_key(seed, edition);
    let saved = history(&key).unwrap_or_default();
    let mut log = saved.as_array().cloned().unwrap_or_default();
    let row = review_row(seed, evidence, &log);
    if payload["revision"] != row["revision"] {
        return error("stale_revision", "revision", "Refresh the row before applying this action.");
    }

    let name = text(action, "action");
    if name == "exportReferral" {
        let Some(next) = task(&row) else {
            return error("no_open_task", "rowId", "This row has no outstanding referral.");
        };
        let sources = source_projection(std::slice::from_ref(&row), list(evidence, "sources"));
        return (success(json!({
            "disclaimer": DISCLAIMER, "edition": edition, "evidenceEdition": evidence["edition"],
            "rowId": row_id, "drugId": row["drugId"], "territory": row["territory"],
            "intendedAct": row["intendedAct"], "route": row["route"], "form": row["form"],
            "feature": row["feature"], "status": row["reviewStatus"], "synthetic": row["synthetic"],
            "statusDate": row["statusDate"], "task": next, "sources": sources,
        })), None);
    }
    if name == "remove" {
        return (success(review_row(seed, evidence, &[])), Some(ReviewWrite::Remove(key)));
    }
    let role = text(payload, "role");
    if !ROLES.contains(&role) {
        return error("invalid_role", "role", "Choose Patent analyst, Regulatory affairs or Counsel.");
    }
    if !["assign", "verify", "lock", "flag", "unflag", "signoff"].contains(&name) {
        return error("unsupported_action", "action", "Choose an FTO review action.");
    }
    let at = text(payload, "at");
    let reviewer = trimmed(text(payload, "reviewer"), 1, 80);
    if name != "assign" && !valid_time(at) {
        return error("invalid_time", "at", "Enter a valid UTC timestamp.");
    }
    if name != "assign" && reviewer.is_none() {
        return error("invalid_reviewer", "reviewer", "Enter a name of 1 to 80 characters.");
    }
    let actor = json!({"by": role, "byName": reviewer, "on": at});
    let status = text(&row, "reviewStatus");
    if status == "locked" && !["flag", "signoff"].contains(&name) {
        return error("row_locked", "rowId", "The scoped revision is locked.");
    }
    let previous = log.iter().position(|entry| entry["revision"] == row["revision"]);
    let index = previous.unwrap_or(log.len());
    if previous.is_none() {
        log.push(json!({"revision": row["revision"], "owner": seed["owner"]}));
    }
    let change = &mut log[index];
    match name {
        "assign" => change["owner"] = json!(role),
        "verify" if ["unreviewed", "reopened"].contains(&status) => {
            change["verifiedBy"] = json!(role);
            change["verifiedAt"] = edition["asOf"].clone();
            change["verifiedByName"] = actor["byName"].clone();
            change["verifiedOn"] = actor["on"].clone();
        }
        "verify" => return error("verification_blocked", "rowId", "Resolve the scope or dependency before verification."),
        "lock" if status == "verified" => {
            change["lockedBy"] = json!(role);
            change["lockedAt"] = edition["asOf"].clone();
            change["lockedByName"] = actor["byName"].clone();
            change["lockedOn"] = actor["on"].clone();
        }
        "lock" => return error("verification_required", "rowId", "Verify this revision before locking it."),
        "flag" => {
            if status == "flagged" {
                return error("already_flagged", "rowId", "Resolve the existing flag first.");
            }
            let Some(reason) = trimmed(text(payload, "reason"), 3, 500) else {
                return error("invalid_reason", "reason", "Enter a reason of 3 to 500 characters.");
            };
            let mut flag = actor;
            flag["reason"] = json!(reason);
            flag["withdrawnReview"] = withdraw(change);
            let mut flags = list(change, "flags").to_vec();
            flags.push(flag);
            change["flags"] = json!(flags);
        }
        "unflag" => {
            let Some((record, flag)) = log.iter().enumerate()
                .find_map(|(record, entry)| open_flag(entry).map(|flag| (record, flag))) else {
                return error("flag_required", "rowId", "This row has no open flag.");
            };
            let withdrawn = withdraw(&mut log[index]);
            log[record]["flags"][flag]["resolved"] = actor;
            log[record]["flags"][flag]["withdrawnOnResolution"] = withdrawn;
        }
        "signoff" => {
            if status != "locked" {
                return error("lock_required", "rowId", "Lock this revision before signing off.");
            }
            // Another window may have signed off since this one read the row. The caller names the record it saw.
            if change.pointer("/signoff/on").unwrap_or(&Value::Null) != &payload["replaces"] {
                return error("signoff_changed", "revision", "Refresh the row before replacing this sign-off.");
            }
            let mut signoff = actor;
            for field in ["question", "recipient", "gaps"] {
                let Some(value) = trimmed(text(payload, field), 1, 500) else {
                    return error("invalid_signoff", field, "Enter 1 to 500 characters.");
                };
                signoff[field] = json!(value);
            }
            change["signoff"] = signoff;
        }
        _ => unreachable!("review action validated above"),
    }
    (success(review_row(seed, evidence, &log)), Some(ReviewWrite::Set(key, json!(log))))
}

pub fn read_module(query: &Value, context: &LaneContext) -> Value {
    read(query, &context.edition, &context.members, |_| None)
}

pub fn read_module_with_records(query: &Value, context: &LaneContext, records: &LocalRecords) -> Value {
    read(query, &context.edition, &context.members, |key| records.get(key).cloned())
}

pub fn run_local_action(action: &Value, context: &LaneContext, records: &mut LocalRecords) -> Value {
    let (result, write) = act(action, &context.edition, &context.members, |key| records.get(key).cloned());
    match write {
        Some(ReviewWrite::Set(key, history)) => { records.insert(key, history); }
        Some(ReviewWrite::Remove(key)) => { records.remove(&key); }
        None => (),
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    fn context(as_of: &str) -> LaneContext {
        let mut members = BTreeMap::new();
        for (file, json) in [
            ("patent.json", include_str!("../../../../../data-pack/g3/c/patent.json")),
            ("patent-editions.json", include_str!("../../../../../data-pack/g3/c/patent-editions.json")),
            ("fto-fixture.json", include_str!("../../../../../data-pack/g3/c/fto-fixture.json")),
            ("scientific-fixture.json", include_str!("../../../../../data-pack/g3/c/scientific-fixture.json")),
        ] {
            members.insert(file.into(), serde_json::from_str(json).unwrap());
        }
        LaneContext { edition: json!({"id":"mw-g3-c/1","baseDigest":"base","asOf":as_of}), members }
    }

    fn query(module: &str, cutoff: &str, territory: &str) -> Value {
        json!({"module":module,"cutoff":cutoff,"territory":territory,"release":"track-a-20261127","horizon":24})
    }

    fn find<'a>(view: &'a Value, id: &str) -> &'a Value {
        list(view, "rows").iter().find(|item| item["id"] == id).unwrap()
    }

    fn action(name: &str, row: &Value, role: &str) -> Value {
        json!({"module":"fto","action":name,"payload":{"rowId":row["id"],"revision":row["revision"],
            "role":role,"reviewer":"Reviewer","at":"2026-12-25T08:12:30Z","privateNote":"PRIVATE_TEST_SENTINEL"}})
    }

    #[test]
    fn patent_replay_keeps_seventeen_leads_six_unresolved_cases_and_old_date() {
        let context = context("2026-11-30");
        let latest = read_module(&query("patent", "2026-11-30", "US"), &context);
        let leads: Vec<_> = list(&latest, "rows").iter().filter(|row| row["kind"] == "usGrant").collect();
        let gaps: Vec<_> = list(&latest, "rows").iter().filter(|row| row["kind"] == "thaiLookup").collect();
        assert_eq!(leads.len(), 17);
        assert_eq!(gaps.len(), 6);
        for lead in leads {
            let gap = find(&latest, text(&lead["family"], "thaiLookupId"));
            assert_eq!(gap["patentStatus"], "unresolved");
            assert_eq!(gap["registrationStatus"], "unresolved");
            assert!(gap["publicationNumber"].is_null());
        }
        assert_eq!(find(&latest, "fictional-timeline")["listedDate"], "2030-03-15");
        let earlier = read_module(&query("patent", "2026-11-29", "US"), &context);
        assert_eq!(find(&earlier, "fictional-timeline")["listedDate"], "2030-01-15");
        let historic = read_module(&query("patent", "2026-11-27", "US"), &context);
        assert!(list(&historic, "rows").is_empty() && list(&historic, "sources").is_empty());
    }

    #[test]
    fn scientific_keeps_identity_route_strength_and_reports_no_results() {
        let view = read_module(&query("scientific", "2026-12-20", "TH"), &context("2026-12-20"));
        assert_eq!(find(&view, "demo-assay-base")["moleculeId"], "fictional-base");
        assert_eq!(find(&view, "demo-assay-salt")["parentMoleculeId"], "fictional-base");
        assert_eq!(find(&view, "demo-assay-salt")["assayUnit"], "nM");
        assert_eq!(find(&view, "demo-tablet")["route"], "oral");
        assert_eq!(find(&view, "demo-eye-drops")["route"], "ophthalmic");
        let trial = find(&view, "demo-trial");
        assert_eq!(trial["strength"], "400 mg (base equivalent)");
        assert_eq!(trial["hasResults"], false);
        assert!(trial["efficacyEstimate"].is_null());
        assert_eq!(view["openTasks"][0]["owner"], "R&D");
        assert_eq!(view["memberCoverage"]["trials.json"]["coverageState"], "CAPTURED-SCOPED");
    }

    #[test]
    fn fto_rejects_wrong_route_retains_both_sources_and_exports_the_assigned_task() {
        let context = context("2026-11-30");
        let view = read_module(&query("fto", "2026-11-30", "TH"), &context);
        let mut records = LocalRecords::new();
        let mismatch = find(&view, "ophthalmic-scope");
        assert_eq!(view["disclaimer"], DISCLAIMER);
        assert_eq!(mismatch["reviewStatus"], "rejected");
        assert_eq!(source_projection(std::slice::from_ref(mismatch), list(&view, "sources")).len(), 2);
        let verify = run_local_action(&action("verify", mismatch, "Counsel"), &context, &mut records);
        assert_eq!(verify["errors"][0]["code"], "verification_blocked");
        assert_eq!(find(&view, "fictional-parent-gap")["reviewAction"], "lookup-parent");
        let thai = find(&view, "unresolved-thai");
        let assign = run_local_action(&action("assign", thai, "Counsel"), &context, &mut records);
        assert_eq!(assign["ok"], true);
        let export = run_local_action(&action("exportReferral", thai, ""), &context, &mut records);
        assert_eq!(export["data"]["task"]["owner"], "Counsel");
        assert_eq!(export["data"]["task"]["id"], "review/unresolved-thai");
        assert_eq!(export["data"]["task"]["labelKey"], "fto.unresolved");
        assert_eq!(export["data"]["sources"][0]["coverageState"], "SOURCE-UNAVAILABLE");
        assert_eq!(export["data"]["status"], "unresolved");
        assert!(!export.to_string().contains("PRIVATE_TEST_SENTINEL"));
        assert!(export["data"].get("originalClaimSpan").is_none());
    }

    #[test]
    fn fto_reopens_one_dependency_and_preserves_old_scoped_lock() {
        let original = context("2026-11-29");
        let latest = context("2026-11-30");
        let original_query = query("fto", "2026-11-29", "TH");
        let original_view = read_module(&original_query, &original);
        let mut records = LocalRecords::new();
        for id in ["fictional-feature-a", "fictional-feature-b"] {
            let row = find(&original_view, id);
            let lock = action("lock", row, "Counsel");
            assert_eq!(run_local_action(&lock, &original, &mut records)["errors"][0]["code"], "verification_required");
            assert_eq!(run_local_action(&action("verify", row, "Counsel"), &original, &mut records)["ok"], true);
            assert_eq!(run_local_action(&lock, &original, &mut records)["data"]["reviewStatus"], "locked");
        }
        let later = read_module_with_records(&query("fto", "2026-11-30", "TH"), &latest, &records);
        assert_eq!(find(&later, "fictional-feature-a")["reviewStatus"], "reopened");
        assert_eq!(find(&later, "fictional-feature-b")["reviewStatus"], "locked");
        let historic = read_module_with_records(&original_query, &latest, &records);
        assert_eq!(find(&historic, "fictional-feature-a")["reviewStatus"], "locked");
        let old = action("verify", find(&original_view, "fictional-feature-a"), "Counsel");
        assert_eq!(run_local_action(&old, &latest, &mut records)["errors"][0]["code"], "stale_revision");
    }

    #[test]
    fn review_action_parity() {
        // parity.mjs supplies the same pinned context and checks every action and projected view.
        let Some(path) = std::env::var_os("MW_G3C_PARITY_CASES") else { return; };
        let input: Value = serde_json::from_slice(&std::fs::read(path).unwrap()).unwrap();
        let context = LaneContext {
            edition: input["edition"].clone(),
            members: serde_json::from_value(input["members"].clone()).unwrap(),
        };
        let mut records = LocalRecords::new();
        for step in list(&input, "steps") {
            if !step["seed"].is_null() {
                records = serde_json::from_value(step["seed"].clone()).unwrap();
            }
            let result = run_local_action(&step["action"], &context, &mut records);
            assert_eq!(result, step["result"], "action {}", step["action"]["action"]);
            let view = read_module_with_records(&input["query"], &context, &records);
            assert_eq!(view, step["view"], "view after {}", step["action"]["action"]);
            assert_eq!(json!(records), step["records"], "history after {}", step["action"]["action"]);
        }
    }

    #[test]
    #[ignore = "requires the named Track A pack and the registered C manifest"]
    fn registered_native_command_uses_the_projected_review_scope() {
        use crate::{Session, g3, pins_from_json};

        let external_pins = std::env::var_os("MW_G3C_TEST_PINS").map(|path| {
            std::fs::read_to_string(path).expect("read the isolated test pins")
        });
        let pins = external_pins.as_deref().unwrap_or(include_str!("../../../../pins.json"));
        let stage = std::env::var_os("MW_G3C_TEST_DIR").map(std::path::PathBuf::from);
        let dir = std::env::var("MW_FULL_PACK_DIR").expect("set the path to the named Track A pack");
        let session = Session::open(&dir, &pins_from_json(pins).unwrap()).unwrap();
        let mut records = LocalRecords::new();

        let mut fto = query("fto", "2026-11-27", "TH");
        fto["drugId"] = json!("U:53AXN4NNHX");
        let view = g3::read_lane(&session, &fto, pins, stage.as_deref(), &records).unwrap();
        assert_eq!(list(&view, "rows").len(), 30);
        assert!(list(&view, "rows").iter().all(|row| row["synthetic"] == false));
        let missing = find(&view, "U:53AXN4NNHX/US12778894");
        assert_eq!(missing["reviewStatus"], "claim-missing");
        let input = action("verify", missing, "Counsel");
        let refused = g3::run_local_action(&session, &fto, &input, pins, stage.as_deref(), &mut records).unwrap();
        assert_eq!(refused["errors"][0]["code"], "verification_blocked");
        let row = list(&view, "rows").iter().find(|row| row["reviewStatus"] == "unreviewed").unwrap();
        for name in ["verify", "lock"] {
            let input = action(name, row, "Counsel");
            let result = g3::run_local_action(&session, &fto, &input, pins, stage.as_deref(), &mut records).unwrap();
            assert_eq!(result["ok"], true);
        }
        let current = g3::read_lane(&session, &fto, pins, stage.as_deref(), &records).unwrap();
        assert_eq!(find(&current, text(row, "id"))["reviewStatus"], "locked");
        let mut scientific = query("scientific", "2026-11-27", "TH");
        scientific["drugId"] = json!("U:U188XYD42P");
        let view = g3::read_lane(&session, &scientific, pins, stage.as_deref(), &records).unwrap();
        assert_eq!(view["edition"]["id"], "mw-g3-c/8");
        assert_eq!(list(&view, "rows").iter().filter(|row| row["kind"] == "assay"
            && row["synthetic"] == false).count(), 190);
        assert_eq!(list(&view, "rows").iter().filter(|row| row["scientificReference"] == true).count(), 2);

        let mut prepared = query("scientific", "2026-11-27", "TH");
        prepared["drugId"] = json!("U:53AXN4NNHX");
        let view = g3::read_lane(&session, &prepared, pins, stage.as_deref(), &records).unwrap();
        let kinds = |kind: &str| list(&view, "rows").iter().filter(|row| row["kind"] == kind).count();
        assert_eq!((kinds("molecule"), kinds("mechanism"), kinds("trial")), (1, 1, 8));
        prepared["evidenceCutoff"] = json!("2026-12-23");
        let view = g3::read_lane(&session, &prepared, pins, stage.as_deref(), &records).unwrap();
        assert!(list(&view, "rows").is_empty());
    }

}
