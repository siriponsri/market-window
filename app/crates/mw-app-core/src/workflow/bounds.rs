//! Conditional Thai first-sale dates and five-year commercial scenario arithmetic.
use super::{
    filing::{FilingChecklistView, FilingState},
    handoff::HandoffPacket,
    spec::{Binding, BindingState, SpecHeader, binding_state},
};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashMap, HashSet};

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatedSource {
    pub owner: String,
    pub version: String,
    pub available_on: String,
    pub trace_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Milestone {
    pub binding: Binding,
    pub basis: String,
    pub status: String,
    pub date: String,
    pub label: String,
    pub source: DatedSource,
    pub related_id: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FirstSaleInput {
    pub binding: Binding,
    pub horizon_end: String,
    pub dependencies: BTreeMap<String, BTreeMap<String, Option<Milestone>>>,
}

struct Gate {
    kind: &'static str,
    basis: &'static str,
    owner: &'static str,
    task_id: Option<&'static str>,
}

const GATES: [Gate; 5] = [
    Gate { kind: "be", basis: "BE_STUDY", owner: "BE", task_id: Some("be-schedule") },
    Gate { kind: "filing", basis: "FILING_APPROVAL", owner: "RA", task_id: Some("filing-path") },
    Gate { kind: "supply", basis: "SUPPLY_READINESS", owner: "SUPPLY", task_id: None },
    Gate { kind: "tender", basis: "TENDER_OPPORTUNITY", owner: "PROCUREMENT", task_id: None },
    Gate { kind: "legal", basis: "COUNSEL_PLANNING_NOTE", owner: "COUNSEL", task_id: None },
];
const TENDER_INDEX: usize = 3;
const SALE_ISSUE_ID: &str = "TH/sale";

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Dependency {
    pub kind: &'static str,
    pub owner: String,
    pub related_id: Option<&'static str>,
    pub date: Option<String>,
    pub label: Option<String>,
    pub source: Option<DatedSource>,
    pub reason: Option<&'static str>,
}

impl Dependency {
    fn withhold(&mut self, reason: &'static str) {
        self.date = None;
        self.label = None;
        self.source = None;
        self.reason = Some(reason);
    }
}

#[derive(Debug, Serialize)]
pub struct FirstSaleBound {
    pub kind: &'static str,
    pub state: &'static str,
    pub label: &'static str,
    pub date: Option<String>,
    pub dependencies: Vec<Dependency>,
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

fn valid_source(source: &DatedSource, cutoff: &str) -> bool {
    text(&source.owner) && text(&source.version) && text(&source.trace_id)
        && day(&source.available_on) && source.available_on.as_str() <= cutoff
}

/// Project evidence-backed Thai tender opportunities within the selected case's planning horizon.
pub fn build_first_sale_bounds(
    input: &FirstSaleInput,
    current: Option<&SpecHeader>,
    filing: Option<&FilingChecklistView<'_>>,
    handoff: Option<&HandoffPacket>,
) -> Vec<FirstSaleBound> {
    let current_binding = current.map(|header| &header.binding);
    let scope = current.map(|header| &header.display.scope);
    let cutoff = scope.and_then(|scope| scope.cutoff.as_deref()).unwrap_or("");
    let global_reason = if binding_state(Some(&input.binding), current_binding) != BindingState::Current {
        Some("STALE_BINDING")
    } else if !scope.is_some_and(|scope| scope.jurisdiction.as_deref() == Some("TH")
        && scope.channel.as_deref().is_some_and(text))
        || !day(cutoff) || current.is_some_and(|header| !header.display.missing_owners.is_empty())
    {
        Some("SPEC_SCOPE_UNAVAILABLE")
    } else if !day(&input.horizon_end) || input.horizon_end.as_str() < cutoff {
        Some("INVALID_HORIZON")
    } else {
        None
    };
    let checklist = filing.filter(|view| matches!(view.state, FilingState::Current))
        .and_then(|view| view.checklist.as_ref())
        .filter(|checklist| binding_state(Some(&checklist.header.binding), current_binding) == BindingState::Current);
    let sale_issue = handoff.is_some_and(|packet| {
        binding_state(Some(&packet.binding), current_binding) == BindingState::Current
            && day(&packet.body.as_of) && packet.body.as_of.as_str() <= cutoff
            && packet.body.issues.iter().any(|issue| issue["issueId"] == SALE_ISSUE_ID
                && issue["jurisdiction"] == "TH" && issue["activity"] == "sale")
    });

    let dependency = |gate: &Gate, record: Option<&Milestone>| {
        let task = gate.task_id.and_then(|id| checklist?.tasks.iter().find(|task| task.id == id));
        let owner = task.map_or(gate.owner, |task| task.owner);
        let related_id = if gate.kind == "legal" { Some(SALE_ISSUE_ID) } else { gate.task_id };
        let unknown = |reason| Dependency {
            kind: gate.kind, owner: owner.to_owned(), related_id, date: None,
            label: None, source: None, reason: Some(reason),
        };
        if let Some(reason) = global_reason {
            return unknown(reason);
        }
        if gate.task_id.is_some() && task.is_none() {
            return unknown("FILING_CONTEXT_UNAVAILABLE");
        }
        if gate.kind == "legal" && !sale_issue {
            return unknown("HANDOFF_CONTEXT_UNAVAILABLE");
        }
        let Some(record) = record else { return unknown("MISSING_INPUT") };
        if binding_state(Some(&record.binding), current_binding) != BindingState::Current {
            return unknown("STALE_BINDING");
        }
        if record.basis != gate.basis || record.status != "SUPPORTED" || record.related_id.as_deref() != related_id
            || !matches!(record.label.as_str(), "observed" | "assumption")
            || !valid_source(&record.source, cutoff) || !day(&record.date)
            || (record.label == "observed" && record.date > record.source.available_on)
        {
            return unknown("INVALID_INPUT");
        }
        if record.date > input.horizon_end || (gate.kind == "tender" && record.date.as_str() < cutoff) {
            return unknown("OUTSIDE_HORIZON");
        }
        Dependency {
            kind: gate.kind, owner: record.source.owner.clone(), related_id,
            date: Some(record.date.clone()), label: Some(record.label.clone()),
            source: Some(record.source.clone()), reason: None,
        }
    };

    let mut earlier = None;
    ["earliest", "later"].into_iter().map(|kind| {
        let records = input.dependencies.get(kind);
        let mut dependencies: Vec<_> = GATES.iter()
            .map(|gate| dependency(gate, records.and_then(|rows| rows.get(gate.kind)?.as_ref())))
            .collect();
        let date = dependencies[TENDER_INDEX].date.clone();
        if let Some(tender) = &date {
            if dependencies.iter().any(|item| item.date.as_ref().is_some_and(|date| date > tender)) {
                dependencies[TENDER_INDEX].withhold("TENDER_BEFORE_READINESS");
            } else if kind == "later" && earlier.as_ref().is_some_and(|earlier| tender < earlier) {
                dependencies[TENDER_INDEX].withhold("REVERSED_BOUNDS");
            }
        }
        let date = date.filter(|_| dependencies.iter().all(|item| item.date.is_some()));
        if kind == "earliest" {
            earlier = date.clone();
        }
        FirstSaleBound {
            kind, state: if date.is_some() { "CONDITIONAL" } else { "UNKNOWN" },
            label: "scenario", date, dependencies,
        }
    }).collect()
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScenarioScope {
    pub start_year: i32,
    pub quantity_unit: String,
    pub currency: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct NamedScenario {
    pub id: String,
    pub name: String,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnnualQuantity {
    pub year: i32,
    pub quantity: f64,
    pub quantity_unit: String,
    pub label: String,
    pub source: DatedSource,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnnualAssumption {
    pub scenario_id: String,
    pub year: i32,
    pub quantity_unit: String,
    pub currency: String,
    pub share: f64,
    pub share_basis: String,
    pub available_fraction: f64,
    pub market_price: f64,
    pub net_price: f64,
    pub variable_unit_cogs: Option<f64>,
    pub allocated_fixed_cogs: f64,
    pub unit_cost_includes_fixed: bool,
    pub label: String,
    pub source: DatedSource,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AnnualScenarioInput {
    pub binding: Binding,
    pub scenarios: Vec<NamedScenario>,
    pub market: Vec<AnnualQuantity>,
    pub assumptions: Vec<AnnualAssumption>,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnnualEconomics {
    pub label: String,
    pub market_value: f64,
    pub company_quantity: f64,
    pub demand_share: Option<f64>,
    pub revenue: f64,
    pub cogs: Option<f64>,
    pub gross_profit: Option<f64>,
    pub gross_margin: Option<f64>,
    pub cogs_reason: Option<String>,
    pub gross_margin_reason: Option<String>,
}

impl AnnualEconomics {
    fn values(&self) -> [Option<f64>; 7] {
        [Some(self.market_value), Some(self.company_quantity), self.demand_share,
            Some(self.revenue), self.cogs, self.gross_profit, self.gross_margin]
    }
}

#[derive(Debug, Serialize)]
pub struct AnnualRow<'a> {
    pub market: &'a AnnualQuantity,
    pub assumption: &'a AnnualAssumption,
    pub economics: AnnualEconomics,
}

#[derive(Debug, Serialize)]
pub struct ScenarioData<'a> {
    pub binding: &'a Binding,
    pub scope: &'a ScenarioScope,
    pub scenarios: &'a [NamedScenario],
    pub rows: Vec<AnnualRow<'a>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScenarioError<'a> {
    pub code: &'static str,
    pub owner: &'static str,
    pub scenario_id: Option<&'a str>,
    pub year: Option<i32>,
}

#[derive(Debug, Serialize)]
#[serde(untagged)]
pub enum AnnualScenarioResult<'a> {
    Success { ok: bool, data: ScenarioData<'a> },
    Failure { ok: bool, error: ScenarioError<'a> },
}

fn nonnegative(value: f64) -> bool {
    value.is_finite() && value >= 0.0
}

fn fraction(value: f64) -> bool {
    (0.0..=1.0).contains(&value)
}

fn safe_id(id: &str) -> bool {
    !id.is_empty() && id.len() <= 80 && id.bytes().all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
}

fn economics(quantity: f64, row: &AnnualAssumption) -> AnnualEconomics {
    let company_quantity = quantity * row.share * row.available_fraction;
    let revenue = company_quantity * row.net_price;
    let cogs = row.variable_unit_cogs.map(|cost| company_quantity * cost + row.allocated_fixed_cogs);
    let gross_profit = cogs.map(|cost| revenue - cost);
    let cogs_reason = cogs.is_none().then(|| "MISSING_VARIABLE_UNIT_COGS".to_owned());
    AnnualEconomics {
        label: "simulated".to_owned(), market_value: quantity * row.market_price, company_quantity,
        demand_share: (quantity > 0.0).then(|| row.share * row.available_fraction), revenue, cogs, gross_profit,
        gross_margin: gross_profit.filter(|_| revenue != 0.0).map(|profit| profit / revenue),
        gross_margin_reason: if revenue == 0.0 { Some("ZERO_REVENUE".to_owned()) } else { cogs_reason.clone() },
        cogs_reason,
    }
}

/// Compare reported economics with recomputed values using the lane's frozen tolerance.
pub fn annual_economics_match(expected: &AnnualEconomics, reported: &AnnualEconomics) -> bool {
    reported.label == expected.label && reported.cogs_reason == expected.cogs_reason
        && reported.gross_margin_reason == expected.gross_margin_reason
        && expected.values().into_iter().zip(reported.values()).all(|(left, right)| match (left, right) {
            (None, None) => true,
            (Some(left), Some(right)) => left.is_finite() && right.is_finite()
                && (left - right).abs() <= 1e-6_f64.max(1e-9 * left.abs().max(right.abs())),
            _ => false,
        })
}

/// Compute five annual rows per declared scenario against one prescribed quantity and currency scope.
pub fn calculate_annual_scenarios<'a>(
    input: &'a AnnualScenarioInput, scope: &'a ScenarioScope, current: Option<&SpecHeader>,
) -> AnnualScenarioResult<'a> {
    let fail = |code, owner, scenario_id, year| AnnualScenarioResult::Failure {
        ok: false, error: ScenarioError { code, owner, scenario_id, year },
    };
    if binding_state(Some(&input.binding), current.map(|header| &header.binding)) != BindingState::Current {
        return fail("STALE_BINDING", "RD/RA", None, None);
    }
    let Some(cutoff) = current.and_then(|header| header.display.scope.cutoff.as_deref()).filter(|date| day(date)) else {
        return fail("MISSING_CUTOFF", "RD/RA", None, None);
    };
    if !(1..=9995).contains(&scope.start_year) || !text(&scope.quantity_unit)
        || scope.currency.len() != 3 || !scope.currency.bytes().all(|b| b.is_ascii_uppercase())
    {
        return fail("INVALID_SCOPE", "BD", None, None);
    }
    let years = scope.start_year..scope.start_year + 5;
    let mut scenario_ids = HashSet::new();
    let mut names = HashSet::new();
    if input.scenarios.len() < 3 || input.scenarios.iter().any(|scenario| !safe_id(&scenario.id) || !text(&scenario.name)
        || !scenario_ids.insert(scenario.id.as_str()) || !names.insert(scenario.name.as_str()))
    {
        return fail("INVALID_SCENARIO", "BD", None, None);
    }

    let mut market = HashMap::new();
    for row in &input.market {
        let year = Some(row.year);
        if !years.contains(&row.year) || !nonnegative(row.quantity)
            || !matches!(row.label.as_str(), "observed" | "forecast") || !valid_source(&row.source, cutoff)
        {
            return fail("INVALID_QUANTITY", "DATA_OWNER", None, year);
        }
        if row.quantity_unit != scope.quantity_unit {
            return fail("UNIT_MISMATCH", "DATA_OWNER", None, year);
        }
        if market.insert(row.year, row).is_some() {
            return fail("DUPLICATE_QUANTITY", "DATA_OWNER", None, year);
        }
    }
    for year in years.clone() {
        if !market.contains_key(&year) {
            return fail("MISSING_QUANTITY", "DATA_OWNER", None, Some(year));
        }
    }

    let mut assumptions = HashMap::new();
    for row in &input.assumptions {
        let id = row.scenario_id.as_str();
        let year = Some(row.year);
        if !scenario_ids.contains(id) || !years.contains(&row.year) || !valid_source(&row.source, cutoff)
            || row.label != "assumption" || !fraction(row.share) || !fraction(row.available_fraction)
            || ![row.market_price, row.net_price, row.allocated_fixed_cogs].into_iter().all(nonnegative)
            || row.variable_unit_cogs.is_some_and(|value| !nonnegative(value))
        {
            return fail("INVALID_ASSUMPTION", "BD", text(id).then_some(id), year);
        }
        if row.quantity_unit != scope.quantity_unit {
            return fail("UNIT_MISMATCH", "BD", Some(id), year);
        }
        if row.currency != scope.currency {
            return fail("CURRENCY_MISMATCH", "BD", Some(id), year);
        }
        if row.share_basis != "AVAILABLE_PERIOD" && !(row.share_basis == "ANNUAL_EFFECTIVE" && row.available_fraction == 1.0) {
            return fail("INVALID_SHARE_BASIS", "BD", Some(id), year);
        }
        if row.unit_cost_includes_fixed && row.allocated_fixed_cogs != 0.0 {
            return fail("DOUBLE_COUNTED_FIXED_COST", "BD", Some(id), year);
        }
        if assumptions.insert((id, row.year), row).is_some() {
            return fail("DUPLICATE_ASSUMPTION", "BD", Some(id), year);
        }
    }

    let mut rows = Vec::new();
    for scenario in &input.scenarios {
        let id = scenario.id.as_str();
        for year in years.clone() {
            let Some(&assumption) = assumptions.get(&(id, year)) else {
                return fail("MISSING_ASSUMPTION", "BD", Some(id), Some(year));
            };
            let quantity = market[&year];
            let economics = economics(quantity.quantity, assumption);
            if !economics.values().into_iter().flatten().all(f64::is_finite) {
                return fail("NONFINITE_ECONOMICS", "BD", Some(id), Some(year));
            }
            rows.push(AnnualRow { market: quantity, assumption, economics });
        }
    }
    AnnualScenarioResult::Success { ok: true, data: ScenarioData {
        binding: &input.binding, scope, scenarios: &input.scenarios, rows,
    } }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workflow::{filing::build_filing_checklist, handoff::build_handoff_packet, spec::{bind_spec, seal_spec}};
    use serde_json::{Value, json};

    fn fixture() -> (Value, SpecHeader, HandoffPacket) {
        let mut fixture: Value = serde_json::from_str(include_str!("../../../../tests/workflow/bounds/cases.fixture.json")).unwrap();
        let spec = seal_spec(serde_json::from_value(fixture["spec"].clone()).unwrap()).unwrap();
        fixture["handoff"]["spec"] = json!(spec.reference);
        let packet = build_handoff_packet(serde_json::from_value(fixture["handoff"].clone()).unwrap(), &spec, &Value::Null).unwrap();
        let current = bind_spec(&spec, &packet.binding).unwrap();
        fixture["firstSale"]["binding"] = json!(packet.binding);
        fixture["annual"]["binding"] = json!(packet.binding);
        for name in ["earliest", "later"] {
            for milestone in fixture["firstSale"]["dependencies"][name].as_object_mut().unwrap().values_mut() {
                milestone["binding"] = json!(packet.binding);
            }
        }
        (fixture, current, packet)
    }

    fn project(input: &Value, current: &SpecHeader, packet: Option<&HandoffPacket>) -> Vec<FirstSaleBound> {
        let input = serde_json::from_value(input.clone()).unwrap();
        let due_dates = BTreeMap::from([("be-schedule".into(), "2028-01-01".into()), ("filing-path".into(), "2028-01-02".into())]);
        let filing = build_filing_checklist(Some(&current.binding), Some(current), &due_dates);
        build_first_sale_bounds(&input, Some(current), Some(&filing), packet)
    }

    #[test]
    fn conditional_bounds_require_all_five_dated_dependencies() {
        let (fixture, current, packet) = fixture();
        let result = project(&fixture["firstSale"], &current, Some(&packet));
        for (index, bound) in result.iter().enumerate() {
            assert_eq!(bound.date.as_deref(), fixture["expectedBounds"][index].as_str());
            assert_eq!((bound.state, bound.label), ("CONDITIONAL", "scenario"));
            assert_eq!(bound.dependencies.len(), 5);
            for (dependency, gate) in bound.dependencies.iter().zip(&GATES) {
                let original = &fixture["firstSale"]["dependencies"][bound.kind][gate.kind];
                assert_eq!((dependency.kind, dependency.owner.as_str()), (gate.kind, gate.owner));
                assert_eq!(dependency.related_id, original["relatedId"].as_str());
                assert_eq!(dependency.date.as_deref(), original["date"].as_str());
                assert_eq!(dependency.label.as_deref(), original["label"].as_str());
                assert_eq!(json!(dependency.source), original["source"]);
                assert_eq!(dependency.reason, None);
            }
        }
    }

    #[test]
    fn removing_or_invalidating_each_gate_only_withholds_its_bound() {
        let (fixture, current, packet) = fixture();
        for (index, gate) in GATES.iter().enumerate() {
            let mut input = fixture["firstSale"].clone();
            input["dependencies"]["earliest"].as_object_mut().unwrap().remove(gate.kind);
            let result = project(&input, &current, Some(&packet));
            assert_eq!((result[0].date.as_deref(), result[0].state), (None, "UNKNOWN"));
            assert_eq!(result[1].date.as_deref(), fixture["expectedBounds"][1].as_str());
            let missing = &result[0].dependencies[index];
            assert_eq!((missing.owner.as_str(), missing.reason), (gate.owner, Some("MISSING_INPUT")));
            input["dependencies"]["later"][gate.kind]["status"] = json!("INVALIDATED");
            let invalidated = project(&input, &current, Some(&packet));
            assert_eq!((invalidated[1].date.as_deref(), invalidated[1].state), (None, "UNKNOWN"));
            assert_eq!(invalidated[1].dependencies[index].reason, Some("INVALID_INPUT"));
        }
    }

    #[test]
    fn stale_bindings_and_unavailable_context_never_supply_milestones() {
        let (fixture, current, packet) = fixture();
        let input = serde_json::from_value(fixture["firstSale"].clone()).unwrap();
        let result = build_first_sale_bounds(&input, Some(&current), None, None);
        assert_eq!(result[0].dependencies.iter().map(|d| d.reason).collect::<Vec<_>>(),
            [Some("FILING_CONTEXT_UNAVAILABLE"), Some("FILING_CONTEXT_UNAVAILABLE"), None, None, Some("HANDOFF_CONTEXT_UNAVAILABLE")]);
        let mut stale = current.clone();
        stale.binding.packet_sha256 = "b".repeat(64);
        let result = project(&fixture["firstSale"], &stale, Some(&packet));
        assert!(result.iter().all(|bound| bound.date.is_none()
            && bound.dependencies.iter().all(|dependency| dependency.reason == Some("STALE_BINDING"))));
    }

    #[test]
    fn rejects_proxy_dates_future_evidence_and_outside_tenders() {
        let (fixture, current, packet) = fixture();
        let mut input = fixture["firstSale"].clone();
        let early = &mut input["dependencies"]["earliest"];
        early["be"]["source"]["availableOn"] = json!("2028-01-01");
        early["filing"]["basis"] = json!("FOREIGN_APPROVAL");
        early["supply"]["binding"]["packetSha256"] = json!("b".repeat(64));
        early["tender"]["date"] = json!("2027-12-30");
        early["legal"]["basis"] = json!("LISTED_EXPIRY");
        input["dependencies"]["later"]["tender"]["date"] = json!("2030-01-02");
        let result = project(&input, &current, Some(&packet));
        assert_eq!(result[0].dependencies.iter().map(|d| d.reason).collect::<Vec<_>>(),
            [Some("INVALID_INPUT"), Some("INVALID_INPUT"), Some("STALE_BINDING"), Some("OUTSIDE_HORIZON"), Some("INVALID_INPUT")]);
        assert_eq!(result[1].dependencies[TENDER_INDEX].reason, Some("OUTSIDE_HORIZON"));
    }

    #[test]
    fn requires_feasible_tender_and_ordered_bounds() {
        let (fixture, current, packet) = fixture();
        let mut input = fixture["firstSale"].clone();
        input["dependencies"]["earliest"]["supply"]["date"] = json!("2028-07-02");
        let result = project(&input, &current, Some(&packet));
        assert_eq!(result[0].dependencies[TENDER_INDEX].reason, Some("TENDER_BEFORE_READINESS"));
        input["dependencies"]["earliest"] = fixture["firstSale"]["dependencies"]["later"].clone();
        input["dependencies"]["later"] = fixture["firstSale"]["dependencies"]["earliest"].clone();
        let result = project(&input, &current, Some(&packet));
        assert_eq!(result[1].dependencies[TENDER_INDEX].reason, Some("REVERSED_BOUNDS"));
    }

    fn scenario_data<'a>(input: &'a AnnualScenarioInput, scope: &'a ScenarioScope, current: &SpecHeader) -> ScenarioData<'a> {
        match calculate_annual_scenarios(input, scope, Some(current)) {
            AnnualScenarioResult::Success { ok: true, data } => data,
            error => panic!("Expected scenario rows: {error:?}"),
        }
    }

    #[test]
    fn matches_all_fifteen_fixture_rows_with_distinct_evidence_labels() {
        let (fixture, current, _) = fixture();
        let input = serde_json::from_value(fixture["annual"].clone()).unwrap();
        let scope = serde_json::from_value(fixture["scope"].clone()).unwrap();
        let actual = scenario_data(&input, &scope, &current);
        let expected = fixture["expectedEconomics"].as_array().unwrap();
        let columns = fixture["economicsColumns"].as_array().unwrap();
        assert_eq!(actual.rows.len(), 15);
        assert_eq!(actual.rows.len(), expected.len());
        for (index, (row, numbers)) in actual.rows.iter().zip(expected).enumerate() {
            assert!(std::ptr::eq(row.assumption, &input.assumptions[index]));
            assert!(std::ptr::eq(row.market, &input.market[index % 5]));
            let mut values = json!({"label": "simulated"});
            for (column, number) in columns.iter().zip(numbers.as_array().unwrap()) {
                values[column.as_str().unwrap()] = number.clone();
            }
            let expected = serde_json::from_value(values).unwrap();
            assert!(annual_economics_match(&expected, &row.economics), "row {index}: {:?}", row.economics);
        }
    }

    #[test]
    fn delay_preserves_channel_quantity_and_net_price_changes_firm_economics_only() {
        let (fixture, current, _) = fixture();
        let mut input: AnnualScenarioInput = serde_json::from_value(fixture["annual"].clone()).unwrap();
        let scope = serde_json::from_value(fixture["scope"].clone()).unwrap();
        input.assumptions[5].available_fraction = 0.0;
        input.assumptions[6].net_price = 4.0;
        let data = scenario_data(&input, &scope, &current);
        let delayed = &data.rows[5];
        assert_eq!(delayed.market.quantity, 1000.0);
        assert_eq!(delayed.economics.values(), [Some(4000.0), Some(0.0), Some(0.0), Some(0.0), Some(10.0), Some(-10.0), None]);
        assert_eq!(delayed.economics.gross_margin_reason.as_deref(), Some("ZERO_REVENUE"));
        let repriced = &data.rows[6];
        assert_eq!(repriced.assumption.market_price, 4.0);
        assert_eq!(repriced.economics.values(), [Some(4800.0), Some(240.0), Some(0.2), Some(960.0), Some(250.0), Some(710.0), Some(710.0 / 960.0)]);
    }

    #[test]
    fn rejects_bad_keys_units_currency_assumptions_and_nonfinite_arithmetic() {
        let (fixture, current, _) = fixture();
        let scope = serde_json::from_value(fixture["scope"].clone()).unwrap();
        let bad_inputs: &[(fn(&mut AnnualScenarioInput), &str)] = &[
            (|i| i.scenarios[1].id = i.scenarios[0].id.clone(), "INVALID_SCENARIO"),
            (|i| i.market.push(i.market[0].clone()), "DUPLICATE_QUANTITY"),
            (|i| { i.market.pop(); }, "MISSING_QUANTITY"),
            (|i| i.assumptions.push(i.assumptions[0].clone()), "DUPLICATE_ASSUMPTION"),
            (|i| { i.assumptions.pop(); }, "MISSING_ASSUMPTION"),
            (|i| i.market[0].quantity_unit = "pack".into(), "UNIT_MISMATCH"),
            (|i| i.assumptions[0].quantity_unit = "pack".into(), "UNIT_MISMATCH"),
            (|i| i.assumptions[0].currency = "USD".into(), "CURRENCY_MISMATCH"),
            (|i| i.assumptions[0].source.available_on = "2027-02-29".into(), "INVALID_ASSUMPTION"),
            (|i| i.assumptions[0].source.available_on = "2028-01-01".into(), "INVALID_ASSUMPTION"),
            (|i| i.market[0].label = "assumption".into(), "INVALID_QUANTITY"),
            (|i| i.assumptions[0].label = "observed".into(), "INVALID_ASSUMPTION"),
            (|i| i.market[0].quantity = f64::INFINITY, "INVALID_QUANTITY"),
            (|i| i.assumptions[0].variable_unit_cogs = Some(f64::NAN), "INVALID_ASSUMPTION"),
            (|i| i.assumptions[0].market_price = f64::MAX, "NONFINITE_ECONOMICS"),
            (|i| i.assumptions[0].unit_cost_includes_fixed = true, "DOUBLE_COUNTED_FIXED_COST"),
            (|i| i.assumptions[0].share_basis = "ANNUAL_EFFECTIVE".into(), "INVALID_SHARE_BASIS"),
        ];
        for (edit, code) in bad_inputs {
            let mut input = serde_json::from_value(fixture["annual"].clone()).unwrap();
            edit(&mut input);
            match calculate_annual_scenarios(&input, &scope, Some(&current)) {
                AnnualScenarioResult::Failure { ok: false, error } => assert_eq!(&error.code, code),
                other => panic!("Expected {code}: {other:?}"),
            }
        }
    }

    #[test]
    fn compares_relative_and_absolute_tolerance_and_preserves_null() {
        let (fixture, current, _) = fixture();
        let input = serde_json::from_value(fixture["annual"].clone()).unwrap();
        let scope = serde_json::from_value(fixture["scope"].clone()).unwrap();
        let mut expected = scenario_data(&input, &scope, &current).rows.remove(0).economics;
        expected.market_value = 1e9;
        let mut reported: AnnualEconomics = serde_json::from_value(json!(expected)).unwrap();
        reported.market_value += 0.5;
        reported.revenue = 5e-7;
        assert!(annual_economics_match(&expected, &reported));
        reported.market_value += 1.5;
        assert!(!annual_economics_match(&expected, &reported));
        reported.market_value = expected.market_value;
        reported.revenue = 2e-6;
        assert!(!annual_economics_match(&expected, &reported));
        reported.revenue = 0.0;
        reported.gross_margin = Some(0.0);
        assert!(!annual_economics_match(&expected, &reported));
        reported.gross_margin = None;
        reported.gross_margin_reason = None;
        assert!(!annual_economics_match(&expected, &reported));
        reported.gross_margin_reason = expected.gross_margin_reason.clone();
        reported.cogs = Some(f64::INFINITY);
        assert!(!annual_economics_match(&expected, &reported));
    }
}
