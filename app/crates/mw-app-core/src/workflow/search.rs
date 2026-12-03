//! P05 projection of admitted, receipted search records. This module does not run searches.
use serde_json::{Value, json};
use std::collections::HashSet;

const NOTICE: &str = "Counts describe the recorded source, market and query. A zero-hit search does not establish that no patents exist.";
const REQUIRED_TEXT: [&str; 3] = ["id", "sourceId", "market"];
const NULLABLE_TEXT: [&str; 7] = [
    "corpusSnapshot", "coverageEnd", "executedOn", "indexEdition", "depth", "hitUnit", "reason",
];
const NULLABLE_LISTS: [&str; 2] = ["queryTerms", "filters"];
const OTHER_FIELDS: [&str; 3] = ["state", "hitCount", "traceIds"];
const MAX_SAFE_INTEGER: f64 = 9_007_199_254_740_991.0;

fn text(value: &Value) -> bool {
    value.as_str().is_some_and(|value| !value.trim().is_empty())
}

fn text_list(value: &Value) -> bool {
    value.as_array().is_some_and(|list| list.iter().all(text))
}

fn search_row(row: &Value) -> bool {
    let Some(fields) = row.as_object() else {
        return false;
    };
    let mut names = REQUIRED_TEXT.into_iter()
        .chain(NULLABLE_TEXT)
        .chain(NULLABLE_LISTS)
        .chain(OTHER_FIELDS);
    if fields.len() != REQUIRED_TEXT.len() + NULLABLE_TEXT.len() + NULLABLE_LISTS.len() + OTHER_FIELDS.len()
        || !names.all(|name| fields.contains_key(name))
        || !REQUIRED_TEXT.iter().all(|&name| text(&row[name]))
        || !NULLABLE_TEXT.iter().all(|&name| row[name].is_null() || text(&row[name]))
        || !NULLABLE_LISTS.iter().all(|&name| row[name].is_null() || text_list(&row[name]))
        || !row["traceIds"].as_array().is_some_and(|ids| !ids.is_empty() && ids.iter().all(text))
    {
        return false;
    }

    let count = &row["hitCount"];
    let unit = &row["hitUnit"];
    match row["state"].as_str() {
        Some("EXECUTED_ZERO_HITS") => count.as_f64() == Some(0.0) && !unit.is_null(),
        Some("EXECUTED_WITH_HITS") => {
            !unit.is_null() && count.as_f64().is_some_and(|count| {
                count > 0.0 && count <= MAX_SAFE_INTEGER && count.fract() == 0.0
            })
        }
        Some("BLOCKED_SOURCE") => count.is_null() && unit.is_null() && !row["reason"].is_null(),
        Some("EXCLUDED_MARKET" | "NOT_RUN_QUERY") => count.is_null() && unit.is_null(),
        _ => false,
    }
}

/// Call after the reader checks pack admission, current binding, cutoff and trace resolution.
/// None indicates an absent or invalid record. An explicit record with no rows stays empty.
pub fn read_search_record(records: &Value, case_id: &str) -> Option<Value> {
    if case_id.trim().is_empty() {
        return None;
    }
    let mut matches = records.as_array()?.iter()
        .filter(|record| record["caseId"].as_str() == Some(case_id));
    let record = matches.next()?;
    if matches.next().is_some() {
        return None;
    }

    let rows = record["rows"].as_array()?;
    let mut seen = HashSet::new();
    for row in rows {
        if !search_row(row) || !seen.insert(row["id"].as_str()?) {
            return None;
        }
    }
    Some(json!({"caseId": case_id, "rows": rows, "notice": NOTICE}))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture() -> Value {
        serde_json::from_str(include_str!("../../../../tests/workflow/search/fixtures.json")).unwrap()
    }

    #[test]
    fn copies_recorded_values_and_order() {
        let fixture = fixture();
        let main = &fixture["records"][0];
        let case_id = main["caseId"].as_str().unwrap();
        let expected = json!({"caseId": case_id, "rows": main["rows"], "notice": fixture["notice"]});
        assert_eq!(read_search_record(&fixture["records"], case_id), Some(expected));
    }

    #[test]
    fn preserves_states_and_distinguishes_null_counts_from_zero() {
        let fixture = fixture();
        let result = read_search_record(&fixture["records"], "fixture-case-01").unwrap();
        let states: Vec<_> = result["rows"].as_array().unwrap().iter()
            .map(|row| json!([row["state"], row["hitCount"]]))
            .collect();
        assert_eq!(json!(states), json!([
            ["EXECUTED_ZERO_HITS", 0],
            ["EXECUTED_WITH_HITS", 2],
            ["BLOCKED_SOURCE", null],
            ["EXCLUDED_MARKET", null],
            ["NOT_RUN_QUERY", null],
        ]));
    }

    #[test]
    fn selects_exact_case_and_preserves_recorded_empty_case() {
        let fixture = fixture();
        let records = &fixture["records"];
        for case in [&records[1], &records[2]] {
            let case_id = case["caseId"].as_str().unwrap();
            let expected = json!({"caseId": case_id, "rows": case["rows"], "notice": fixture["notice"]});
            assert_eq!(read_search_record(records, case_id), Some(expected));
        }
        assert_eq!(read_search_record(records, "FIXTURE-CASE-01"), None);
        assert_eq!(read_search_record(&Value::Null, "fixture-case-01"), None);
    }

    #[test]
    fn rejects_duplicate_case_and_search_identifiers() {
        let fixture = fixture();
        let main = &fixture["records"][0];
        let case_id = main["caseId"].as_str().unwrap();
        let row = &main["rows"][0];
        assert_eq!(read_search_record(&json!([main, main]), case_id), None);
        let duplicate = json!([{"caseId": case_id, "rows": [row, row]}]);
        assert_eq!(read_search_record(&duplicate, case_id), None);
    }

    #[test]
    fn withholds_malformed_rows() {
        let fixture = fixture();
        let main = &fixture["records"][0];
        let case_id = main["caseId"].as_str().unwrap();
        for changes in fixture["invalidRows"].as_array().unwrap() {
            let mut rows = main["rows"].as_array().unwrap().clone();
            let mut row = rows[0].clone();
            row.as_object_mut().unwrap().extend(changes.as_object().unwrap().clone());
            row["id"] = json!("invalid");
            rows.push(row);
            let records = json!([{"caseId": case_id, "rows": rows}]);
            assert_eq!(read_search_record(&records, case_id), None, "{changes}");
        }

        let mut row = main["rows"][0].clone();
        row.as_object_mut().unwrap().remove("coverageEnd");
        let records = json!([{"caseId": case_id, "rows": [row]}]);
        assert_eq!(read_search_record(&records, case_id), None);
    }
}
