use super::{Result, RightsView};
use mw_pack::{Evidence, Pack, ReplayClassification, RightsEntry, Source};
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, path::Path};

#[derive(Deserialize)]
struct ReplayPins {
    packs: BTreeMap<String, String>,
    reveals: BTreeMap<String, String>,
}

#[derive(Serialize)]
pub struct ReplayCaseSummary<'a> {
    pub drug_id: &'a str,
    pub display_name: &'a str,
}

#[derive(Serialize)]
pub struct ReplaySummary<'a> {
    pub release_id: &'a str,
    pub release_version: &'a str,
    pub as_of: &'a str,
    pub window_months: u8,
    pub manifest_sha256: &'a str,
    pub case_count: usize,
}

#[derive(Serialize)]
pub struct ReplayListView<'a> {
    pub summary: ReplaySummary<'a>,
    pub cases: Vec<ReplayCaseSummary<'a>>,
}

#[derive(Serialize)]
pub struct ReplayCaseView<'a> {
    pub summary: ReplaySummary<'a>,
    pub drug_id: &'a str,
    pub display_name: &'a str,
    pub listed_products: &'a [String],
    pub listed_us_patent: &'a str,
    pub citations: Vec<ReplayCitation>,
}

#[derive(Debug, Serialize)]
pub struct ReplayRevealView {
    pub drug_id: String,
    pub classification: ReplayClassification,
    pub first_final_anda_date: Option<String>,
    pub window_end: String,
    pub development_rank: u16,
    pub development_queue_size: u16,
    pub citations: Vec<ReplayCitation>,
}

#[derive(Debug, Serialize)]
pub struct ReplayCitation {
    pub n: usize,
    pub claim_id: String,
    pub locator: String,
    pub role: mw_pack::Role,
    pub verification: mw_pack::Verification,
    pub source: serde_json::Value,
    pub rights: RightsView,
}

fn citation(n: usize, evidence: &Evidence, source: &Source, rights: &RightsEntry, historical_default: bool) -> ReplayCitation {
    let mut source = serde_json::to_value(source).expect("serializable source");
    if historical_default {
        source.as_object_mut().expect("source object").remove("retrieved_on");
    }
    ReplayCitation {
        n,
        claim_id: evidence.claim_id.clone(),
        locator: evidence.locator.clone(),
        role: evidence.role,
        verification: evidence.verification,
        source,
        rights: RightsView {
            id: rights.id.clone(),
            license: rights.license.clone(),
            terms_url: rights.terms_url.clone(),
            attribution: rights.attribution.clone(),
        },
    }
}

pub struct ReplaySession {
    pack: Pack,
    reveal_pins: BTreeMap<String, String>,
}

impl ReplaySession {
    pub fn open(default_dir: impl AsRef<Path>, pins: &str) -> Result<Self> {
        let pins: ReplayPins = serde_json::from_str(pins)?;
        let pin = pins.packs.get("historical-replay-v1").ok_or("Missing historical replay pin")?;
        let pack = Pack::open(default_dir, pin)?;
        if pack.metadata().kind != mw_pack::Kind::Replay {
            return Err("Invalid replay default inventory".into());
        }
        Ok(Self { pack, reveal_pins: pins.reveals })
    }

    fn summary(&self) -> ReplaySummary<'_> {
        let meta = self.pack.metadata();
        ReplaySummary {
            release_id: &meta.release_id,
            release_version: &meta.release_version,
            as_of: &meta.cutoff,
            window_months: meta.horizons[0].months,
            manifest_sha256: self.pack.manifest_sha256(),
            case_count: self.pack.replay_cases().len(),
        }
    }

    pub fn list(&self) -> ReplayListView<'_> {
        ReplayListView {
            summary: self.summary(),
            cases: self.pack.replay_cases().iter().map(|case| ReplayCaseSummary {
                drug_id: &case.drug_id,
                display_name: &case.display_name,
            }).collect(),
        }
    }

    pub fn case(&self, case_id: &str) -> Option<ReplayCaseView<'_>> {
        let case = self.pack.replay_case(case_id)?;
        let source = &self.pack.metadata().sources[0];
        let rights = &self.pack.rights().fields[0];
        let citations = [&case.products_evidence, &case.patent_evidence]
            .into_iter().enumerate().map(|(i, evidence)| citation(i + 1, evidence, source, rights, true)).collect();
        Some(ReplayCaseView {
            summary: self.summary(),
            drug_id: &case.drug_id,
            display_name: &case.display_name,
            listed_products: &case.listed_products,
            listed_us_patent: &case.listed_us_patent,
            citations,
        })
    }

    pub fn reveal(&self, dir: impl AsRef<Path>, case_id: &str) -> Result<ReplayRevealView> {
        let case = self.pack.replay_case(case_id).ok_or("Unknown replay identity")?;
        let pin = self.reveal_pins.get(case_id).ok_or("Missing historical reveal pin")?;
        let unii = case.drug_id.strip_prefix("U:").ok_or("Invalid replay identity")?;
        let path = dir.as_ref().join(format!("{unii}.json"));
        let horizon = &self.pack.metadata().horizons[0];
        let verified = self.pack.reveal_replay(path, pin, case_id, horizon.months)?;
        Ok(ReplayRevealView {
            drug_id: verified.drug_id,
            classification: verified.classification,
            first_final_anda_date: verified.first_final_anda_date,
            window_end: horizon.ends_on.clone(),
            development_rank: verified.development_rank,
            development_queue_size: verified.development_queue_size,
            citations: verified.sources.iter().enumerate().map(|(i, row)| {
                citation(i + 3, &row.evidence, &row.source, &row.rights, false)
            }).collect(),
        })
    }
}
