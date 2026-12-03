//! Case-bound workflow projection and local transaction commands.
use super::{
    bounds::{AnnualScenarioInput, FirstSaleInput, ScenarioScope, build_first_sale_bounds, calculate_annual_scenarios},
    filing::build_filing_checklist,
    handoff::{build_handoff_packet, validate_handoff_return},
    memo::{FundingMemoEdition, MemoContext, ReceiptedBlocker, find_case_blocker, revise_funding_memo},
    queue::{IssueSchedule, ReviewCase, ReviewOverride, ReviewPeriod, build_review_queue, reorder_review_queue},
    search::read_search_record,
    spec::{Binding, Scope, SpecScope, Presentation, bind_artifact, bind_spec, project_artifact, project_sealed_spec},
};
use crate::{Result, research::{self, BindingState, Field, Label, Pane, Scalar}};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{collections::{BTreeMap, BTreeSet}, path::Path};

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Query {
    pub case_id: String,
    pub as_of: Option<String>,
    pub period: Option<ReviewPeriod>,
    schedule: Option<SchedulePlan>,
    filing_plan: Option<FilingPlan>,
    pub memo_version: Option<u32>,
}

#[derive(Deserialize)]
struct SchedulePlan {
    binding: Binding,
    issues: Vec<IssueSchedule>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct FilingPlan {
    binding: Binding,
    due_dates: BTreeMap<String, String>,
}

#[derive(Default, Deserialize, Serialize)]
#[serde(default)]
pub struct Records {
    returns: Vec<Value>,
    overrides: BTreeMap<String, Vec<ReviewOverride>>,
    annual: Option<Value>,
    memos: Vec<FundingMemoEdition>,
}

#[derive(Deserialize)]
#[serde(tag = "action", content = "payload")]
pub enum Action {
    #[serde(rename = "workflowReturn")]
    Return(Value),
    #[serde(rename = "workflowReorder")]
    Reorder(Value),
    #[serde(rename = "workflowAnnual")]
    Annual(Value),
    #[serde(rename = "workflowReferral")]
    Referral(Value),
    #[serde(rename = "workflowMemo")]
    Memo(Value),
}

pub fn run(
    dir: &Path, pin: &str, base: &str, edition_as_of: &str, query: &Query, records: Records,
    action: Option<Action>, now: &str,
) -> Result<Value> {
    let pane = research::read_case(dir, pin, base, query.as_of.as_deref().unwrap_or(edition_as_of), &query.case_id);
    let is_action = action.is_some();
    project(pane, pin, query, records, action, now).or_else(|error| {
        if is_action { Ok(json!({"ok":false,"code":"INVALID_WORKFLOW_REQUEST"})) } else { Err(error) }
    })
}

fn fail(code: impl Serialize) -> Value {
    json!({"ok":false,"code":code})
}

fn artifact(id: String, binding: Binding, state: &str, value: &impl Serialize, current: &Binding) -> Result<Value> {
    let record = bind_artifact(&binding, id, state.to_owned(), value)?;
    Ok(serde_json::to_value(project_artifact(&record, Some(current)))?)
}

fn revise(payload: Value, context: &MemoContext<'_>, memos: &mut Vec<FundingMemoEdition>) -> Result<Value> {
    let previous = memos.last().map(serde_json::to_value).transpose()?;
    let previous = previous.map(serde_json::from_value).transpose()?;
    let result = revise_funding_memo(&serde_json::from_value(payload)?, context, previous);
    let data = serde_json::to_value(&result)?;
    if result.status != "UNCHANGED" {
        memos.extend(result.edition);
    }
    Ok(data)
}

fn project(pane: Pane, pin: &str, query: &Query, mut records: Records, action: Option<Action>, now: &str) -> Result<Value> {
    let Some(source) = pane.header.as_ref().filter(|source| query.case_id == "WF005"
        && source.binding.case_id == query.case_id && pane.binding_state == BindingState::Current
        && source.jurisdiction.as_deref() == Some("TH") && source.channel.is_some())
    else {
        return Ok(if action.is_some() { fail("WORKFLOW_UNAVAILABLE") } else { Value::Null });
    };
    let traces: BTreeMap<_, _> = pane.traces.iter().filter(|trace| trace.source.is_some() && trace.receipt.is_some())
        .map(|trace| (trace.id.as_str(), trace)).collect();
    let fields: BTreeMap<_, _> = pane.fields.iter()
        .filter(|field| field.id.starts_with("wf005.") && traces.contains_key(field.trace_id.as_str()))
        .map(|field| (field.id.as_str(), field)).collect();
    let spec_value = |id: &str| match fields.get(id).and_then(|field| field.value.as_ref()) {
        Some(Scalar::Text(value)) => Some(value.clone()),
        _ => None,
    };
    let source_binding: Binding = serde_json::from_value(serde_json::to_value(&source.binding)?)?;
    let spec = project_sealed_spec(source_binding.spec.clone(), SpecScope {
        scope: Scope {
            jurisdiction: source.jurisdiction.clone(), channel: source.channel.clone(), cutoff: Some(source.cutoff.clone()),
            presentation: Presentation { ingredient: spec_value("wf005.spec.ingredient"),
                strength: spec_value("wf005.spec.strength"), dosage_form: spec_value("wf005.spec.dosage_form"),
                route: spec_value("wf005.spec.route") },
        }, owners: BTreeMap::new(),
    })?;
    let search_field = fields.get("wf005.search.live_count");
    let search_trace = search_field.and_then(|field| traces.get(field.trace_id.as_str()).copied());
    let search_records = match (search_field, search_trace) {
        (Some(field), Some(trace)) if field.original_state.as_deref() == Some("NOT_RUN") => {
            json!([{"caseId":query.case_id,"rows":[{
                "id":field.id,"sourceId":trace.source.as_ref().map(|item| &item.id),"market":"TH","state":"NOT_RUN_QUERY",
                "corpusSnapshot":null,"coverageEnd":null,"executedOn":null,"queryTerms":null,"filters":null,"indexEdition":null,
                "depth":null,"hitCount":null,"hitUnit":null,"reason":field.reason,"traceIds":[trace.id]
            }]}])
        }
        _ => json!([]),
    };
    let scopes: Vec<_> = ["sale", "filing"].into_iter().map(|activity| json!({"jurisdiction":"TH","activity":activity,
        "specFields":["presentation.ingredient","presentation.strength","presentation.dosageForm","presentation.route"],
        "candidates":[]})).collect();
    let handoff = build_handoff_packet(serde_json::from_value(json!({"spec":spec.reference,
        "evidenceSha256":pin,"asOf":source.cutoff,"scopes":scopes}))?, &spec, &search_records)
        .ok_or("Invalid workflow packet")?;
    let binding = &handoff.binding;
    let header = bind_spec(&spec, binding).ok_or("Invalid workflow binding")?;
    let deadlines = BTreeMap::new();
    let due_dates = query.filing_plan.as_ref().filter(|plan| &plan.binding == binding).map_or(&deadlines, |plan| &plan.due_dates);
    let filing = build_filing_checklist(Some(binding), Some(&header), due_dates);
    let first_sale = json!({"binding":binding,"horizonEnd":"2031-12-31","dependencies":{}});
    let schedules = query.schedule.as_ref().filter(|plan| &plan.binding == binding).map_or(&[][..], |plan| plan.issues.as_slice());
    let cases = [ReviewCase { packet: &handoff, current_binding: Some(binding), schedules }];
    let history = query.period.as_ref().and_then(|period| records.overrides.get(&period.id)).map_or(&[][..], Vec::as_slice);
    let queue = query.period.as_ref().and_then(|period| build_review_queue(period, &cases, history).ok());
    let scope: ScenarioScope = serde_json::from_value(json!({"startYear":2027,"quantityUnit":"tablet","currency":"THB"}))?;
    let market: Vec<_> = (2027..2032).filter_map(|year| {
        let field = fields.get(format!("wf005.forecast.{year}.point").as_str())?;
        let trace = traces.get(field.trace_id.as_str())?;
        let origin = trace.source.as_ref()?;
        match &field.value {
            Some(Scalar::Number(quantity)) if field.label == Label::Scenario => Some(json!({
                "year":year,"quantity":quantity,"quantityUnit":"tablet","label":"forecast",
                "source":{"owner":origin.issuer,"version":origin.edition,"traceId":trace.id,"availableOn":source.cutoff}
            })),
            _ => None,
        }
    }).collect();
    let annual_input = |mut input: Value| -> Result<AnnualScenarioInput> {
        input.as_object_mut().ok_or("Invalid annual input")?.insert("market".into(), json!(market));
        Ok(serde_json::from_value(input)?)
    };
    let annual = records.annual.clone().map(annual_input).transpose()?;
    let annual = annual.filter(|input| &input.binding == binding);
    let blockers: Vec<ReceiptedBlocker> = search_trace.and_then(|trace| trace.receipt.as_ref().map(|receipt| json!({
        "binding":binding,"id":trace.id,"traceId":trace.id,"receiptId":receipt.id,
        "summary":{"en":"Live patent and register searches were unrun.","th":"ยังไม่ได้ค้นสิทธิบัตรและทะเบียนจริง"},
        "nextQuestion":{"en":"Which dated search protocol and register should cover this case?",
            "th":"กรณีนี้ควรใช้แผนค้นฉบับใดและตรวจทะเบียนใด"},
        "owner":"FTO_EVALUATOR","dueDate":null
    }))).map(serde_json::from_value).transpose()?.into_iter().collect();
    let published: Vec<&Field> = pane.fields.iter().filter(|field| fields.contains_key(field.id.as_str()) &&
        (field.id.starts_with("wf005.scenario.") || field.id.starts_with("wf005.forecast."))).collect();
    let case_traces: Vec<_> = pane.fields.iter().filter(|field| fields.contains_key(field.id.as_str()))
        .filter_map(|field| traces.get(field.trace_id.as_str())).collect();
    let Some(action) = action else {
        let memo = records.memos.last().map(|memo| artifact(memo.version.to_string(), memo.binding.clone(), "SAVED", memo, binding))
            .transpose()?;
        let returns = records.returns.iter().map(|record| artifact(
            format!("{}/{}", record["reviewerId"].as_str().unwrap_or(""), record["reviewedOn"].as_str().unwrap_or("")),
            serde_json::from_value(record["binding"].clone())?, "SUBMITTED", record, binding,
        )).collect::<Result<Vec<_>>>()?;
        let versions: Vec<_> = records.memos.iter().map(|memo| json!({"binding":memo.binding,"version":memo.version,"document":memo.document})).collect();
        let historical = query.memo_version.and_then(|version| records.memos.iter().find(|memo| memo.version == version));
        let first_sale: FirstSaleInput = serde_json::from_value(first_sale)?;
        return Ok(json!({
            "provenance":"SIMULATION","header":header,"sourceBinding":source_binding,"missingOwners":source.missing_owners,
            "search":read_search_record(&search_records, &query.case_id),"handoff":handoff,"filing":filing,"queue":queue,
            "bounds":build_first_sale_bounds(&first_sale,Some(&header),Some(&filing),Some(&handoff)),
            "annual":annual.as_ref().map(|input| calculate_annual_scenarios(input,&scope,Some(&header))),
            "publishedScenarios":published,"blocker":find_case_blocker(&query.case_id,Some(binding),&blockers),
            "memo":memo,"memoVersions":versions,"historicalMemo":historical,"returns":returns,"traces":case_traces
        }));
    };
    let today = now.get(..10).ok_or("Missing local date")?;
    let context = MemoContext { current: Some(&header), handoff: Some(&handoff), filing: Some(&filing),
        queue: queue.as_ref(), blockers: &blockers };
    let data = match action {
        Action::Return(payload) => {
            let result = validate_handoff_return(&payload, &handoff, Some(binding));
            if !result.accepted { return Ok(fail(result.reason)); }
            if payload["reviewedOn"].as_str().is_some_and(|day| day > today) { return Ok(fail("FUTURE_RETURN")); }
            records.returns.push(payload);
            json!(result)
        }
        Action::Reorder(mut payload) => {
            let Some(period) = &query.period else { return Ok(fail("MISSING_PERIOD")); };
            payload.as_object_mut().ok_or("Invalid queue override")?.insert("at".into(), json!(now));
            match reorder_review_queue(period, &cases, history, serde_json::from_value(payload)?) {
                Ok(result) => {
                    records.overrides.insert(period.id.clone(), result.override_history.clone());
                    json!(result)
                }
                Err(reason) => return Ok(fail(reason)),
            }
        }
        Action::Annual(mut payload) => {
            let expected = payload.as_object_mut().ok_or("Invalid annual input")?.remove("expectedMemoVersion")
                .ok_or("Missing memo version")?;
            if expected != json!(records.memos.last().map(|memo| memo.version)) { return Ok(fail("HISTORY_CONFLICT")); }
            let assumptions = payload["assumptions"].as_array().ok_or("Missing annual assumptions")?;
            if !assumptions.iter().all(|assumption| {
                let reference = &assumption["source"];
                let trace_id = reference["traceId"].as_str().unwrap_or_default();
                reference["availableOn"] == source.cutoff && trace_id.starts_with("wf005.scenario.")
                    && fields.contains_key(trace_id) && traces.get(trace_id).and_then(|trace| trace.source.as_ref())
                        .is_some_and(|origin| reference["version"] == origin.edition && reference["owner"] == origin.issuer)
            }) { return Ok(fail("UNADMITTED_ASSUMPTION_SOURCE")); }
            let input = annual_input(payload.clone())?;
            let mut result = serde_json::to_value(calculate_annual_scenarios(&input, &scope, Some(&header)))?;
            if result["ok"] != true { return Ok(fail(result["error"]["code"].clone())); }
            if let Some(previous) = records.memos.last() {
                let mut annual_value = payload.clone();
                annual_value["market"] = json!(market);
                let revised = revise(json!({
                    "binding":payload["binding"],"issuedOn":today,"expectedVersion":expected,
                    "decision":previous.content["decision"],"threshold":previous.content["threshold"],
                    "reopeningTrigger":previous.content["reopeningTrigger"],"firstSale":first_sale,
                    "annual":{"input":annual_value,"scope":scope}
                }), &context, &mut records.memos)?;
                if revised["edition"].is_null() { return Ok(fail(revised["status"].clone())); }
            }
            records.annual = Some(payload);
            result["provenance"] = json!("SIMULATION");
            result
        }
        Action::Referral(payload) => {
            let candidate: Binding = serde_json::from_value(payload["binding"].clone())?;
            if &candidate != binding { return Ok(fail("STALE_BINDING")); }
            let ids: Vec<String> = serde_json::from_value(payload["taskIds"].clone())?;
            let unique: BTreeSet<_> = ids.iter().collect();
            let filing = serde_json::to_value(&filing)?;
            let Some(tasks) = filing["checklist"]["tasks"].as_array() else { return Ok(fail("STALE_BINDING")); };
            let tasks: Vec<_> = tasks.iter().filter(|task| ids.iter().any(|id| task["id"] == *id)).collect();
            if tasks.is_empty() || tasks.len() != unique.len() || unique.len() != ids.len() {
                return Ok(fail("INVALID_TASKS"));
            }
            let lookup_ids: BTreeSet<_> = tasks.iter().filter_map(|task| task["lookupIds"].as_array())
                .flatten().filter_map(Value::as_str).collect();
            let lookups: Vec<_> = filing["checklist"]["lookups"].as_array().into_iter().flatten()
                .filter(|lookup| lookup["id"].as_str().is_some_and(|id| lookup_ids.contains(id))).collect();
            let issues: Vec<_> = handoff.body.issues.iter().filter(|issue| issue["activity"] == "filing").collect();
            json!({"provenance":"SIMULATION","binding":binding,"tasks":tasks,"issues":issues,"lookups":lookups})
        }
        Action::Memo(mut payload) => {
            if payload["issuedOn"].as_str().is_some_and(|day| day > today) { return Ok(fail("FUTURE_MEMO")); }
            let member = payload.as_object_mut().ok_or("Invalid memo")?;
            member.insert("firstSale".into(), first_sale);
            let mut annual_value = serde_json::to_value(&records.annual)?;
            if annual.is_some() {
                annual_value["market"] = json!(market);
            }
            member.insert("annual".into(), if annual.is_some() { json!({"input":annual_value,"scope":scope}) } else { Value::Null });
            let data = revise(payload, &context, &mut records.memos)?;
            if data["edition"].is_null() { return Ok(fail(data["status"].clone())); }
            data
        }
    };
    Ok(json!({"ok":true,"data":data,"records":records}))
}
