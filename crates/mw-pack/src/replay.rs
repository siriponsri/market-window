use crate::{
    Evidence, Kind, MAX_MANIFEST, Metadata, Pack, Result, Rights, RightsEntry, Role, Source,
    Verification, is_digest, read_regular, require, roundtrip_day, sha256, verify_dates,
};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::Path;

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ReplayCase {
    pub drug_id: String,
    pub display_name: String,
    pub listed_products: Vec<String>,
    pub listed_us_patent: String,
    pub products_evidence: Evidence,
    pub patent_evidence: Evidence,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct ReplayReveal {
    pub schema_version: u8,
    pub default_manifest_sha256: String,
    pub release_id: String,
    pub drug_id: String,
    pub horizon_months: u8,
    pub classification: ReplayClassification,
    #[serde(deserialize_with = "Deserialize::deserialize")]
    pub first_final_anda_date: Option<String>,
    pub development_rank: u16,
    pub development_queue_size: u16,
    pub sources: Vec<RevealSource>,
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum ReplayClassification {
    Miss,
    Catch,
    FalseAlarm,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct RevealSource {
    pub source: Source,
    pub rights: RightsEntry,
    pub evidence: Evidence,
}

pub(crate) fn verify_metadata(meta: &Metadata) -> Result<()> {
    let [source] = meta.sources.as_slice() else {
        return Err("Unexpected replay default source inventory".into());
    };
    verify_dates(source)?;
    require(
        meta.release_id == "replay-20140101"
            && meta.release_version == "1.0.0"
            && meta.cutoff == "2014-01-01"
            && meta.outcome_status == "historical_replay"
            && meta.freeze.is_none()
            && source.published_on <= meta.cutoff
            && source.source_id == "orange-book-2013-08",
        "Invalid replay edition or default source date",
    )
}

pub(crate) fn verify_default(
    bytes: &BTreeMap<&'static str, Vec<u8>>,
    rights: &Rights,
) -> Result<Vec<ReplayCase>> {
    // This boxed edition admits one reviewed, closed projection. Pins also guard ordinary
    // string fields, where a structurally valid edit could otherwise smuggle later facts.
    for (member, pin) in [
        (
            "pack.json",
            "902312bcf6e62ed108bbf928b920bb48f0764f8fdeee7ce24daeb8802cdc5c1c",
        ),
        (
            "replay.json",
            "6618f299eeb39b0db7bc9a28521c01f74810c39d555b35fe53aba37f8452f0f4",
        ),
        (
            "rights.json",
            "81c5610b944da514d9bc4b6308f4c4d955f4520adb1112e7bd6b67095996799b",
        ),
        (
            "LICENSE",
            "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30",
        ),
    ] {
        require(
            sha256(&bytes[member]) == pin,
            format!("Unpinned replay default member: {member}"),
        )?;
    }
    require(
        rights
            .fields
            .iter()
            .all(|grant| grant.redistribution && grant.commercial_use),
        "Replay contains unapproved rights",
    )?;
    Ok(serde_json::from_slice(&bytes["replay.json"])?)
}

pub(crate) fn reveal(
    pack: &Pack,
    path: &Path,
    pin: &str,
    drug: &str,
    months: u8,
) -> Result<ReplayReveal> {
    let meta = pack.metadata();
    let horizon = &meta.horizons[0];
    require(
        meta.kind == Kind::Replay && months == horizon.months,
        "Unknown replay horizon",
    )?;
    let bytes = read_regular(path, MAX_MANIFEST)?;
    require(
        is_digest(pin) && sha256(&bytes) == pin,
        "Reveal SHA-256 mismatch",
    )?;
    let reveal: ReplayReveal = serde_json::from_slice(&bytes)?;
    require(
        reveal.schema_version == 1
            && reveal.default_manifest_sha256 == pack.manifest_sha256()
            && reveal.release_id == meta.release_id
            && reveal.drug_id == drug
            && reveal.horizon_months == months,
        "Reveal belongs to another selection",
    )?;

    let event = reveal.first_final_anda_date.as_deref();
    let queued = reveal.development_rank <= reveal.development_queue_size;
    let classification = match (queued, event) {
        (true, Some(_)) => ReplayClassification::Catch,
        (false, Some(_)) => ReplayClassification::Miss,
        (true, None) => ReplayClassification::FalseAlarm,
        (false, None) => return Err("Unsupported replay stratum".into()),
    };
    require(
        reveal.development_rank > 0
            && reveal.development_queue_size == 108
            && reveal.classification == classification
            && event.is_none_or(|date| {
                roundtrip_day(date).is_some()
                    && date > meta.cutoff.as_str()
                    && date <= horizon.ends_on.as_str()
            })
            && reveal.sources.len() == 1 + usize::from(event.is_some()),
        "Invalid historical result scope",
    )?;

    let outcome = &reveal.sources[0];
    require(
        outcome.source.source_id == "evp-development"
            && outcome.source.evidence_through >= horizon.ends_on
            && outcome.rights.license == "Apache-2.0"
            && outcome.evidence.claim_id == format!("evp/{drug}/{months}"),
        "Invalid development outcome source",
    )?;
    if let Some(date) = event {
        let letter = &reveal.sources[1];
        require(
            letter.source.source_id == "fda-approval-letter"
                && letter.source.evidence_through == date
                && letter.source.issuer == "US FDA"
                && letter.rights.license == "US government public domain"
                && letter.evidence.claim_id == format!("letter/{drug}/{months}"),
            "Invalid historical approval letter",
        )?;
    }
    for row in &reveal.sources {
        verify_dates(&row.source)?;
        require(
            row.source.published_on > meta.cutoff
                && is_digest(&row.source.sha256)
                && row
                    .source
                    .canonical_url
                    .as_deref()
                    .is_some_and(|url| url.starts_with("https://"))
                && row.source.source_id == row.rights.id
                && row.source.source_id == row.evidence.source_id
                && row.rights.redistribution
                && row.rights.commercial_use
                && !row.evidence.locator.trim().is_empty()
                && row.evidence.role == Role::Observed
                && row.evidence.verification == Verification::HashMatched,
            "Invalid later evidence or rights",
        )?;
    }
    Ok(reveal)
}
