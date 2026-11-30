use crate::Session;
use serde_json::{Value, json};
use std::collections::HashMap;

const SCALE: i128 = 1_000_000;

fn decimal(value: &Value) -> Option<i128> {
    let text = value.as_str()?;
    let (whole, fraction) = text.split_once('.').unwrap_or((text, ""));
    if !(1..=12).contains(&whole.len()) || !whole.bytes().all(|c| c.is_ascii_digit())
        || (text.contains('.') && !(1..=6).contains(&fraction.len()))
        || !fraction.bytes().all(|c| c.is_ascii_digit())
    {
        return None;
    }
    let fraction_value = fraction.parse::<i128>().unwrap_or(0);
    Some(whole.parse::<i128>().ok()? * SCALE + fraction_value * 10_i128.pow(6 - fraction.len() as u32))
}

fn currency(value: &Value) -> bool {
    value.as_str().is_some_and(|s| s.len() == 3 && s.bytes().all(|b| b.is_ascii_uppercase()))
}

fn valid_id(value: &Value) -> Option<&str> {
    value.as_str().filter(|s| (1..=80).contains(&s.len())
        && s.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_' || c == b'-'))
}

pub fn date_month(value: &Value) -> Option<u64> {
    let text = value.as_str()?;
    let bytes = text.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' ||
        !bytes.iter().enumerate().all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit()) {
        return None;
    }
    let year: u64 = text[..4].parse().ok()?;
    let month: u64 = text[5..7].parse().ok()?;
    let day: u64 = text[8..].parse().ok()?;
    let limit = match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
        2 => 28,
        _ => return None,
    };
    (1..=limit).contains(&day).then_some(year * 12 + month)
}

fn format(value: i128) -> String {
    let sign = if value < 0 { "-" } else { "" };
    let digits = format!("{:013}", value.unsigned_abs());
    let (whole, fraction) = digits.split_at(digits.len() - 12);
    let fraction = fraction.trim_end_matches('0');
    if fraction.is_empty() { format!("{sign}{whole}") } else { format!("{sign}{whole}.{fraction}") }
}

pub fn failure(field: &str, row_id: &str, code: &str, message: &str) -> Value {
    json!({"ok":false,"errors":[{"field":field,"rowId":row_id,"code":code,"message":message}]})
}

pub fn calculate_studio(row: &Value) -> Value {
    let row_id = valid_id(&row["id"]).unwrap_or("scenario");
    let issue = |field, message| failure(field, row_id, "invalid_scenario", message);
    if valid_id(&row["id"]).is_none() { return issue("id", "Use a stable scenario ID."); }
    if !row["version"].as_u64().is_some_and(|n| (1..=1_000_000).contains(&n)) {
        return issue("version", "Supply a positive input version.");
    }
    if !matches!(row["kind"].as_str(), Some("base" | "downside" | "delayed")) {
        return issue("kind", "Choose a scenario variant.");
    }
    if !currency(&row["currency"]) { return issue("currency", "Use a three-letter currency code."); }
    let period_issue = || issue("periodStart", "Supply an ordered calendar period.");
    let (Some(start), Some(end)) = (date_month(&row["periodStart"]), date_month(&row["periodEnd"])) else {
        return period_issue();
    };
    if row["periodEnd"].as_str() < row["periodStart"].as_str() { return period_issue(); }
    let Some(months) = row["sellingMonths"].as_u64().filter(|m| *m <= end - start + 1) else {
        return issue("sellingMonths", "Selling months must fit the scenario period.");
    };
    let Some(per_month) = row["unitsPerMonth"].as_u64().filter(|n| *n <= 1_000_000_000
        && row["unit"].as_str().is_some_and(|s| !s.trim().is_empty())) else {
        return issue("unitsPerMonth", "Supply a unit and whole units per selling month.");
    };
    let fx = &row["conversion"];
    let mut amounts = [0i128; 4];
    for (amount, field) in amounts.iter_mut().zip(["unitPrice", "unitVariableCost", "fixedCost", "investment"]) {
        let Some(value) = decimal(&row[field]) else {
            return issue(field, "Use a nonnegative decimal with up to six fractional digits.");
        };
        let entered = row["currencies"].get(field).unwrap_or(&row["currency"]);
        if entered == &row["currency"] {
            *amount = value * SCALE;
            continue;
        }
        let rate = decimal(&fx["rate"]).unwrap_or(0);
        if !currency(entered) || &fx["from"] != entered || date_month(&fx["date"]).is_none() || rate == 0 ||
            !fx["appliesTo"].as_array().is_some_and(|fields| fields.iter().any(|item| item == field)) {
            return issue(field, "Supply a dated conversion for the entered currency.");
        }
        *amount = value * rate;
    }
    let [price, variable, fixed, investment] = amounts;
    let units = months * per_month;
    let margin = price - variable;
    let outlay = fixed + investment;
    let totals = (|| {
        let revenue = i128::from(units).checked_mul(price)?;
        let contribution = i128::from(units).checked_mul(margin)?;
        let net = contribution.checked_sub(outlay)?;
        Some((revenue, contribution, net))
    })();
    let Some((revenue, contribution, net)) = totals else {
        return issue("unitsPerMonth", "The calculated amounts exceed the supported range.");
    };
    let break_even = if outlay == 0 { Some(0) } else if margin <= 0 { None }
        else { Some((outlay + margin - 1) / margin) };
    json!({"ok":true,"data":{
        "calculationVersion":"studio-decimal/1","units":units,"revenue":format(revenue),
        "contribution":format(contribution),"netAfterInvestment":format(net),
        "simpleRoi": (investment != 0).then(|| net as f64 / investment as f64),
        "breakEvenUnits":break_even.map(|n| n.to_string()),
        "breakEvenStatus":if break_even.is_some() {"reachable"} else {"unreachable"},
    }})
}

pub fn calculate_preference(input: &Value) -> Value {
    let id = input["rowId"].as_str().unwrap_or("");
    let weights = &input["weights"];
    let weights = (decimal(&weights["W"]), decimal(&weights["T"]), decimal(&weights["F"]));
    let (Some(w), Some(t), Some(f)) = weights else {
        return failure("weights", id, "invalid_weights", "Weights must sum to one.");
    };
    if w + t + f != SCALE { return failure("weights", id, "invalid_weights", "Weights must sum to one."); }
    for field in ["T", "F"] {
        if input.get(field).is_none() || (!input[field].is_null() && !matches!(input[field].as_u64(), Some(0 | 1))) {
            return failure(field, id, "invalid_component", "Use 0, 1 or null.");
        }
    }
    let rank = &input["midrank"];
    if rank.is_null() {
        return json!({"ok":true,"data":{"lower":null,"upper":null,"status":"ineligible"}});
    }
    let (Some(num), Some(den)) = (rank["numerator"].as_u64(), rank["denominator"].as_u64()) else {
        return failure("midrank", id, "invalid_rank", "Use a frozen rank fraction.");
    };
    if den == 0 || den > 1_000_000 || num > den {
        return failure("midrank", id, "invalid_rank", "Use a frozen rank fraction.");
    }
    let procurement = input["T"].as_u64();
    let fit = input["F"].as_u64();
    let den = i128::from(den);
    let known = w * i128::from(num) + (if procurement == Some(1) { t } else { 0 } + if fit == Some(1) { f } else { 0 }) * den;
    let unknown = (if procurement.is_none() { t } else { 0 } + if fit.is_none() { f } else { 0 }) * den;
    let divisor = (SCALE * den) as f64;
    json!({"ok":true,"data":{
        "lower":(100 * known) as f64 / divisor,"upper":(100 * (known + unknown)) as f64 / divisor,
        "status":if procurement.is_none() || fit.is_none() {"needs-evidence"} else {"complete"},
    }})
}

pub fn frozen_base(session: &Session, query: &Value) -> crate::Result<Value> {
    let edition = super::scope(session, query)?;
    let pack = session.pack();
    let i = usize::from(query["horizon"] == 24);
    let months = if i == 0 { 12 } else { 24 };
    let roster = &pack.forecast(months).expect("verified forecast").rows;
    let queue = pack.queue(months).expect("verified queue");
    let queued: std::collections::HashSet<_> = queue.slots.iter().map(|row| &row.drug_id).collect();
    let native = &session.ranks[i];
    let mut sorted: Vec<_> = roster.iter().collect();
    sorted.sort_by(|a, b| native[&a.drug_id].cmp(&native[&b.drug_id]).then_with(|| a.drug_id.cmp(&b.drug_id)));
    let mut ties = HashMap::new();
    for row in &sorted { *ties.entry(native[&row.drug_id]).or_insert(0) += 1; }
    let ranks: Vec<_> = sorted.iter().enumerate().map(|(at, row)| {
        let claim = &row.claims.m3;
        let rank = native[&row.drug_id];
        let tied = ties[&rank];
        let below = roster.len() - (rank - 1) - tied;
        let source = pack.metadata().sources.iter().find(|src| src.source_id == claim.evidence.source_id)
            .expect("verified source");
        let mut source_ref = json!({"sourceId":source.source_id,"edition":source.edition,
            "sha256":source.sha256,"locator":claim.evidence.locator});
        if let Some(url) = &source.canonical_url { source_ref["url"] = json!(url); }
        if matches!(claim.evidence.verification, mw_pack::Verification::Synthetic) { source_ref["synthetic"] = json!(true); }
        json!({"id":row.drug_id,"displayName":pack.display_name(&row.drug_id),"nativeRank":rank,
            "tieSize":tied,"nativeOrder":at+1,"native":claim.native,"calibrated":claim.calibrated,
            "inclusionProbability":claim.inclusion_probability,"inReleasedQueue":queued.contains(&row.drug_id),
            "midrank":(roster.len() > 1).then(|| json!({"numerator":2*below+tied-1,"denominator":2*(roster.len()-1)})),
            "source":source_ref})
    }).collect();
    let candidates: Vec<_> = pack.identities().iter().map(|row| {
        let display = pack.display_name(&row.drug_id).expect("verified identity");
        let names: Vec<_> = std::iter::once(&display).chain(&row.normalized_names).chain(&row.active_moiety_unii).collect();
        let brands: Vec<_> = session.records(row).flat_map(|record| record.synonyms.iter().map(|alias| &alias.name)).collect();
        json!({"id":row.drug_id,"names":names,"brands":brands,"presentations":[]})
    }).collect();
    Ok(json!({"edition":edition,"capacity":queue.capacity,"candidates":candidates,"ranks":ranks}))
}

#[cfg(test)]
mod tests {
    use super::*;

    const STUDIO: &str = include_str!("../../../../../data-pack/g3/a/studio.json");

    #[test]
    fn studio_fixture_matches_all_three_variants() {
        let fixture: Value = serde_json::from_str(STUDIO).unwrap();
        for (scenario, expected) in fixture["scenarios"].as_array().unwrap().iter()
            .zip([(1000, "100000", "40000", "15000", 0.75, "625"),
                  (800, "70400", "20800", "-4200", -0.21, "962"),
                  (500, "50000", "20000", "-5000", -0.25, "625")]) {
            let data = calculate_studio(scenario)["data"].clone();
            assert_eq!(data, json!({"units":expected.0,"revenue":expected.1,"contribution":expected.2,
                "netAfterInvestment":expected.3,"simpleRoi":expected.4,"breakEvenUnits":expected.5,
                "calculationVersion":"studio-decimal/1","breakEvenStatus":"reachable"}));
        }
    }

    #[test]
    fn studio_distinguishes_missing_zero_and_unreachable() {
        let fixture: Value = serde_json::from_str(STUDIO).unwrap();
        let mut input = fixture["scenarios"][0].clone();
        input["investment"] = json!("0");
        input["unitPrice"] = json!("60");
        let result = calculate_studio(&input);
        assert!(result["data"]["simpleRoi"].is_null());
        assert_eq!(result["data"]["breakEvenStatus"], "unreachable");
        input["unitsPerMonth"] = Value::Null;
        let result = calculate_studio(&input);
        assert_eq!(result["errors"][0]["field"], "unitsPerMonth");
        assert_eq!(result["errors"][0]["rowId"], "base");
    }

    #[test]
    fn scout_matches_the_interval_and_singleton() {
        let mut input = json!({"midrank":{"numerator":8,"denominator":10},
            "weights":{"W":"0.50","T":"0.25","F":"0.25"},"T":1,"F":0,"rowId":"example"});
        assert_eq!(calculate_preference(&input)["data"], json!({"lower":65.0,"upper":65.0,"status":"complete"}));
        input["T"] = Value::Null;
        assert_eq!(calculate_preference(&input)["data"], json!({"lower":40.0,"upper":65.0,"status":"needs-evidence"}));
        input["midrank"] = Value::Null;
        assert_eq!(calculate_preference(&input)["data"], json!({"lower":null,"upper":null,"status":"ineligible"}));
        input["weights"]["T"] = json!("0.24");
        assert_eq!(calculate_preference(&input)["errors"][0]["field"], "weights");
    }
}
