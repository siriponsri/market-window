use crate::{Kind, Pack, Store, sha256};
use serde_json::{Value, json};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{SystemTime, UNIX_EPOCH};

const FIXTURE_PIN: &str = "5fc86cbb59b3ad3c310ab31bba8d0979ef6bfdb9a6b8e516ddffbba7f1756ef7";
const REVEAL_PIN: &str = "1ca8b4d11b37188aa86ad5e75206768cdeeaad1f5b8ecdefb113a7103e9a3fa0";
const DRUG: &str = "FICTIONAL SAMPLE 1";

fn fixture() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../data-pack/fixtures/replay-v1")
}

struct Temp(PathBuf);

impl Temp {
    fn new() -> Self {
        static SEQUENCE: AtomicU64 = AtomicU64::new(0);
        let seq = SEQUENCE.fetch_add(1, Ordering::Relaxed);
        let tick = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let base = std::env::var_os("MW_PACK_TEST_TMP")
            .map(PathBuf::from)
            .unwrap_or_else(std::env::temp_dir);
        let path = base.join(format!("mw-pack-{}-{tick}-{seq}", std::process::id()));
        fs::create_dir(&path).unwrap();
        Self(path)
    }

    fn copy_fixture(&self, name: &str) -> PathBuf {
        let path = self.0.join(name);
        fs::create_dir(&path).unwrap();
        for entry in fs::read_dir(fixture().join("default")).unwrap() {
            let entry = entry.unwrap();
            fs::copy(entry.path(), path.join(entry.file_name())).unwrap();
        }
        path
    }
}

impl Drop for Temp {
    fn drop(&mut self) {
        let _ = fs::remove_dir_all(&self.0);
    }
}

fn edit_json(path: &Path, edit: impl FnOnce(&mut Value)) -> Vec<u8> {
    let mut raw: Value = serde_json::from_slice(&fs::read(path).unwrap()).unwrap();
    edit(&mut raw);
    let bytes = serde_json::to_vec(&raw).unwrap();
    fs::write(path, &bytes).unwrap();
    bytes
}

fn repin(pack: &Path, name: &str, edit: impl FnOnce(&mut Value)) -> String {
    let edited = edit_json(&pack.join(name), edit);
    let manifest = edit_json(&pack.join("manifest.json"), |value| {
        value["files"][name] = json!({"sha256": sha256(&edited), "size_bytes": edited.len()});
    });
    sha256(&manifest)
}

fn later_version(pack: &Path) -> String {
    repin(pack, "pack.json", |value| {
        value["release_version"] = json!("1.0.1");
        for source in value["sources"].as_array_mut().unwrap() {
            source["edition"] = json!("1.0.1");
        }
    })
}

#[test]
fn default_and_explicit_reveal_use_separate_evidence() {
    let path = fixture();
    let pack = Pack::open(path.join("default"), FIXTURE_PIN).unwrap();
    assert_eq!(pack.metadata().kind, Kind::HistoricalFixture);
    assert_eq!(pack.identities().len(), 5);
    assert_eq!(pack.queue(12).unwrap().slots[0].drug_id, DRUG);
    let forecast = &pack.forecast(12).unwrap().rows[0].claims.m3.evidence;
    assert_eq!(pack.source_for(forecast).unwrap().source_id, "m3");
    assert!(
        pack.metadata()
            .sources
            .iter()
            .all(|source| source.source_id != "outcome")
    );
    for bytes in pack.bytes.values() {
        let text = std::str::from_utf8(bytes).unwrap();
        assert!(!text.contains("2014-02-19") && !text.contains("first_final_anda_date"));
    }

    let path = path.join("reveal.json");
    for (drug, months, pin) in [
        (DRUG, 24, REVEAL_PIN),
        ("FICTIONAL SAMPLE 2", 12, REVEAL_PIN),
        (DRUG, 12, FIXTURE_PIN),
    ] {
        assert!(pack.reveal(&path, pin, drug, months).is_err());
    }
    let reveal = pack.reveal(&path, REVEAL_PIN, DRUG, 12).unwrap();
    assert_eq!(reveal.first_final_anda_date, "2014-02-19");
    assert!(pack.source_for(&reveal.evidence).is_none());
}

#[test]
fn any_changed_member_or_manifest_byte_is_rejected() {
    let temp = Temp::new();
    let path = temp.copy_fixture("tampered");
    for entry in fs::read_dir(&path).unwrap() {
        let file = entry.unwrap().path();
        let original = fs::read(&file).unwrap();
        let mut changed = original.clone();
        changed[0] ^= 1;
        fs::write(&file, changed).unwrap();
        assert!(
            Pack::open(&path, FIXTURE_PIN).is_err(),
            "{}",
            file.display()
        );
        fs::write(&file, original).unwrap();
    }
    assert!(Pack::open(&path, FIXTURE_PIN).is_ok());
}

#[test]
fn rehashed_projection_rejects_nested_reveal_fields() {
    let temp = Temp::new();
    let path = temp.copy_fixture("leak");
    let pin = repin(&path, "forecast-12.json", |pack| {
        pack["rows"][0]["claims"]["m3"]["evidence"]["first_final_anda_date"] = json!("2014-02-19");
    });
    let error = Pack::open(path, &pin).unwrap_err().to_string();
    assert!(
        error.contains("unknown field") && error.contains("first_final_anda_date"),
        "{error}"
    );
}

#[test]
fn rehashed_projection_rejects_post_cutoff_sources() {
    let temp = Temp::new();
    let path = temp.copy_fixture("later");
    let pin = repin(&path, "pack.json", |pack| {
        let source = &mut pack["sources"][1];
        source["evidence_through"] = json!("2014-02-19");
        source["published_on"] = json!("2014-02-19");
        source["retrieved_on"] = json!("2014-02-19");
    });
    let error = Pack::open(path, &pin).unwrap_err().to_string();
    assert!(error.contains("post-cutoff default source"), "{error}");
}

#[test]
fn reveal_cannot_be_added_to_default_inventory() {
    let temp = Temp::new();
    let path = temp.copy_fixture("extra");
    fs::copy(fixture().join("reveal.json"), path.join("reveal.json")).unwrap();
    let error = Pack::open(&path, FIXTURE_PIN).unwrap_err().to_string();
    assert!(error.contains("Unexpected pack entry"), "{error}");
    let manifest = edit_json(&path.join("manifest.json"), |manifest| {
        manifest["files"]["../reveal.json"] = json!({"sha256": REVEAL_PIN, "size_bytes": 1});
    });
    let error = Pack::open(path, &sha256(&manifest))
        .unwrap_err()
        .to_string();
    assert!(
        error.contains("unknown field") && error.contains("../reveal.json"),
        "{error}"
    );
}

#[test]
fn rehashed_pack_with_invalid_rights_or_slots_is_rejected() {
    let temp = Temp::new();
    let path = temp.copy_fixture("rights");
    let pin = repin(&path, "rights.json", |pack| {
        pack["fields"][1]["commercial_use"] = json!(false);
    });
    let error = Pack::open(path, &pin).unwrap_err().to_string();
    assert!(error.contains("Invalid field rights"), "{error}");
    let path = temp.copy_fixture("reject-queue");
    let pin = repin(&path, "queue-12.json", |pack| {
        pack["slots"][0]["drug_id"] = json!("FICTIONAL SAMPLE 2");
    });
    let error = Pack::open(path, &pin).unwrap_err().to_string();
    assert!(error.contains("Invalid M3 queue slots"), "{error}");
}

#[test]
fn rollback_restores_previous_pack_after_failed_activation() {
    let temp = Temp::new();
    let store_path = temp.0.join("store");
    let first = fixture().join("default");
    let second = temp.copy_fixture("second");
    let second_pin = later_version(&second);
    let bad = temp.copy_fixture("bad");
    fs::write(bad.join("NOTICE"), b"tampered").unwrap();

    let store = Store::new(&store_path).unwrap();
    assert!(store.active().unwrap().is_none());
    assert!(store.rollback().is_err());
    store.activate(first, FIXTURE_PIN).unwrap();
    store.activate(&second, &second_pin).unwrap();
    store.activate(&second, &second_pin).unwrap();
    let before = fs::read(store_path.join("state.json")).unwrap();
    assert!(store.activate(bad, FIXTURE_PIN).is_err());
    assert_eq!(before, fs::read(store_path.join("state.json")).unwrap());
    assert_eq!(
        store.active().unwrap().unwrap().manifest_sha256(),
        second_pin
    );
    assert_eq!(store.rollback().unwrap().manifest_sha256(), FIXTURE_PIN);
    assert_eq!(
        Store::new(&store_path)
            .unwrap()
            .active()
            .unwrap()
            .unwrap()
            .manifest_sha256(),
        FIXTURE_PIN
    );
}

#[test]
fn rollback_refuses_corrupt_previous_pack_without_switching() {
    let temp = Temp::new();
    let store_path = temp.0.join("store");
    let second = temp.copy_fixture("second");
    let second_pin = later_version(&second);
    let store = Store::new(&store_path).unwrap();
    store
        .activate(fixture().join("default"), FIXTURE_PIN)
        .unwrap();
    store.activate(second, &second_pin).unwrap();
    let before = fs::read(store_path.join("state.json")).unwrap();
    fs::write(
        store_path.join("packs").join(FIXTURE_PIN).join("NOTICE"),
        b"tampered",
    )
    .unwrap();
    assert!(store.rollback().is_err());
    assert_eq!(before, fs::read(store_path.join("state.json")).unwrap());
    assert_eq!(
        store.active().unwrap().unwrap().manifest_sha256(),
        second_pin
    );
}

const REPLAY_PIN: &str = "78cf25b6bd2f487c0f1b2cdeb8a9c00d481106414f25ced98f7f0b18535b8646";

fn historical() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../../data-pack/fixtures/historical-replay-v1")
}

#[test]
fn three_historical_cases_keep_every_reveal_field_out_of_default() {
    use crate::ReplayClassification::{Catch, FalseAlarm, Miss};
    let root = historical();
    let pack = Pack::open(root.join("default"), REPLAY_PIN).unwrap();
    assert_eq!(pack.metadata().kind, Kind::Replay);
    assert_eq!(pack.replay_cases().len(), 3);
    assert!(pack.forecast(24).is_none());
    assert!(pack.queue(24).is_none());
    assert_eq!(pack.metadata().sources.len(), 1);
    let cases = [
        (
            "A8910SQJ1U",
            "9fc3933568c057c83cb9eb816e7a960fe8c913dfb6b81a7e77fc21dacc07af40",
            Miss,
            Some("2014-04-02"),
            1,
        ),
        (
            "AZV954TZ9N",
            "4469879eaf2d75d7f7a6cc98f4ad41af0a396be11f8af4dc71a9d010e7f08fe5",
            FalseAlarm,
            None,
            8,
        ),
        (
            "U188XYD42P",
            "f71991333f2d9b73919c0396f6b1d9ad0e0d82ef5b81dbf86383306788c2fd4c",
            Catch,
            Some("2014-02-18"),
            4,
        ),
    ];
    for (unii, pin, label, event, product_count) in cases {
        let drug = format!("U:{unii}");
        let case = pack.replay_case(&drug).unwrap();
        assert_eq!(case.listed_products.len(), product_count);
        let claims = [&case.products_evidence, &case.patent_evidence];
        assert_ne!(claims[0].claim_id, claims[1].claim_id);
        for claim in claims {
            let src = pack.source_for(claim).unwrap();
            assert_eq!(src.source_id, "orange-book-2013-08");
            assert!(src.published_on <= pack.metadata().cutoff);
            assert!(src.evidence_through <= pack.metadata().cutoff);
        }
        let reveal_file = root.join(format!("reveals/{unii}.json"));
        let reveal = pack.reveal_replay(&reveal_file, pin, &drug, 24).unwrap();
        assert_eq!(reveal.classification, label);
        assert_eq!(reveal.first_final_anda_date.as_deref(), event);
        assert_eq!(reveal.sources.len(), 1 + usize::from(event.is_some()));
        assert!(pack.reveal_replay(&reveal_file, pin, &drug, 12).is_err());
        assert!(
            pack.reveal_replay(&reveal_file, REPLAY_PIN, &drug, 24)
                .is_err()
        );
        let other = if unii == "AZV954TZ9N" {
            "U:A8910SQJ1U"
        } else {
            "U:AZV954TZ9N"
        };
        assert!(pack.reveal_replay(&reveal_file, pin, other, 24).is_err());

        for raw in pack.bytes.values() {
            let text = std::str::from_utf8(raw).unwrap();
            for forbidden in [
                "first_final_anda_date",
                "classification",
                "development_rank",
                "development_queue_size",
                "091464",
                "077437",
                "false_alarm",
                "app.dated_count",
            ] {
                assert!(!text.contains(forbidden), "{drug}: {forbidden}");
            }
            if let Some(date) = event {
                assert!(!text.contains(date));
            }
            for entry in &reveal.sources {
                let source = &entry.source;
                assert!(pack.source_for(&entry.evidence).is_none());
                assert!(!text.contains(&source.source_id));
                assert!(!text.contains(source.canonical_url.as_ref().unwrap()));
                assert!(!text.contains(&source.sha256));
                assert!(!text.contains(&entry.evidence.claim_id));
                assert!(!text.contains(&entry.evidence.locator));
            }
        }
    }
}

#[test]
fn historical_pack_rejects_rehashed_leaks_and_rolls_back() {
    let temp = Temp::new();
    let root = historical().join("default");
    let store = Store::new(temp.0.join("store")).unwrap();
    store
        .activate(fixture().join("default"), FIXTURE_PIN)
        .unwrap();
    store.activate(&root, REPLAY_PIN).unwrap();

    let edited = temp.0.join("edited");
    fs::create_dir(&edited).unwrap();
    for entry in fs::read_dir(&root).unwrap() {
        let entry = entry.unwrap();
        fs::copy(entry.path(), edited.join(entry.file_name())).unwrap();
    }
    let pin = repin(&edited, "replay.json", |value| {
        value[0]["products_evidence"]["locator"] = json!("line:9619 ANDA091464 2014-04-02");
    });
    assert!(store.activate(&edited, &pin).is_err());
    assert_eq!(
        store.active().unwrap().unwrap().manifest_sha256(),
        REPLAY_PIN
    );
    assert_eq!(store.rollback().unwrap().manifest_sha256(), FIXTURE_PIN);

    let pin = repin(&edited, "pack.json", |value| {
        value["sources"][0]["published_on"] = json!("2014-02-18");
    });
    assert!(
        Pack::open(&edited, &pin)
            .unwrap_err()
            .to_string()
            .contains("source date")
    );
}

#[test]
#[ignore = "requires the rebuilt public Track A pack; see data-pack/VERIFY.md"]
fn full_track_a_name_queries() {
    let path = std::env::var_os("MW_PACK_NAMED_TRACK_A")
        .expect("Point MW_PACK_NAMED_TRACK_A at the rebuilt pack");
    let pack = Pack::open(
        path,
        "1d805449d78fb10eef478d269bd50ec0b5f73ef38f02df88fc769b11fc1f688a",
    )
    .unwrap();
    let catalog = pack.name_catalog().unwrap();
    assert_eq!(catalog.rows.len(), 639);
    assert_eq!(pack.identities().len(), 651);
    assert!(pack.identities().iter().all(|row| {
        pack.display_name(&row.drug_id)
            .is_some_and(|name| !name.is_empty() && !name.contains("U:"))
    }));
    for (query, expected) in [
        (" Ozempic ", "U:53AXN4NNHX"),
        ("Xalkori", "U:53AH36668S"),
        ("Lynparza", "U:WOH1JD9AR8"),
        ("Mereletinib", "U:3C06JJ0Z2O"),
        ("dolutegrav", "U:DKO1W9H7M1"),
        ("LENVATINIB", "U:EE083865G2"),
        ("RUXOLITINIB", "U:82S8X8XX8H"),
        (
            "vilanterol + Fluticasone  furoate",
            "U:028LZY775B|U:JS86977WNV",
        ),
        ("DOXACURIUM CHLORIDE", "DOXACURIUM CHLORIDE"),
        (
            "sodium bicarbonate + tartaric acid",
            "E:SODIUM BICARBONATE|TARTARIC ACID",
        ),
    ] {
        assert_eq!(
            pack.search_identities(query)
                .first()
                .map(|row| row.drug_id.as_str()),
            Some(expected),
            "{query}"
        );
    }
    assert!(pack.search_identities("   ").is_empty());
    assert!(
        pack.search_identities("no such substance 123999")
            .is_empty()
    );
}
