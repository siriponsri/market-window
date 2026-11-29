use super::*;
use mw_pack::sha256;
use std::path::PathBuf;

const FIXTURE: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../../data-pack/fixtures/replay-v1/default");
const REVEAL: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../../data-pack/fixtures/replay-v1/reveal.json");
const PINS: &str = include_str!("../../../pins.json");

fn pins() -> Vec<String> {
    pins_from_json(PINS).expect("pins.json")
}

fn session() -> Session {
    Session::open(FIXTURE, &pins()).expect("fixture opens")
}

/// A scratch copy of the fixture that a test may damage.
fn copy_fixture(tag: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("mw-app-core-{}-{tag}", std::process::id()));
    let _ = fs::remove_dir_all(&dir);
    fs::create_dir_all(&dir).unwrap();
    for entry in fs::read_dir(FIXTURE).unwrap() {
        let entry = entry.unwrap();
        fs::copy(entry.path(), dir.join(entry.file_name())).unwrap();
    }
    dir
}

#[test]
fn summary_counts_the_fixture() {
    let summary = session().summary();
    assert_eq!(summary.release_id, "fictional-replay");
    assert_eq!(summary.kind, "historical_fixture");
    assert_eq!(summary.roster_size, 5);
    assert_eq!(summary.capacity, 1);
    assert_eq!(summary.horizons.len(), 2);
}

#[test]
fn search_by_name_prefix_and_substring() {
    let s = session();
    let result = s.search("fictional sample 3");
    assert_eq!(result.mode, "search");
    assert_eq!(result.hits[0].drug_id, "FICTIONAL SAMPLE 3");
    assert_eq!(s.search("sample").total, 5);
    assert_eq!(s.search("  Sample   2 ").hits[0].drug_id, "FICTIONAL SAMPLE 2");
    assert_eq!(s.search("zzz").total, 0);
}

#[test]
fn empty_query_lists_the_queue_head() {
    let result = session().search("");
    assert_eq!(result.mode, "queue");
    assert_eq!(result.hits.len(), 1);
    assert_eq!(result.hits[0].rank_24, 1);
    assert_eq!(result.hits[0].budget_24, "inside");
}

#[test]
fn dossier_carries_dates_rank_and_citations() {
    let view = session().dossier("FICTIONAL SAMPLE 1").expect("known drug");
    assert_eq!(view.window.cutoff, "2014-01-01");
    assert_eq!(view.window.last_supported, "2016-01-01");
    assert_eq!(view.horizons.len(), 2);
    assert_eq!(view.horizons[1].months, 24);
    assert!(view.horizons[1].rank >= 1);
    assert_eq!(view.citations.len(), 4);
    assert!(view.citations.iter().all(|c| c.source.evidence_through.as_str() <= "2014-01-01"));
    assert_eq!(view.drug.salt, None);
    assert!(session().dossier("NO SUCH DRUG").is_none());
}

#[test]
fn rank_follows_the_m3_native_score() {
    let s = session();
    for months in [12u8, 24] {
        let i = usize::from(months == 24);
        let forecast = s.pack().forecast(months).unwrap();
        for row in &forecast.rows {
            let above = forecast
                .rows
                .iter()
                .filter(|other| other.claims.m3.native > row.claims.m3.native)
                .count();
            assert_eq!(s.ranks[i][&row.drug_id], above + 1);
        }
    }
}

#[test]
fn default_views_never_carry_reveal_content() {
    let s = session();
    let reveal = fs::read_to_string(REVEAL).unwrap();
    let date = reveal
        .split("\"first_final_anda_date\":\"")
        .nth(1)
        .and_then(|rest| rest.split('"').next())
        .expect("fixture reveal date")
        .to_owned();
    let mut all = serde_json::to_string(&s.summary()).unwrap();
    all.push_str(&serde_json::to_string(&s.search("")).unwrap());
    all.push_str(&serde_json::to_string(&s.search("sample")).unwrap());
    for id in s.pack().identities() {
        let view = s.dossier(&id.drug_id).unwrap();
        all.push_str(&serde_json::to_string(&view).unwrap());
        for c in &view.citations {
            assert!(["roster", "identity", "m3"].contains(&c.source.source_id.as_str()));
        }
    }
    for forbidden in ["first_final_anda_date", "\"outcome\"", "fictional-event", date.as_str()] {
        assert!(!all.contains(forbidden), "leaked {forbidden}");
    }
}

#[test]
fn a_changed_byte_is_rejected() {
    let dir = copy_fixture("flip");
    let path = dir.join("forecast-24.json");
    let mut bytes = fs::read(&path).unwrap();
    bytes[1] ^= 1;
    fs::write(&path, bytes).unwrap();
    let error = Session::open(&dir, &pins()).err().expect("tampered pack");
    assert!(error.to_string().contains("mismatch"), "{error}");
    let _ = fs::remove_dir_all(dir);
}

#[test]
fn an_untrusted_manifest_is_rejected() {
    let error = Session::open(FIXTURE, &["0".repeat(64)]).err().expect("untrusted pin");
    assert!(error.to_string().contains("Trusted manifest SHA-256 mismatch"));
}

#[test]
fn a_reveal_field_under_a_recomputed_manifest_is_rejected() {
    let dir = copy_fixture("reveal");
    let ids = dir.join("identities.json");
    let text = fs::read_to_string(&ids).unwrap().replace(
        "\"drug_id\":\"FICTIONAL SAMPLE 1\"",
        "\"drug_id\":\"FICTIONAL SAMPLE 1\",\"first_final_anda_date\":\"2014-06-01\"",
    );
    fs::write(&ids, &text).unwrap();
    let manifest = dir.join("manifest.json");
    let mut value: serde_json::Value = serde_json::from_slice(&fs::read(&manifest).unwrap()).unwrap();
    value["files"]["identities.json"] = serde_json::json!({
        "sha256": sha256(text.as_bytes()),
        "size_bytes": text.len(),
    });
    let rewritten = format!("{}\n", serde_json::to_string(&value).unwrap());
    fs::write(&manifest, &rewritten).unwrap();
    let forged = vec![sha256(rewritten.as_bytes())];
    assert!(Session::open(&dir, &forged).is_err());
    let _ = fs::remove_dir_all(dir);
}

/// Optional: the full Track A pack, staged by the maintainer. Set MW_FULL_PACK_DIR to run it.
#[test]
fn full_track_a_pack_when_staged() {
    let Ok(dir) = std::env::var("MW_FULL_PACK_DIR") else { return };
    let s = Session::open(dir, &pins()).expect("full pack opens");
    let summary = s.summary();
    assert_eq!((summary.roster_size, summary.capacity), (651, 130));
    assert_eq!(summary.horizons[1].ends_on, "2028-11-27");
    assert_eq!(s.search("").hits.len(), QUEUE_PREVIEW);
    assert_eq!(summary.release_version, "1.1.0");
    assert!(s.pack().identities().iter().all(|row| {
        let name = s.pack().display_name(&row.drug_id).unwrap();
        !name.is_empty() && !name.starts_with("U:")
    }));
    let queries: Vec<(String, String)> =
        serde_json::from_str(include_str!("../../../tests/name-cases.json")).unwrap();
    for (query, expected) in queries {
        assert_eq!(s.search(&query).hits[0].drug_id, expected, "{query}");
    }
}


const HISTORY: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../../data-pack/fixtures/historical-replay-v1");

#[test]
fn replay_commands_keep_all_defaults_closed_and_reveal_each_selection() {
    let root = Path::new(HISTORY);
    let replay = ReplaySession::open(root.join("default"), PINS).unwrap();
    let list = replay.list();
    assert_eq!(list.cases.len(), 3);
    let listed = serde_json::to_string(&list).unwrap();
    for (row, class) in list.cases.iter().zip(["miss", "false_alarm", "catch"]) {
        let view = replay.case(row.drug_id).unwrap();
        assert_eq!(view.citations.len(), 2);
        assert!(view.citations.iter().all(|c| c.source["source_id"] == "orange-book-2013-08" && c.source.get("retrieved_on").is_none()));
        let before = serde_json::to_string(&view).unwrap();
        let revealed = serde_json::to_value(replay.reveal(root.join("reveals"), row.drug_id).unwrap()).unwrap();
        assert_eq!(revealed["classification"], class);
        for hidden in ["first_final_anda_date", "classification", "development_rank", "evp-development", "fda-approval-letter", "retrieved_on", "2016-01-01", "2026-11-29"] {
            assert!(!before.contains(hidden));
            assert!(!listed.contains(hidden));
        }
        assert_eq!(serde_json::to_string(&replay.case(row.drug_id).unwrap()).unwrap(), before);
    }
    assert!(replay.case("unknown").is_none());
    assert!(replay.reveal(root.join("reveals"), "../unknown").is_err());
    assert!(ReplaySession::open(FIXTURE, PINS).is_err());
}

#[test]
fn replay_command_rejects_tampering_and_cross_case_reveal() {
    let root = Path::new(HISTORY);
    let dir = copy_fixture("replay-tamper");
    let case_id = "U:A8910SQJ1U";
    let other = fs::read(root.join("reveals/AZV954TZ9N.json")).unwrap();
    fs::write(dir.join("A8910SQJ1U.json"), &other).unwrap();
    let replay = ReplaySession::open(root.join("default"), PINS).unwrap();
    assert!(replay.reveal(&dir, case_id).unwrap_err().to_string().contains("SHA-256 mismatch"));
    let mut forged: serde_json::Value = serde_json::from_str(PINS).unwrap();
    forged["reveals"][case_id] = sha256(&other).into();
    let replay = ReplaySession::open(root.join("default"), &forged.to_string()).unwrap();
    assert!(replay.reveal(&dir, case_id).unwrap_err().to_string().contains("another selection"));
    fs::remove_dir_all(dir).unwrap();
}
