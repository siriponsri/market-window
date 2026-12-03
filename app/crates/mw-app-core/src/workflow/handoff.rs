//! P06 evidence packets and packet-adequacy return validation.
use super::{
    search::read_search_record,
    spec::{Binding, SharedSpec, SpecField, SpecRef, bind_spec, check_evaluator_return},
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::{BTreeSet, HashMap, HashSet};

const VERSION: &str = "mw-handoff/1.0.0";
const PENDING: &str = "human-pending";
const UNVERIFIED: &str = "UNVERIFIED";
const NOTICE: &str = "Evidence packet for professional review. Qualified counsel determines freedom to operate.";

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct DatedTrace {
    observed_on: String,
    trace_id: String,
}

#[derive(Deserialize)]
struct Snapshot {
    #[serde(flatten)]
    trace: DatedTrace,
    edition: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
enum Provenance {
    UsSnapshot,
    Fixture,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Candidate {
    provenance: Provenance,
    snapshot: Snapshot,
    publication_id: Option<String>,
    application_id: Option<String>,
    claim_number: Option<String>,
    claim_locator: Option<String>,
    original_span: Option<String>,
    parent_claim_number: Option<String>,
    parent_claim_locator: Option<String>,
    family_id: Option<String>,
    register: Vec<DatedTrace>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Scope {
    jurisdiction: String,
    activity: String,
    spec_fields: Vec<SpecField>,
    candidates: Vec<Candidate>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HandoffInput {
    spec: SpecRef,
    evidence_sha256: String,
    as_of: String,
    scopes: Vec<Scope>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HandoffPacket {
    pub binding: Binding,
    #[serde(flatten)]
    pub body: PacketBody,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PacketBody {
    version: &'static str,
    spec: SpecRef,
    evidence_sha256: String,
    pub as_of: String,
    pub issues: Vec<Value>,
    search_notice: Option<String>,
    notice: &'static str,
    legal_clearance_issued: bool,
}

fn text(value: &str) -> bool {
    value.chars().any(|c| !c.is_whitespace() && !c.is_control() && c != '\u{200b}' && c != '\u{feff}')
}

fn day(value: &str) -> bool {
    let bytes = value.as_bytes();
    if !matches!(bytes, [_, _, _, _, b'-', _, _, b'-', _, _])
        || !bytes.iter().enumerate().all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit())
    {
        return false;
    }
    let year: u32 = value[..4].parse().expect("four digits");
    let month: usize = value[5..7].parse().expect("two digits");
    let date: u32 = value[8..].parse().expect("two digits");
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days = [31, if leap { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    year > 0 && month > 0 && days.get(month - 1).is_some_and(|last| (1..=*last).contains(&date))
}

fn on_or_before(value: &str, cutoff: &str) -> bool {
    day(value) && value <= cutoff
}

impl DatedTrace {
    fn valid(&self, cutoff: &str) -> bool {
        on_or_before(&self.observed_on, cutoff) && text(&self.trace_id)
    }
}

fn project_candidate(candidate: &Candidate, jurisdiction: &str, cutoff: &str) -> Option<Value> {
    let (label, provenance) = match candidate.provenance {
        Provenance::UsSnapshot if jurisdiction == "US" => ("observed", "US_SNAPSHOT"),
        Provenance::Fixture => ("scenario", "FIXTURE"),
        Provenance::UsSnapshot => return None,
    };
    let Snapshot { trace, edition } = &candidate.snapshot;
    if !trace.valid(cutoff) || !text(edition)
        || (candidate.publication_id.is_none() && candidate.application_id.is_none())
        || (candidate.parent_claim_locator.is_some() && candidate.parent_claim_number.is_none())
        || [
            &candidate.publication_id, &candidate.application_id, &candidate.claim_number,
            &candidate.claim_locator, &candidate.original_span, &candidate.parent_claim_number,
            &candidate.parent_claim_locator, &candidate.family_id,
        ].into_iter().flatten().any(|value| !text(value))
        || candidate.register.iter().any(|row| !row.valid(cutoff))
    {
        return None;
    }
    let register: Vec<_> = candidate.register.iter()
        .map(|row| json!({"observedOn": row.observed_on, "traceId": row.trace_id, "label": UNVERIFIED}))
        .collect();
    Some(json!({
        "label": label, "provenance": provenance,
        "snapshot": {"observedOn": trace.observed_on, "traceId": trace.trace_id, "edition": edition},
        "identity": {"publicationId": candidate.publication_id, "applicationId": candidate.application_id},
        "claim": {"claimNumber": candidate.claim_number, "claimLocator": candidate.claim_locator,
            "originalSpan": candidate.original_span},
        "dependency": {"parentClaimNumber": candidate.parent_claim_number,
            "parentClaimLocator": candidate.parent_claim_locator},
        "familyId": candidate.family_id,
        "register": register,
        "registerGap": register.is_empty().then_some("NO_DATED_REGISTER_EVIDENCE"),
    }))
}

fn questions(jurisdiction: &str) -> Vec<Value> {
    let register = match jurisdiction {
        "TH" => "TH_DIP",
        "US" => "USPTO",
        _ => "NATIONAL_REGISTER",
    };
    let question = |id, owner, next_source, prompt| {
        json!({"id": id, "owner": owner, "nextSource": next_source, "prompt": prompt, "label": PENDING})
    };
    let mut result = vec![
        question("SEARCH_SCOPE", "FTO_EVALUATOR", "SEARCH_RECORD", "Does the recorded search cover this jurisdiction and activity?"),
        question("CLAIM_AND_DEPENDENCY", "FTO_EVALUATOR", "PATENT_PUBLICATION",
            "Which original claim and parent claim should be reviewed against the linked spec fields?"),
        question("STATUS_TERM_EXTENSIONS", "FTO_EVALUATOR", register,
            "Which dated register records support a review of status, expiry and extensions?"),
    ];
    if jurisdiction == "TH" {
        result.extend([
            question("TH_COUNTERPART", "FTO_EVALUATOR", "TH_DIP", "Which Thai records, if any, belong to the patent family?"),
            question("TH_FILING", "REGULATORY_AFFAIRS", "TH_FDA", "What evidence does Regulatory Affairs need for the Thai filing?"),
        ]);
    }
    result
}

fn spec_value(spec: &SharedSpec, field: SpecField) -> &Option<String> {
    let scope = &spec.display.scope;
    match field {
        SpecField::Ingredient => &scope.presentation.ingredient,
        SpecField::Strength => &scope.presentation.strength,
        SpecField::DosageForm => &scope.presentation.dosage_form,
        SpecField::Route => &scope.presentation.route,
        SpecField::Jurisdiction => &scope.jurisdiction,
        SpecField::Channel => &scope.channel,
        SpecField::Cutoff => &scope.cutoff,
    }
}

fn scoped_search(rows: Option<&Vec<Value>>, jurisdiction: &str, cutoff: &str) -> Option<Option<Vec<Value>>> {
    let Some(rows) = rows else { return Some(None) };
    let mut scoped = Vec::new();
    for row in rows.iter().filter(|row| row["market"] == jurisdiction) {
        if ["coverageEnd", "executedOn"].iter().any(|field| {
            row[*field].as_str().is_some_and(|date| !on_or_before(date, cutoff))
        }) {
            return None;
        }
        let mut row = row.clone();
        if let Some(count) = row["hitCount"].as_f64() {
            // P05 has already checked the safe integer range.
            row["hitCount"] = json!(count as u64);
        }
        scoped.push(row);
    }
    Some(Some(scoped))
}

fn project_issue(scope: &Scope, spec: &SharedSpec, as_of: &str, cutoff: &str, rows: Option<&Vec<Value>>) -> Option<Value> {
    let Scope { jurisdiction, activity, spec_fields, candidates } = scope;
    if jurisdiction.len() != 2 || !jurisdiction.bytes().all(|byte| byte.is_ascii_uppercase())
        || !activity.split('-').all(|word| !word.is_empty() && word.bytes().all(|byte| byte.is_ascii_lowercase()))
        || spec_fields.is_empty()
        || spec_fields.iter().collect::<BTreeSet<_>>().len() != spec_fields.len()
    {
        return None;
    }
    let fields: Vec<_> = spec_fields.iter().map(|&field| {
        let owner = spec.display.missing_owners.iter().find(|row| row.field == field)
            .and_then(|row| row.owner.as_deref());
        json!({"field": field, "value": spec_value(spec, field), "missingOwner": owner})
    }).collect();
    let candidates = candidates.iter().map(|row| project_candidate(row, jurisdiction, cutoff))
        .collect::<Option<Vec<_>>>()?;
    let register_gap = scope.candidates.iter().all(|row| row.register.is_empty());
    let scoped_rows = scoped_search(rows, jurisdiction, cutoff)?;
    let search_gap = match scoped_rows.as_deref() {
        None => Some("SEARCH_RECORD_UNAVAILABLE"),
        Some([]) => Some("NO_RECORDED_SCOPE"),
        Some(_) => None,
    };
    Some(json!({
        "issueId": format!("{jurisdiction}/{activity}"), "jurisdiction": jurisdiction, "activity": activity,
        "asOf": as_of, "label": PENDING, "specFields": fields, "candidates": candidates,
        "candidateGap": candidates.is_empty().then_some("NO_ADMITTED_CANDIDATE"),
        "registerGap": register_gap.then_some("NO_DATED_REGISTER_EVIDENCE"),
        "searchRows": scoped_rows, "searchGap": search_gap,
        "checks": {"legalStatus": UNVERIFIED, "expiry": UNVERIFIED, "extensions": UNVERIFIED,
            "thaiCounterparts": (jurisdiction == "TH").then_some(UNVERIFIED)},
        "questions": questions(jurisdiction),
    }))
}

fn packet_digest(body: &PacketBody) -> String {
    let mut value = serde_json::to_value(body).expect("packet fields serialize as JSON");
    value.sort_all_objects();
    mw_pack::sha256(value.to_string().as_bytes())
}

/// Build from the selected, verified spec and its admitted evidence and P05 records.
pub fn build_handoff_packet(input: HandoffInput, spec: &SharedSpec, search_records: &Value) -> Option<HandoffPacket> {
    if !day(&input.as_of) || input.scopes.is_empty() || input.evidence_sha256.len() != 64
        || !input.evidence_sha256.bytes().all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
    {
        return None;
    }
    let cutoff = spec.display.scope.cutoff.as_deref().unwrap_or(&input.as_of).min(&input.as_of);
    let search = read_search_record(search_records, &spec.reference.identity.case_id);
    let rows = search.as_ref().and_then(|record| record["rows"].as_array());
    let mut seen = HashSet::new();
    let mut issues = Vec::new();
    for scope in &input.scopes {
        if !seen.insert((&scope.jurisdiction, &scope.activity)) {
            return None;
        }
        issues.push(project_issue(scope, spec, &input.as_of, cutoff, rows)?);
    }
    let body = PacketBody {
        version: VERSION, spec: input.spec, evidence_sha256: input.evidence_sha256,
        as_of: input.as_of, issues,
        search_notice: search.as_ref().and_then(|record| record["notice"].as_str()).map(str::to_owned),
        notice: NOTICE, legal_clearance_issued: false,
    };
    let binding = Binding { spec: body.spec.clone(), packet_sha256: packet_digest(&body) };
    bind_spec(spec, &binding)?;
    Some(HandoffPacket { binding, body })
}

#[derive(Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
enum Disposition {
    AcceptedForFurtherReview,
    NeedsAdditionalFacts,
    EvidenceIncomplete,
    SearchScopeInsufficient,
    SpecMismatch,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct IssueReturn {
    issue_id: String,
    #[serde(rename = "disposition")]
    _disposition: Disposition,
    open_question_ids: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct HandoffReturn {
    #[serde(rename = "binding")]
    _binding: Binding,
    reviewer_id: String,
    reviewed_on: String,
    issues: Vec<IssueReturn>,
}

fn valid_issues(issues: &[IssueReturn], packet: &HandoffPacket) -> bool {
    if issues.len() != packet.body.issues.len() {
        return false;
    }
    let mut pending: HashMap<_, _> = packet.body.issues.iter().filter_map(|issue| {
        Some((issue["issueId"].as_str()?, issue["questions"].as_array()?))
    }).collect();
    issues.iter().all(|row| {
        let Some(allowed) = pending.remove(row.issue_id.as_str()) else { return false };
        let mut seen = HashSet::new();
        row.open_question_ids.iter().all(|id| {
            seen.insert(id) && allowed.iter().any(|question| question["id"].as_str() == Some(id))
        })
    })
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ReturnReason {
    StaleBinding,
    InvalidPacket,
    InvalidReturn,
}

#[derive(Debug, Serialize)]
pub struct ReturnDecision {
    pub accepted: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<ReturnReason>,
}

impl ReturnDecision {
    fn rejected(reason: ReturnReason) -> Self {
        Self { accepted: false, reason: Some(reason) }
    }
}

/// Validate adequacy dispositions. Load current independently in the same transaction as persistence.
pub fn validate_handoff_return(candidate: &Value, packet: &HandoffPacket, current: Option<&Binding>) -> ReturnDecision {
    let candidate_binding = serde_json::from_value(candidate["binding"].clone()).ok();
    if !check_evaluator_return(candidate_binding.as_ref(), current).accepted
        || !check_evaluator_return(Some(&packet.binding), current).accepted
    {
        return ReturnDecision::rejected(ReturnReason::StaleBinding);
    }
    let verified = Binding { spec: packet.body.spec.clone(), packet_sha256: packet_digest(&packet.body) };
    if !check_evaluator_return(Some(&verified), Some(&packet.binding)).accepted {
        return ReturnDecision::rejected(ReturnReason::InvalidPacket);
    }

    let Ok(record) = serde_json::from_value::<HandoffReturn>(candidate.clone()) else {
        return ReturnDecision::rejected(ReturnReason::InvalidReturn);
    };
    if candidate["binding"].as_object().is_none_or(|binding| binding.len() != 5)
        || !text(&record.reviewer_id) || !day(&record.reviewed_on) || record.reviewed_on < packet.body.as_of
        || !valid_issues(&record.issues, packet)
    {
        return ReturnDecision::rejected(ReturnReason::InvalidReturn);
    }
    ReturnDecision { accepted: true, reason: None }
}

#[cfg(test)]
mod tests {
    use super::*;
    use super::super::spec::seal_spec;

    fn fixture() -> Value {
        serde_json::from_str(include_str!("../../../../tests/workflow/handoff/fixtures.json")).unwrap()
    }

    fn setup() -> (Value, SharedSpec, HandoffPacket, Value) {
        let mut fixture = fixture();
        let spec = seal_spec(serde_json::from_value(fixture["spec"].clone()).unwrap()).unwrap();
        fixture["input"] = json!({"spec": spec.reference, "scopes": fixture["scopes"],
            "asOf": fixture["asOf"], "evidenceSha256": fixture["evidenceSha256"]});
        let packet = build(&fixture["input"], &spec, &fixture["searchRecords"]).unwrap();
        let mut candidate = fixture["evaluator"].clone();
        candidate["binding"] = json!(packet.binding);
        (fixture, spec, packet, candidate)
    }

    fn build(input: &Value, spec: &SharedSpec, records: &Value) -> Option<HandoffPacket> {
        build_handoff_packet(serde_json::from_value(input.clone()).ok()?, spec, records)
    }

    #[test]
    fn seals_the_common_packet_with_one_dated_issue_per_scope() {
        let (fixture, spec, packet, _) = setup();
        assert_eq!(packet.body.spec, spec.reference);
        assert_eq!(packet.binding.packet_sha256, fixture["expectedPacketSha256"].as_str().unwrap());
        let ids: Vec<_> = packet.body.issues.iter().map(|row| row["issueId"].as_str().unwrap()).collect();
        assert_eq!(ids, ["US/manufacture", "TH/sale", "US/sale", "GB/import"]);
        assert!(packet.body.issues.iter().all(|row| row["asOf"] == fixture["asOf"]));
        assert!(!packet.body.legal_clearance_issued);
    }

    #[test]
    fn preserves_original_spans_and_register_uncertainty() {
        let (fixture, _, packet, _) = setup();
        let us = &packet.body.issues[0];
        let observed = &us["candidates"][0];
        assert_eq!(observed["label"], "observed");
        assert_eq!(observed["identity"]["publicationId"], "FIXTURE-US-01");
        assert_eq!(observed["claim"]["originalSpan"], fixture["scopes"][0]["candidates"][0]["originalSpan"]);
        assert_eq!(observed["claim"]["claimLocator"], "claims/2");
        assert_eq!(observed["dependency"], json!({"parentClaimNumber": "1", "parentClaimLocator": null}));
        assert_eq!(observed["familyId"], "FIXTURE-FAMILY-01");
        assert_eq!(observed["register"], json!([
            {"observedOn":"2026-02-21","traceId":"FIXTURE/us-register","label":"UNVERIFIED"}
        ]));
        assert_eq!(us["candidates"][1]["label"], "scenario");
        assert_eq!(us["candidates"][1]["registerGap"], "NO_DATED_REGISTER_EVIDENCE");
        for key in ["legalStatus", "expiry", "extensions"] {
            assert_eq!(us["checks"][key], "UNVERIFIED");
        }
    }

    #[test]
    fn routes_thai_gaps_and_keeps_spec_ownership() {
        let (_, _, packet, _) = setup();
        let th = &packet.body.issues[1];
        assert_eq!(th["candidateGap"], "NO_ADMITTED_CANDIDATE");
        assert_eq!(th["registerGap"], "NO_DATED_REGISTER_EVIDENCE");
        assert_eq!(th["checks"]["thaiCounterparts"], "UNVERIFIED");
        assert_eq!(th["specFields"][1], json!({"field": "channel", "value": null, "missingOwner": "Market analyst"}));
        assert_eq!(th["questions"][3]["nextSource"], "TH_DIP");
        assert_eq!(th["questions"][4]["owner"], "REGULATORY_AFFAIRS");
        assert_eq!(th["questions"][4]["label"], "human-pending");
    }

    #[test]
    fn keeps_search_scope_nulls_and_zeros_distinct() {
        let (mut fixture, spec, packet, _) = setup();
        let issued = &packet.body.issues;
        assert_eq!(issued[0]["searchRows"][0]["hitCount"], 2);
        assert_eq!(issued[0]["searchRows"][1]["hitCount"], 0);
        assert_eq!(issued[1]["searchRows"][0]["state"], "BLOCKED_SOURCE");
        assert_eq!(issued[1]["searchRows"][1]["state"], "NOT_RUN_QUERY");
        assert!(issued[1]["searchRows"][0]["hitCount"].is_null());
        assert_eq!(issued[2]["searchRows"], issued[0]["searchRows"]);
        assert_eq!(issued[3]["searchRows"], json!([]));
        assert_eq!(issued[3]["searchGap"], "NO_RECORDED_SCOPE");
        let absent = build(&fixture["input"], &spec, &json!([])).unwrap();
        assert!(absent.body.issues[0]["searchRows"].is_null());
        assert_eq!(absent.body.issues[0]["searchGap"], "SEARCH_RECORD_UNAVAILABLE");
        fixture["input"]["scopes"][3]["jurisdiction"] = json!("CA");
        let excluded = build(&fixture["input"], &spec, &fixture["searchRecords"]).unwrap();
        assert_eq!(excluded.body.issues[3]["searchRows"][0]["state"], "EXCLUDED_MARKET");
        assert!(excluded.body.issues[3]["searchRows"][0]["hitCount"].is_null());
    }

    #[test]
    fn rejects_duplicate_scopes_empty_links_and_spec_mismatch() {
        let (fixture, spec, _, _) = setup();
        let input = &fixture["input"];
        let records = &fixture["searchRecords"];
        let mut invalid = input.clone();
        invalid["scopes"].as_array_mut().unwrap().push(input["scopes"][0].clone());
        assert!(build(&invalid, &spec, records).is_none());
        invalid = input.clone();
        invalid["scopes"][0]["specFields"] = json!([]);
        assert!(build(&invalid, &spec, records).is_none());
        invalid = input.clone();
        invalid["spec"]["version"] = json!("2");
        assert!(build(&invalid, &spec, records).is_none());
        invalid = input.clone();
        invalid["evidenceSha256"] = json!("malformed");
        assert!(build(&invalid, &spec, records).is_none());
    }

    #[test]
    fn rejects_future_and_cross_jurisdiction_evidence() {
        let (fixture, spec, _, _) = setup();
        let input = &fixture["input"];
        let records = &fixture["searchRecords"];
        let mut invalid = input.clone();
        invalid["asOf"] = json!("2026-02-29");
        assert!(build(&invalid, &spec, records).is_none());
        invalid = input.clone();
        invalid["scopes"][0]["jurisdiction"] = json!("TH");
        assert!(build(&invalid, &spec, records).is_none());
        invalid = input.clone();
        invalid["scopes"][0]["candidates"][0]["register"][0]["observedOn"] = json!("2026-03-02");
        assert!(build(&invalid, &spec, records).is_none());
        let mut future_search = records.clone();
        future_search[0]["rows"][0]["executedOn"] = json!("2026-03-02");
        assert!(build(input, &spec, &future_search).is_none());
    }

    #[test]
    fn accepts_current_and_rejects_stale_packet_or_spec_returns() {
        let (mut fixture, spec, packet, mut candidate) = setup();
        assert!(validate_handoff_return(&candidate, &packet, Some(&packet.binding)).accepted);
        fixture["input"]["evidenceSha256"] = json!("b".repeat(64));
        let newer = build(&fixture["input"], &spec, &fixture["searchRecords"]).unwrap();
        assert_eq!(newer.binding.spec, packet.binding.spec);
        assert_ne!(newer.binding.packet_sha256, packet.binding.packet_sha256);
        fixture["spec"]["presentation"]["strength"] = json!("10 mg");
        let changed = seal_spec(serde_json::from_value(fixture["spec"].clone()).unwrap()).unwrap();
        let changed_binding = Binding { spec: changed.reference, ..packet.binding.clone() };
        for current in [None, Some(&newer.binding), Some(&changed_binding)] {
            assert_eq!(validate_handoff_return(&candidate, &packet, current).reason, Some(ReturnReason::StaleBinding));
        }
        candidate["binding"] = json!(newer.binding);
        assert_eq!(validate_handoff_return(&candidate, &packet, Some(&newer.binding)).reason, Some(ReturnReason::StaleBinding));
    }

    #[test]
    fn rejects_undated_invalid_or_out_of_scope_returns() {
        let (_, _, packet, candidate) = setup();
        for (pointer, replacement) in [
            ("/reviewedOn", json!("2026-03-01")),
            ("/reviewedOn", json!("2026-04-31")),
            ("/reviewerId", json!("\u{200b}")),
            ("/issues", json!([])),
            ("/issues/1", candidate["issues"][0].clone()),
            ("/issues/0/disposition", json!("CLEARED")),
            ("/issues/0/openQuestionIds", json!(["UNKNOWN"])),
            ("/issues/0/openQuestionIds", json!(["TH_FILING", "TH_FILING"])),
        ] {
            let mut invalid = candidate.clone();
            *invalid.pointer_mut(pointer).unwrap() = replacement;
            assert_eq!(validate_handoff_return(&invalid, &packet, Some(&packet.binding)).reason,
                Some(ReturnReason::InvalidReturn), "{pointer}");
        }
        let mut invalid = candidate;
        invalid["legalClearanceIssued"] = json!(true);
        assert_eq!(validate_handoff_return(&invalid, &packet, Some(&packet.binding)).reason,
            Some(ReturnReason::InvalidReturn));
    }

    #[test]
    fn rejects_tampering_and_normalizes_json_integer_counts() {
        let (mut fixture, spec, mut packet, candidate) = setup();
        fixture["searchRecords"][0]["rows"][0]["hitCount"] = json!(2.0);
        let rebuilt = build(&fixture["input"], &spec, &fixture["searchRecords"]).unwrap();
        assert_eq!(rebuilt.binding, packet.binding);
        packet.body.as_of = "2026-03-01".to_owned();
        assert_eq!(validate_handoff_return(&candidate, &packet, Some(&packet.binding)).reason,
            Some(ReturnReason::InvalidPacket));
    }
}
