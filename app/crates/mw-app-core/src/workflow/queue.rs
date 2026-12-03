//! P10 evaluator scheduling over admitted P06 packets.

use super::{
    handoff::HandoffPacket,
    spec::{Binding, BindingState, binding_state},
};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};

const NOTICE: &str = "Queue positions show review scheduling only. Qualified counsel determines freedom to operate.";

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewPeriod {
    pub id: String,
    pub starts_on: String,
    pub ends_on: String,
    pub capacity: u32,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IssueSchedule {
    pub issue_id: String,
    pub deadline: Option<String>,
    pub priority: u32,
    pub assignee: Option<String>,
    pub state: Option<ScheduleState>,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub enum ScheduleState {
    #[serde(rename = "current")]
    Current,
    #[serde(rename = "STALE")]
    Stale,
}

pub struct ReviewCase<'a> {
    pub packet: &'a HandoffPacket,
    /// Load the selected binding independently of the candidate packet.
    pub current_binding: Option<&'a Binding>,
    pub schedules: &'a [IssueSchedule],
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct QueueIssueRef {
    pub id: String,
    pub binding: Binding,
}

#[derive(Clone, Copy, Debug, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum OrderingReason {
    Deadline,
    DeclaredPriority,
    StableId,
    OnlyEligibleIssue,
    ManualOverride,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IssueIdentity {
    #[serde(flatten)]
    pub reference: QueueIssueRef,
    pub case_id: String,
    pub issue_id: String,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EligibleIssue {
    #[serde(flatten)]
    pub identity: IssueIdentity,
    pub jurisdiction: String,
    pub activity: String,
    pub register_gap: Option<String>,
    pub deadline: Option<String>,
    pub priority: u32,
    pub assignee: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct QueueRow {
    #[serde(flatten)]
    pub issue: EligibleIssue,
    pub default_position: usize,
    pub position: usize,
    pub ordering_reason: OrderingReason,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DeferredRow {
    #[serde(flatten)]
    pub row: QueueRow,
    pub deferred_reason: &'static str,
}

#[derive(Debug, Serialize)]
pub struct StaleRow {
    #[serde(flatten)]
    pub identity: IssueIdentity,
    pub state: BindingState,
    pub reason: &'static str,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Placement {
    Before,
    After,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Move {
    pub issue: QueueIssueRef,
    pub anchor: QueueIssueRef,
    pub placement: Placement,
    pub actor: String,
    pub at: String,
    pub reason: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReorderRequest {
    #[serde(flatten)]
    pub movement: Move,
    pub expected_history_length: usize,
}

#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewOverride {
    #[serde(flatten)]
    pub movement: Move,
    pub period_id: String,
    pub before_position: usize,
    pub after_position: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReviewQueue {
    pub period: ReviewPeriod,
    pub active: Vec<QueueRow>,
    pub deferred: Vec<DeferredRow>,
    pub stale: Vec<StaleRow>,
    pub override_history: Vec<ReviewOverride>,
    pub notice: &'static str,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum QueueError {
    InvalidPeriod,
    InvalidSchedule,
    DuplicateCase,
    InvalidPacket,
    InvalidOverride,
    HistoryChanged,
    IssueNotCurrent,
    NoPositionChange,
}

fn text(value: &str) -> bool {
    value.chars().any(|ch| !ch.is_whitespace() && !ch.is_control() && ch != '\u{200b}' && ch != '\u{feff}')
}

fn digits(bytes: &[u8]) -> bool {
    bytes.iter().all(u8::is_ascii_digit)
}

fn day(value: &[u8]) -> bool {
    if !matches!(value, [_, _, _, _, b'-', _, _, b'-', _, _])
        || !digits(&value[..4]) || !digits(&value[5..7]) || !digits(&value[8..])
    {
        return false;
    }
    let number = |bytes: &[u8]| bytes.iter().fold(0u32, |n, digit| n * 10 + u32::from(digit - b'0'));
    let year = number(&value[..4]);
    let month = number(&value[5..7]);
    let date = number(&value[8..]);
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days = [0, 31, if leap { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    year > 0 && days.get(month as usize).is_some_and(|last| (1..=*last).contains(&date))
}

fn valid_time(value: &str) -> bool {
    let value = value.as_bytes();
    if value.len() != 24 || !day(&value[..10]) {
        return false;
    }
    let bounded = |part: &[u8], max: &[u8]| digits(part) && part <= max;
    value[10] == b'T' && value[13] == b':' && value[16] == b':' && value[19] == b'.'
        && value[23] == b'Z' && bounded(&value[11..13], b"23")
        && bounded(&value[14..16], b"59") && bounded(&value[17..19], b"59")
        && digits(&value[20..23])
}

fn default_reason(row: &EligibleIssue, neighbour: Option<&EligibleIssue>) -> OrderingReason {
    match neighbour {
        None => OrderingReason::OnlyEligibleIssue,
        Some(other) if row.deadline != other.deadline => OrderingReason::Deadline,
        Some(other) if row.priority != other.priority => OrderingReason::DeclaredPriority,
        Some(_) => OrderingReason::StableId,
    }
}

fn collect_cases(
    cases: &[ReviewCase<'_>],
) -> Result<(Vec<EligibleIssue>, Vec<StaleRow>), QueueError> {
    let mut eligible = Vec::new();
    let mut stale = Vec::new();
    let mut seen_cases = HashSet::new();
    for case in cases {
        let binding = &case.packet.binding;
        let case_id = &binding.spec.identity.case_id;
        if !seen_cases.insert(case_id) {
            return Err(QueueError::DuplicateCase);
        }
        let issue_ids: HashSet<_> = case.packet.body.issues.iter()
            .map(|issue| issue["issueId"].as_str().ok_or(QueueError::InvalidPacket))
            .collect::<Result<_, _>>()?;
        let mut schedules = HashMap::new();
        for schedule in case.schedules {
            let id = schedule.issue_id.as_str();
            if !issue_ids.contains(id) || schedules.insert(id, schedule).is_some()
                || schedule.deadline.as_ref().is_some_and(|value| !day(value.as_bytes()))
                || schedule.assignee.as_deref().is_some_and(|value| !text(value))
            {
                return Err(QueueError::InvalidSchedule);
            }
        }
        let freshness = binding_state(Some(binding), case.current_binding);
        for issue in &case.packet.body.issues {
            let issue_id = issue["issueId"].as_str().ok_or(QueueError::InvalidPacket)?;
            let identity = IssueIdentity {
                reference: QueueIssueRef { id: format!("{case_id}/{issue_id}"), binding: binding.clone() },
                case_id: case_id.clone(),
                issue_id: issue_id.to_owned(),
            };
            let schedule = schedules.get(issue_id).copied();
            let marked_stale = schedule.and_then(|s| s.state) == Some(ScheduleState::Stale);
            if freshness == BindingState::Stale || marked_stale {
                let reason = if freshness == BindingState::Stale {
                    "STALE_BINDING"
                } else {
                    "ISSUE_MARKED_STALE"
                };
                stale.push(StaleRow { identity, state: BindingState::Stale, reason });
                continue;
            }
            let issue_text = |key: &str| issue[key].as_str().map(str::to_owned).ok_or(QueueError::InvalidPacket);
            eligible.push(EligibleIssue {
                identity,
                jurisdiction: issue_text("jurisdiction")?,
                activity: issue_text("activity")?,
                register_gap: issue["registerGap"].as_str().map(str::to_owned),
                deadline: schedule.and_then(|s| s.deadline.clone()),
                priority: schedule.map_or(0, |s| s.priority),
                assignee: schedule.and_then(|s| s.assignee.clone()),
            });
        }
    }
    // UTF-16 order matches JavaScript string comparison, including non-ASCII IDs.
    let by_id = |a: &IssueIdentity, b: &IssueIdentity| {
        a.reference.id.encode_utf16().cmp(b.reference.id.encode_utf16())
    };
    eligible.sort_by(|a, b| {
        // Valid ISO days start with a digit, so the unknown deadline sorts last.
        a.deadline.as_deref().unwrap_or("~").cmp(b.deadline.as_deref().unwrap_or("~"))
            .then_with(|| b.priority.cmp(&a.priority))
            .then_with(|| by_id(&a.identity, &b.identity))
    });
    stale.sort_by(|a, b| by_id(&a.identity, &b.identity));
    Ok((eligible, stale))
}

fn move_positions(rows: &[QueueRow], movement: &Move) -> Option<(usize, usize)> {
    if movement.issue.id == movement.anchor.id {
        return None;
    }
    let find = |target: &QueueIssueRef| rows.iter().position(|row| {
        let reference = &row.issue.identity.reference;
        reference.id == target.id && binding_state(Some(&target.binding), Some(&reference.binding)) == BindingState::Current
    });
    let from = find(&movement.issue)?;
    let anchor = find(&movement.anchor)?;
    Some((from, anchor - usize::from(from < anchor) + usize::from(movement.placement == Placement::After)))
}

fn apply_move(rows: &mut [QueueRow], from: usize, to: usize) {
    if from == to {
        return;
    }
    let first = from.min(to);
    let shifted = &mut rows[first..=from.max(to)];
    if from < to {
        shifted.rotate_left(1);
    } else {
        shifted.rotate_right(1);
    }
    for (offset, row) in shifted.iter_mut().enumerate() {
        row.position = first + offset + 1;
        row.ordering_reason = OrderingReason::ManualOverride;
    }
}

fn project_rows(
    period: &ReviewPeriod,
    cases: &[ReviewCase<'_>],
    history: &[ReviewOverride],
) -> Result<(Vec<QueueRow>, Vec<StaleRow>), QueueError> {
    if !text(&period.id) || !day(period.starts_on.as_bytes()) || !day(period.ends_on.as_bytes())
        || period.starts_on > period.ends_on
    {
        return Err(QueueError::InvalidPeriod);
    }
    let (eligible, stale) = collect_cases(cases)?;
    let reasons: Vec<_> = eligible.iter().enumerate().map(|(index, row)| {
        default_reason(row, eligible.get(index.checked_sub(1).unwrap_or(1)))
    }).collect();
    let mut rows: Vec<_> = eligible.into_iter().zip(reasons).enumerate().map(|(index, (issue, ordering_reason))| QueueRow {
        issue, ordering_reason, default_position: index + 1, position: index + 1,
    }).collect();
    for event in history.iter().filter(|event| event.period_id == period.id) {
        if let Some((from, to)) = move_positions(&rows, &event.movement) {
            apply_move(&mut rows, from, to);
        }
    }
    Ok((rows, stale))
}

fn view(
    period: &ReviewPeriod,
    mut rows: Vec<QueueRow>,
    stale: Vec<StaleRow>,
    override_history: Vec<ReviewOverride>,
) -> ReviewQueue {
    let deferred = rows.split_off(rows.len().min(period.capacity as usize)).into_iter()
        .map(|row| DeferredRow { row, deferred_reason: "PERIOD_CAPACITY_REACHED" }).collect();
    ReviewQueue { period: period.clone(), active: rows, deferred, stale, override_history, notice: NOTICE }
}

/// Project a period from one admitted P06 packet per case and the persisted append-only history.
pub fn build_review_queue(
    period: &ReviewPeriod,
    cases: &[ReviewCase<'_>],
    history: &[ReviewOverride],
) -> Result<ReviewQueue, QueueError> {
    let (rows, stale) = project_rows(period, cases, history)?;
    Ok(view(period, rows, stale, history.to_vec()))
}

/// Reload period, cases and history within the same transaction as the append.
pub fn reorder_review_queue(
    period: &ReviewPeriod,
    cases: &[ReviewCase<'_>],
    history: &[ReviewOverride],
    request: ReorderRequest,
) -> Result<ReviewQueue, QueueError> {
    let (mut rows, stale) = project_rows(period, cases, history)?;
    let movement = request.movement;
    if !text(&movement.actor) || !valid_time(&movement.at) || !text(&movement.reason) {
        return Err(QueueError::InvalidOverride);
    }
    if request.expected_history_length != history.len() {
        return Err(QueueError::HistoryChanged);
    }
    let (from, to) = move_positions(&rows, &movement).ok_or(QueueError::IssueNotCurrent)?;
    if from == to {
        return Err(QueueError::NoPositionChange);
    }
    apply_move(&mut rows, from, to);
    let mut history = history.to_vec();
    history.push(ReviewOverride {
        movement,
        period_id: period.id.clone(),
        before_position: from + 1,
        after_position: to + 1,
    });
    Ok(view(period, rows, stale, history))
}

#[cfg(test)]
mod tests {
    use super::super::{handoff::build_handoff_packet, spec::seal_spec};
    use super::*;
    use serde_json::{Value, json};

    struct Entry {
        packet: HandoffPacket,
        current: Binding,
        schedules: Vec<IssueSchedule>,
    }

    struct Fixture {
        data: Value,
        period: ReviewPeriod,
        entries: Vec<Entry>,
    }

    fn packet(data: &Value, id: &str, schedules: &[IssueSchedule], evidence: &Value, strength: &str) -> HandoffPacket {
        let spec = seal_spec(serde_json::from_value(json!({
            "caseId": id, "specId": "FIXTURE-SPEC", "version": "1",
            "presentation": {"ingredient": "FIXTURE-INGREDIENT", "strength": strength, "dosageForm": "tablet", "route": "oral"},
            "jurisdiction": null, "channel": null, "cutoff": data["asOf"]
        })).unwrap()).unwrap();
        let scopes: Vec<_> = schedules.iter().map(|schedule| {
            let (jurisdiction, activity) = schedule.issue_id.split_once('/').unwrap();
            json!({"jurisdiction": jurisdiction, "activity": activity, "specFields": ["presentation.strength"], "candidates": []})
        }).collect();
        let input = serde_json::from_value(json!({
            "spec": spec.reference, "asOf": data["asOf"], "evidenceSha256": evidence, "scopes": scopes
        })).unwrap();
        build_handoff_packet(input, &spec, &json!([])).unwrap()
    }

    impl Fixture {
        fn load() -> Self {
            let data: Value = serde_json::from_str(include_str!("../../../../tests/workflow/queue/cases.fixture.json")).unwrap();
            let period = serde_json::from_value(data["period"].clone()).unwrap();
            let entries = data["cases"].as_array().unwrap().iter().map(|value| {
                let id = value["id"].as_str().unwrap();
                let schedules: Vec<IssueSchedule> = serde_json::from_value(value["schedules"].clone()).unwrap();
                let candidate = packet(&data, id, &schedules, &data["evidenceSha256"], "5 mg");
                let current = if value["packetChanged"] == true {
                    packet(&data, id, &schedules, &data["replacementEvidenceSha256"], "5 mg").binding
                } else {
                    candidate.binding.clone()
                };
                Entry { packet: candidate, current, schedules }
            }).collect();
            Self { data, period, entries }
        }

        fn cases(&self) -> Vec<ReviewCase<'_>> {
            self.entries.iter().map(|entry| ReviewCase {
                packet: &entry.packet, current_binding: Some(&entry.current), schedules: &entry.schedules,
            }).collect()
        }

        fn reference(&self, id: &str) -> QueueIssueRef {
            let (case_id, _) = id.split_once('/').unwrap();
            let binding = &self.entries.iter().find(|entry| entry.packet.binding.spec.identity.case_id == case_id).unwrap().packet.binding;
            QueueIssueRef { id: id.to_owned(), binding: binding.clone() }
        }

        fn request(&self, index: usize) -> ReorderRequest {
            let value = &self.data["moves"][index];
            serde_json::from_value(json!({
                "issue": self.reference(value["issueId"].as_str().unwrap()),
                "anchor": self.reference(value["anchorId"].as_str().unwrap()),
                "placement": value["placement"], "actor": value["actor"], "at": value["at"],
                "reason": value["reason"], "expectedHistoryLength": value["expectedHistoryLength"]
            })).unwrap()
        }

        fn base(&self) -> ReviewQueue {
            build_review_queue(&self.period, &self.cases(), &[]).unwrap()
        }

        fn reordered(&self) -> (ReviewQueue, ReviewQueue) {
            let cases = self.cases();
            let first = reorder_review_queue(&self.period, &cases, &[], self.request(0)).unwrap();
            let last = reorder_review_queue(&self.period, &cases, &first.override_history, self.request(1)).unwrap();
            (first, last)
        }
    }

    fn rows(queue: &ReviewQueue) -> impl Iterator<Item = &QueueRow> {
        queue.active.iter().chain(queue.deferred.iter().map(|part| &part.row))
    }

    fn order(queue: &ReviewQueue) -> Value {
        json!(rows(queue).map(|row| json!([row.issue.identity.reference.id, row.ordering_reason])).collect::<Vec<_>>())
    }

    fn digest(queue: &ReviewQueue) -> String {
        let value = serde_json::to_value(queue).unwrap();
        mw_pack::sha256(&serde_json::to_vec(&value).unwrap())
    }

    #[test]
    fn orders_deadline_then_declared_priority_then_stable_id() {
        let fixture = Fixture::load();
        let queue = fixture.base();
        assert_eq!(order(&queue), fixture.data["defaultOrder"]);
        assert!(rows(&queue).enumerate().all(|(index, row)| row.default_position == index + 1 && row.position == index + 1));
        let mut reversed = fixture.cases();
        reversed.reverse();
        assert_eq!(json!(build_review_queue(&fixture.period, &reversed, &[]).unwrap()), json!(queue));
        let thai = &queue.active[1].issue;
        assert_eq!(thai.jurisdiction, "TH");
        assert_eq!(thai.activity, "manufacture");
        assert_eq!(thai.deadline.as_deref(), Some("2026-12-08"));
        assert_eq!(thai.assignee.as_deref(), Some("FIXTURE-TH-EVALUATOR"));
        assert_eq!(thai.register_gap.as_deref(), Some("NO_DATED_REGISTER_EVIDENCE"));
        assert_eq!(digest(&queue), fixture.data["expectedBaseSha256"].as_str().unwrap());
    }

    #[test]
    fn applies_capacity_and_lists_deferrals() {
        let fixture = Fixture::load();
        let cases = fixture.cases();
        let queue = fixture.base();
        assert_eq!(queue.active.len(), 2);
        assert_eq!(queue.deferred.len(), 3);
        assert!(queue.deferred.iter().all(|row| row.deferred_reason == "PERIOD_CAPACITY_REACHED"));
        assert!(queue.deferred[2].row.issue.deadline.is_none());
        assert!(queue.deferred[2].row.issue.assignee.is_none());
        let mut period = fixture.period.clone();
        period.capacity = 0;
        assert_eq!(build_review_queue(&period, &cases, &[]).unwrap().deferred.len(), 5);
        period.capacity = 10;
        assert!(build_review_queue(&period, &cases, &[]).unwrap().deferred.is_empty());
        let unscheduled = ReviewCase { schedules: &[], ..fixture.cases().remove(0) };
        let single = build_review_queue(&period, &[unscheduled], &[]).unwrap();
        assert!(matches!(single.active[0].ordering_reason, OrderingReason::OnlyEligibleIssue));
        assert_eq!(single.active[0].issue.priority, 0);
    }

    #[test]
    fn excludes_stale_issues_and_outputs_metadata_only() {
        let fixture = Fixture::load();
        let queue = fixture.base();
        let stale = json!(queue.stale);
        assert_eq!(stale[0]["id"], "FIXTURE-NEAR/TH/import");
        assert_eq!(stale[0]["reason"], "ISSUE_MARKED_STALE");
        assert_eq!(stale[1]["id"], "FIXTURE-OLD/TH/sale");
        assert_eq!(stale[1]["reason"], "STALE_BINDING");
        assert!(stale.as_array().unwrap().iter().all(|row| row["state"] == "STALE"
            && row.get("registerGap").is_none() && row.get("deadline").is_none()));
        let missing = ReviewCase { current_binding: None, ..fixture.cases().remove(0) };
        let queue = build_review_queue(&fixture.period, &[missing], &[]).unwrap();
        assert!(queue.active.is_empty() && queue.deferred.is_empty());
        assert_eq!(queue.stale[0].reason, "STALE_BINDING");
    }

    #[test]
    fn appends_positions_audit_and_replays_both_moves() {
        let fixture = Fixture::load();
        let (first, last) = fixture.reordered();
        assert_eq!(order(&last), fixture.data["finalOrder"]);
        assert_eq!(first.override_history.len(), 1);
        assert_eq!(last.override_history.len(), 2);
        assert_eq!(json!(last.override_history[0]), json!(first.override_history[0]));
        for (index, event) in last.override_history.iter().enumerate() {
            let value = &fixture.data["moves"][index];
            assert_eq!(json!(event.movement), json!(fixture.request(index).movement));
            assert_eq!(event.period_id, fixture.period.id);
            assert_eq!(json!(event.before_position), value["beforePosition"]);
            assert_eq!(json!(event.after_position), value["afterPosition"]);
        }
        assert_eq!(json!(build_review_queue(&fixture.period, &fixture.cases(), &last.override_history).unwrap()), json!(last));
        assert_eq!(digest(&last), fixture.data["expectedFinalSha256"].as_str().unwrap());
    }

    #[test]
    fn skips_superseded_move_endpoints_and_other_periods() {
        let fixture = Fixture::load();
        let (_, last) = fixture.reordered();
        let mut cases = fixture.cases();
        let replaced = packet(&fixture.data, &cases[0].packet.binding.spec.identity.case_id,
            cases[0].schedules, &fixture.data["evidenceSha256"], "10 mg");
        cases[0].packet = &replaced;
        cases[0].current_binding = Some(&replaced.binding);
        let changed = build_review_queue(&fixture.period, &cases, &last.override_history).unwrap();
        assert_eq!(order(&changed), fixture.data["defaultOrder"]);
        assert_eq!(json!(changed.override_history), json!(last.override_history));
        assert_eq!(reorder_review_queue(&fixture.period, &cases, &[], fixture.request(0)).unwrap_err(), QueueError::IssueNotCurrent);
        let next = ReviewPeriod { id: "FIXTURE-NEXT".to_owned(), ..fixture.period.clone() };
        assert_eq!(order(&build_review_queue(&next, &fixture.cases(), &last.override_history).unwrap()), fixture.data["defaultOrder"]);
    }

    #[test]
    fn moves_first_issue_below_the_capacity_boundary() {
        let fixture = Fixture::load();
        let mut request = fixture.request(0);
        request.movement.issue = request.movement.anchor;
        request.movement.anchor = fixture.reference("FIXTURE-NEAR/US/sale");
        request.movement.placement = Placement::After;
        let moved = reorder_review_queue(&fixture.period, &fixture.cases(), &[], request).unwrap();
        let active: Vec<_> = moved.active.iter().map(|row| row.issue.identity.reference.id.as_str()).collect();
        assert_eq!(active, ["FIXTURE-NEAR/TH/manufacture", "FIXTURE-NEAR/TH/sale"]);
        let last = &moved.deferred.last().unwrap().row;
        assert_eq!(last.issue.identity.reference.id, "FIXTURE-NEAR/US/manufacture");
        assert_eq!((last.default_position, last.position), (1, 5));
        let event = &moved.override_history[0];
        assert_eq!((event.before_position, event.after_position), (1, 5));
    }

    #[test]
    fn rejects_invalid_moves_and_conflicting_history_lengths() {
        let fixture = Fixture::load();
        let cases = fixture.cases();
        let reject = |request| reorder_review_queue(&fixture.period, &cases, &[], request).unwrap_err();
        let mut request = fixture.request(0);
        request.movement.reason = "\u{200b} ".to_owned();
        assert_eq!(reject(request), QueueError::InvalidOverride);
        let mut request = fixture.request(0);
        request.movement.at = "2026-12-03T24:10:00.000Z".to_owned();
        assert_eq!(reject(request), QueueError::InvalidOverride);
        let mut request = fixture.request(0);
        request.expected_history_length = 1;
        assert_eq!(reject(request), QueueError::HistoryChanged);
        let mut request = fixture.request(0);
        request.movement.issue = fixture.reference("FIXTURE-NEAR/TH/import");
        assert_eq!(reject(request), QueueError::IssueNotCurrent);
        let mut request = fixture.request(0);
        request.movement.anchor.id = "FIXTURE-MISSING".to_owned();
        assert_eq!(reject(request), QueueError::IssueNotCurrent);
        let mut request = fixture.request(0);
        request.movement.anchor = fixture.reference("FIXTURE-NEAR/US/sale");
        assert_eq!(reject(request), QueueError::NoPositionChange);
    }

    #[test]
    fn rejects_invalid_days_and_duplicate_inputs() {
        let fixture = Fixture::load();
        let cases = fixture.cases();
        let period = ReviewPeriod { starts_on: "2026-12-10".to_owned(), ..fixture.period.clone() };
        assert_eq!(build_review_queue(&period, &cases, &[]).unwrap_err(), QueueError::InvalidPeriod);
        let mut cases = fixture.cases();
        cases.push(fixture.cases().remove(0));
        assert_eq!(build_review_queue(&fixture.period, &cases, &[]).unwrap_err(), QueueError::DuplicateCase);
        let mut cases = fixture.cases();
        let mut schedules = cases[0].schedules.to_vec();
        schedules[0].deadline = Some("2026-02-29".to_owned());
        cases[0].schedules = &schedules;
        assert_eq!(build_review_queue(&fixture.period, &cases, &[]).unwrap_err(), QueueError::InvalidSchedule);
        let mut cases = fixture.cases();
        let schedules = [cases[0].schedules[0].clone(), cases[0].schedules[0].clone()];
        cases[0].schedules = &schedules;
        assert_eq!(build_review_queue(&fixture.period, &cases, &[]).unwrap_err(), QueueError::InvalidSchedule);
    }
}
