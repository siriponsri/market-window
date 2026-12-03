//! Versioned internal decision support over admitted case evidence.
use super::{
    bounds::{AnnualScenarioInput, AnnualScenarioResult, DatedSource, FirstSaleInput, ScenarioScope,
        build_first_sale_bounds, calculate_annual_scenarios},
    filing::{FilingChecklistView, FilingState},
    handoff::HandoffPacket,
    queue::ReviewQueue,
    spec::{Binding, BindingState, SpecHeader, binding_state},
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::collections::HashMap;

const SCHEMA: &str = "mw-funding-memo/1.0.0";

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Bilingual {
    pub en: String,
    pub th: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReceiptedBlocker {
    pub binding: Binding,
    pub id: String,
    pub summary: Bilingual,
    pub next_question: Bilingual,
    pub owner: Option<String>,
    pub due_date: Option<String>,
    pub trace_id: String,
    pub receipt_id: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum DecisionChoice {
    GoToFeasibility,
    Hold,
    NoGo,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Decision {
    pub choice: DecisionChoice,
    pub rationale: Bilingual,
}

#[derive(Debug, Deserialize)]
pub struct AnnualInputs {
    pub input: AnnualScenarioInput,
    pub scope: ScenarioScope,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoInput {
    pub binding: Binding,
    pub issued_on: String,
    pub expected_version: Option<u32>,
    pub decision: Option<Decision>,
    pub threshold: Bilingual,
    pub reopening_trigger: Bilingual,
    pub first_sale: FirstSaleInput,
    pub annual: Option<AnnualInputs>,
}

pub struct MemoContext<'a> {
    pub current: Option<&'a SpecHeader>,
    pub handoff: Option<&'a HandoffPacket>,
    pub filing: Option<&'a FilingChecklistView<'a>>,
    pub queue: Option<&'a ReviewQueue>,
    /// Admitted P12 records in the case owner's decision-impact order.
    pub blockers: &'a [ReceiptedBlocker],
}

fn day(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-'
        || !bytes.iter().enumerate().all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit())
    {
        return false;
    }
    let year: u16 = value[..4].parse().unwrap();
    let month: usize = value[5..7].parse().unwrap();
    let date: u8 = value[8..].parse().unwrap();
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let month_lengths = [31, 28 + u8::from(leap), 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    year > 0 && (1..=12).contains(&month) && (1..=month_lengths[month - 1]).contains(&date)
}

fn text(value: &str) -> bool {
    value.chars().any(|c| !c.is_whitespace() && !c.is_control() && c != '\u{200b}' && c != '\u{feff}')
}

impl Bilingual {
    fn valid(&self) -> bool {
        text(&self.en) && text(&self.th)
    }
}

fn admitted_blockers<'a>(
    case_id: &str, current: Option<&Binding>, records: &'a [ReceiptedBlocker],
) -> Vec<&'a ReceiptedBlocker> {
    let Some(current) = current.filter(|b| b.spec.identity.case_id == case_id
        && binding_state(Some(b), Some(b)) == BindingState::Current) else {
        return Vec::new();
    };
    let matched: Vec<_> = records.iter().filter(|row|
        binding_state(Some(&row.binding), Some(current)) == BindingState::Current).collect();
    let mut counts = HashMap::new();
    for row in &matched {
        *counts.entry(row.id.as_str()).or_insert(0) += 1;
    }
    matched.into_iter().filter(|row| text(&row.id) && row.summary.valid() && row.next_question.valid()
        && text(&row.trace_id) && text(&row.receipt_id) && row.owner.as_deref().is_none_or(text)
        && row.due_date.as_deref().is_none_or(day) && counts[row.id.as_str()] == 1).collect()
}

/// Return the first admitted current-case blocker, in the supplied decision-impact order.
pub fn find_case_blocker<'a>(
    case_id: &str, current: Option<&Binding>, records: &'a [ReceiptedBlocker],
) -> Option<&'a ReceiptedBlocker> {
    admitted_blockers(case_id, current, records).into_iter().next()
}

fn source_key(source: &DatedSource) -> [&str; 4] {
    [&source.owner, &source.version, &source.available_on, &source.trace_id]
}

fn float_bits(value: f64) -> String {
    format!("{:016x}", if value == 0.0 { 0 } else { value.to_bits() })
}

fn assumption_digest(input: &MemoInput) -> String {
    let bounds = ["earliest", "later"].map(|kind| ["be", "filing", "supply", "tender", "legal"].map(|gate| {
        let milestone = input.first_sale.dependencies.get(kind)?.get(gate)?.as_ref()?;
        let spec = &milestone.binding.spec;
        Some(json!([
            [&spec.identity.case_id, &spec.identity.spec_id, &spec.identity.version,
                &spec.spec_sha256, &milestone.binding.packet_sha256],
            milestone.basis, milestone.status, milestone.date, milestone.label,
            source_key(&milestone.source), milestone.related_id,
        ]))
    }));
    let annual = input.annual.as_ref().map(|annual| {
        let assumptions: Vec<Value> = annual.input.assumptions.iter().map(|a| json!([
            a.scenario_id, a.year, a.quantity_unit, a.currency, float_bits(a.share), a.share_basis,
            float_bits(a.available_fraction), float_bits(a.market_price), float_bits(a.net_price),
            a.variable_unit_cogs.map(float_bits), float_bits(a.allocated_fixed_cogs),
            a.unit_cost_includes_fixed, a.label, source_key(&a.source),
        ])).collect();
        json!([annual.scope.start_year, annual.scope.quantity_unit, annual.scope.currency, assumptions])
    });
    mw_pack::sha256(&serde_json::to_vec(&json!([SCHEMA, input.first_sale.horizon_end, bounds, annual]))
        .expect("assumption revision tuples serialize"))
}

fn evidence(input: &MemoInput, context: &MemoContext<'_>, current: &SpecHeader, cutoff: &str) -> Value {
    let handoff = context.handoff.filter(|packet|
        binding_state(Some(&packet.binding), Some(&current.binding)) == BindingState::Current
        && day(&packet.body.as_of) && packet.body.as_of.as_str() <= cutoff);
    let checklist = context.filing.and_then(|view| match view.state {
        FilingState::Current => view.checklist.as_ref().filter(|checklist|
            binding_state(Some(&checklist.header.binding), Some(&current.binding)) == BindingState::Current),
        _ => None,
    });
    let scenario = match input.annual.as_ref().map(|annual|
        calculate_annual_scenarios(&annual.input, &annual.scope, Some(current))) {
        Some(AnnualScenarioResult::Success { data, .. }) => {
            let rows: Vec<_> = data.rows.iter().map(|row| json!({
                "scenarioId": row.assumption.scenario_id, "year": row.assumption.year,
                "market": {"label": row.market.label, "source": row.market.source},
                "assumption": {"label": row.assumption.label, "source": row.assumption.source},
            })).collect();
            json!({"state": "SIMULATED", "scope": data.scope, "scenarios": data.scenarios, "rows": rows})
        }
        Some(AnnualScenarioResult::Failure { error, .. }) => json!({
            "state": "UNAVAILABLE", "reason": error.code, "owner": error.owner,
            "scenarioId": error.scenario_id, "year": error.year,
        }),
        None => json!({"state": "UNAVAILABLE", "reason": "NO_ADMITTED_QUANTITY_SERIES",
            "owner": "DATA_OWNER", "scenarioId": null, "year": null}),
    };
    let issues = handoff.map(|packet| packet.body.issues.iter().map(|issue| {
        let schedule = context.queue.iter().flat_map(|queue|
            queue.active.iter().chain(queue.deferred.iter().map(|entry| &entry.row)))
            .map(|row| &row.issue).find(|row|
                row.identity.case_id == current.binding.spec.identity.case_id
                && issue["issueId"].as_str() == Some(row.identity.issue_id.as_str())
                && binding_state(Some(&row.identity.reference.binding), Some(&current.binding)) == BindingState::Current);
        json!({"issueId": issue["issueId"], "label": issue["label"], "registerGap": issue["registerGap"],
            "owner": schedule.and_then(|row| row.assignee.as_deref()),
            "dueDate": schedule.and_then(|row| row.deadline.as_deref())})
    }).collect::<Vec<_>>());
    let search_scope = handoff.map(|packet| packet.body.issues.iter().map(|issue| json!({
        "issueId": issue["issueId"], "searchGap": issue["searchGap"], "rows": issue["searchRows"],
    })).collect::<Vec<_>>());
    let filing = if let Some(checklist) = checklist {
        json!({"state": "OPEN", "tasks": checklist.tasks, "lookups": checklist.lookups})
    } else {
        let state = match context.filing.map(|view| &view.state) {
            Some(FilingState::Current | FilingState::Stale) => "STALE",
            Some(FilingState::OutOfScope) => "OUT_OF_SCOPE",
            None => "UNAVAILABLE",
        };
        json!({"state": state, "tasks": null, "lookups": null})
    };
    json!({
        "spec": current,
        "bounds": build_first_sale_bounds(&input.first_sale, Some(current), context.filing, handoff),
        "scenario": scenario,
        "handoff": {"asOf": handoff.map(|packet| &packet.body.as_of), "reviewState": "HUMAN_PENDING", "issues": issues},
        "filing": filing, "searchScope": search_scope,
    })
}

#[derive(Debug, Deserialize, Serialize)]
pub struct MemoDocument {
    pub kind: String,
    pub issue: String,
    pub cutoff: String,
    pub key: String,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum ChangeReason {
    Initial,
    CaseBindingChanged,
    BoundAssumptionsChanged,
    MemoUpdated,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FundingMemoEdition {
    pub schema: String,
    pub version: u32,
    pub supersedes: Option<u32>,
    pub change_reason: ChangeReason,
    pub assumption_sha256: String,
    pub binding: Binding,
    pub document: MemoDocument,
    pub content: Value,
}

#[derive(Debug, Serialize)]
pub struct MemoResult {
    pub status: &'static str,
    pub edition: Option<FundingMemoEdition>,
}

impl MemoResult {
    fn rejected(status: &'static str) -> Self {
        Self { status, edition: None }
    }
}

/// Build one edition. The adapter appends it to a case-local history in a serialized write.
pub fn revise_funding_memo(
    input: &MemoInput, context: &MemoContext<'_>, previous: Option<FundingMemoEdition>,
) -> MemoResult {
    let Some(current) = context.current.filter(|current|
        std::iter::once(&input.binding).chain(std::iter::once(&input.first_sale.binding))
            .chain(input.annual.iter().map(|annual| &annual.input.binding))
            .all(|binding| binding_state(Some(binding), Some(&current.binding)) == BindingState::Current)
    ) else {
        return MemoResult::rejected("STALE_BINDING");
    };
    let Some(cutoff) = current.display.scope.cutoff.as_deref().filter(|cutoff| day(cutoff)) else {
        return MemoResult::rejected("INVALID_MEMO");
    };
    if !day(&input.issued_on) || input.issued_on.as_str() < cutoff || !input.threshold.valid()
        || !input.reopening_trigger.valid() || input.decision.as_ref().is_some_and(|d| !d.rationale.valid())
    {
        return MemoResult::rejected("INVALID_MEMO");
    }
    let case_id = &current.binding.spec.identity.case_id;
    if input.expected_version != previous.as_ref().map(|past| past.version)
        || previous.as_ref().is_some_and(|past| past.schema != SCHEMA || &past.binding.spec.identity.case_id != case_id
        || past.version == 0 || past.version == u32::MAX || input.issued_on < past.document.issue)
    {
        return MemoResult::rejected("HISTORY_CONFLICT");
    }

    let assumption_sha256 = assumption_digest(input);
    let change_reason = match &previous {
        None => ChangeReason::Initial,
        Some(past) if past.binding != current.binding => ChangeReason::CaseBindingChanged,
        Some(past) if past.assumption_sha256 != assumption_sha256 => ChangeReason::BoundAssumptionsChanged,
        Some(_) => ChangeReason::MemoUpdated,
    };
    let reopened = matches!(change_reason, ChangeReason::CaseBindingChanged | ChangeReason::BoundAssumptionsChanged);
    let content = json!({
        "decision": input.decision.as_ref().filter(|_| !reopened),
        "threshold": input.threshold,
        "reopeningTrigger": input.reopening_trigger,
        "notice": {
            "en": "Internal decision support. The decision and threshold are supplied by the memo author. Dates and economics are conditional planning inputs. Legal, freedom-to-operate, regulatory and investment determinations require qualified review.",
            "th": "เอกสารภายในประกอบการตัดสินใจ ผู้จัดทำเป็นผู้ระบุมติและเกณฑ์ วันที่และตัวเลขทางธุรกิจใช้วางแผนตามเงื่อนไข ข้อวินิจฉัยทางกฎหมาย เสรีภาพในการดำเนินการ การขึ้นทะเบียน และการลงทุนต้องผ่านการพิจารณาของผู้มีคุณสมบัติเหมาะสม",
        },
        "evidence": evidence(input, context, current, cutoff),
        "blockers": admitted_blockers(case_id, Some(&current.binding), context.blockers),
    });
    if !reopened && previous.as_ref().is_some_and(|past| past.content == content) {
        return MemoResult { status: "UNCHANGED", edition: previous };
    }
    let supersedes = previous.map(|past| past.version);
    let version = supersedes.unwrap_or(0) + 1;
    MemoResult { status: if reopened { "REOPENED" } else { "CREATED" }, edition: Some(FundingMemoEdition {
        schema: SCHEMA.to_owned(), version, supersedes, change_reason, assumption_sha256,
        binding: current.binding.clone(),
        document: MemoDocument { kind: "investment".to_owned(), issue: input.issued_on.clone(),
            cutoff: cutoff.to_owned(), key: format!("{case_id}/funding-memo/{version}") },
        content,
    }) }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workflow::{
        filing::build_filing_checklist, handoff::build_handoff_packet,
        queue::{ReviewCase, build_review_queue}, spec::{bind_spec, seal_spec},
    };
    use std::collections::BTreeMap;

    struct Fixture {
        current: SpecHeader,
        handoff: HandoffPacket,
        blockers: Vec<ReceiptedBlocker>,
        queue: ReviewQueue,
        dates: BTreeMap<String, String>,
        input: Value,
        expected_sha256: String,
    }

    impl Fixture {
        fn new(evidence_sha256: Option<String>) -> Self {
            let mut bounds: Value = serde_json::from_str(include_str!("../../../../tests/workflow/bounds/cases.fixture.json")).unwrap();
            let fixture: Value = serde_json::from_str(include_str!("../../../../tests/workflow/memo/cases.fixture.json")).unwrap();
            let spec = seal_spec(serde_json::from_value(bounds["spec"].clone()).unwrap()).unwrap();
            let searches = json!([{"caseId": spec.reference.identity.case_id, "rows": fixture["searchRows"]}]);
            bounds["handoff"]["spec"] = json!(spec.reference);
            if let Some(digest) = evidence_sha256 {
                bounds["handoff"]["evidenceSha256"] = json!(digest);
            }
            let handoff = build_handoff_packet(serde_json::from_value(bounds["handoff"].take()).unwrap(),
                &spec, &searches).unwrap();
            let current = bind_spec(&spec, &handoff.binding).unwrap();
            let binding = json!(current.binding);
            bounds["firstSale"]["binding"] = binding.clone();
            bounds["annual"]["binding"] = binding.clone();
            for name in ["earliest", "later"] {
                for milestone in bounds["firstSale"]["dependencies"][name].as_object_mut().unwrap().values_mut() {
                    milestone["binding"] = binding.clone();
                }
            }
            let blockers = fixture["blockers"].as_array().unwrap().iter().map(|row| {
                let mut row = row.clone();
                row["binding"] = binding.clone();
                serde_json::from_value(row).unwrap()
            }).collect();
            let period = serde_json::from_value(fixture["period"].clone()).unwrap();
            let schedules = [serde_json::from_value(fixture["schedule"].clone()).unwrap()];
            let queue = build_review_queue(&period, &[ReviewCase { packet: &handoff,
                current_binding: Some(&current.binding), schedules: &schedules }], &[]).unwrap();
            let input = json!({
                "binding": binding, "issuedOn": fixture["issuedOn"], "expectedVersion": null,
                "decision": fixture["decision"], "threshold": fixture["threshold"],
                "reopeningTrigger": fixture["reopeningTrigger"], "firstSale": bounds["firstSale"],
                "annual": {"input": bounds["annual"], "scope": bounds["scope"]},
            });
            Self { current, handoff, blockers, queue, input,
                dates: serde_json::from_value(fixture["filingDates"].clone()).unwrap(),
                expected_sha256: fixture["expectedSha256"].as_str().unwrap().into() }
        }

        fn revise(&self, changes: Value, previous: &Value) -> Value {
            let input = serde_json::from_value(changes).unwrap();
            let filing = build_filing_checklist(Some(&self.current.binding), Some(&self.current), &self.dates);
            let context = MemoContext { current: Some(&self.current), handoff: Some(&self.handoff),
                filing: Some(&filing), queue: Some(&self.queue), blockers: &self.blockers };
            json!(revise_funding_memo(&input, &context, serde_json::from_value(previous.clone()).unwrap()))
        }
    }

    #[test]
    fn matches_complete_shared_edition_and_blocker_oracle() {
        let f = Fixture::new(None);
        let first = f.revise(f.input.clone(), &Value::Null);
        let mut edited = f.input.clone();
        edited["expectedVersion"] = json!(1);
        edited["issuedOn"] = json!("2028-01-04");
        edited["firstSale"]["dependencies"]["earliest"]["be"] = Value::Null;
        let second = f.revise(edited.clone(), &first["edition"]);
        edited["expectedVersion"] = json!(2);
        edited["issuedOn"] = json!("2028-01-05");
        let third = f.revise(edited, &second["edition"]);
        let blocker = find_case_blocker(&f.current.binding.spec.identity.case_id, Some(&f.current.binding), &f.blockers);
        assert_eq!(first["edition"]["content"]["decision"], f.input["decision"]);
        assert_eq!(second["status"], "REOPENED");
        assert_eq!(second["edition"]["changeReason"], "BOUND_ASSUMPTIONS_CHANGED");
        assert!(second["edition"]["content"]["decision"].is_null());
        assert_eq!(third["edition"]["content"]["decision"], f.input["decision"]);
        let oracle = json!([first, second, third, blocker]);
        assert_eq!(mw_pack::sha256(&serde_json::to_vec(&oracle).unwrap()), f.expected_sha256);
    }

    #[test]
    fn edits_to_every_bound_dependency_reopen_without_overwriting_the_prior_edition() {
        let f = Fixture::new(None);
        let first = f.revise(f.input.clone(), &Value::Null);
        for kind in ["earliest", "later"] {
            for gate in ["be", "filing", "supply", "tender", "legal"] {
                let mut edited = f.input.clone();
                edited["expectedVersion"] = json!(1);
                edited["firstSale"]["dependencies"][kind][gate]["source"]["version"] = json!("FIXTURE-revised-v2");
                let result = f.revise(edited, &first["edition"]);
                assert_eq!(result["status"], "REOPENED", "{kind}/{gate}");
                assert!(result["edition"]["content"]["decision"].is_null());
            }
        }
        assert_eq!(first["edition"]["content"]["decision"], f.input["decision"]);
    }

    #[test]
    fn changes_hidden_by_missing_quantity_reopen_and_retry_is_guarded() {
        let f = Fixture::new(None);
        let mut input = f.input.clone();
        input["annual"]["input"]["market"] = json!([]);
        let first = f.revise(input.clone(), &Value::Null);
        input["expectedVersion"] = json!(1);
        input["annual"]["input"]["assumptions"][0]["netPrice"] = json!(27);
        let second = f.revise(input.clone(), &first["edition"]);
        assert_eq!(second["status"], "REOPENED");
        assert_eq!(first["edition"]["content"]["evidence"]["scenario"], second["edition"]["content"]["evidence"]["scenario"]);
        assert_eq!(f.revise(input, &second["edition"])["status"], "HISTORY_CONFLICT");
    }

    #[test]
    fn validates_calendar_and_prior_version_and_accepts_an_unchanged_snapshot() {
        let f = Fixture::new(None);
        let first = f.revise(f.input.clone(), &Value::Null);
        let mut input = f.input.clone();
        input["expectedVersion"] = json!(1);
        assert_eq!(f.revise(input.clone(), &first["edition"]), json!({"status": "UNCHANGED", "edition": first["edition"]}));
        input["issuedOn"] = json!("2028-01-01");
        assert_eq!(f.revise(input.clone(), &first["edition"])["status"], "HISTORY_CONFLICT");
        input["issuedOn"] = json!("2028-02-30");
        assert_eq!(f.revise(input, &first["edition"])["status"], "INVALID_MEMO");
    }

    #[test]
    fn a_replacement_packet_reopens_and_cannot_use_stale_case_context() {
        let old = Fixture::new(None);
        let first = old.revise(old.input.clone(), &Value::Null);
        let current = Fixture::new(Some("f".repeat(64)));
        assert_eq!(current.revise(old.input.clone(), &first["edition"])["status"], "STALE_BINDING");
        let filing = build_filing_checklist(Some(&old.current.binding), Some(&old.current), &old.dates);
        let context = MemoContext { current: Some(&current.current), handoff: Some(&old.handoff),
            filing: Some(&filing), queue: Some(&old.queue), blockers: &old.blockers };
        let mut input = current.input.clone();
        input["expectedVersion"] = json!(1);
        input["annual"] = Value::Null;
        let result = json!(revise_funding_memo(&serde_json::from_value(input).unwrap(), &context,
            serde_json::from_value(first["edition"].clone()).unwrap()));
        assert_eq!(result["status"], "REOPENED");
        assert_eq!(result["edition"]["changeReason"], "CASE_BINDING_CHANGED");
        let content = &result["edition"]["content"];
        assert_eq!(content["blockers"], json!([]));
        assert!(content["evidence"]["handoff"]["issues"].is_null());
        assert!(content["evidence"]["searchScope"].is_null());
        assert_eq!(content["evidence"]["filing"], json!({"state": "STALE", "tasks": null, "lookups": null}));
    }

    #[test]
    fn p12_refuses_duplicate_unreceipted_and_out_of_scope_blockers() {
        let mut f = Fixture::new(None);
        let case = &f.current.binding.spec.identity.case_id;
        let current = Some(&f.current.binding);
        assert_eq!(find_case_blocker(case, current, &f.blockers).unwrap().id, f.blockers[0].id);
        f.blockers.insert(1, f.blockers[0].clone());
        let fallback = find_case_blocker(case, current, &f.blockers).unwrap();
        assert_eq!((fallback.id.as_str(), fallback.owner.as_ref(), fallback.due_date.as_ref()),
            ("FIXTURE-TH-REGISTER", None, None));
        f.blockers[2].receipt_id.clear();
        assert!(find_case_blocker(case, current, &f.blockers).is_none());
        assert!(find_case_blocker("another-case", current, &f.blockers).is_none());
        assert!(find_case_blocker(case, None, &f.blockers).is_none());
    }
}
