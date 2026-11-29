//! The default reader opens only verified, closed projections.

mod names;
mod replay;
mod schema;
mod store;
#[cfg(test)]
mod tests;

pub use names::{NameCatalog, SubstanceNames, Synonym};
pub use replay::{ReplayCase, ReplayClassification, ReplayReveal, RevealSource};
pub use schema::{
    Evidence, Forecast, ForecastClaims, ForecastRow, Freeze, Horizon, Identity, IdentityEvidence,
    Kind, Metadata, ModelClaim, Queue, QueueSlot, Reveal, Rights, RightsEntry, Role, Source,
    Verification,
};
pub use store::Store;

use schema::{Manifest, RosterRow};
use sha2::{Digest, Sha256};
use std::collections::BTreeMap;
use std::fmt::Write;
use std::fs::{self, File, Metadata as FsMetadata};
use std::io::{BufRead, Read};
use std::path::Path;

pub type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;

const MAX_MANIFEST: u64 = 16 * 1024;
const MAX_MEMBER: u64 = 8 * 1024 * 1024;
const MAX_TOTAL: u64 = 32 * 1024 * 1024;
const TRACK_A_CUTOFF: &str = "2026-11-27";
const TRACK_A_PUBLISHED: &str = "2026-11-28";
const DOI: &str = "https://doi.org/10.5281/zenodo.24629100";
const ARCHIVE_SHA: &str = "acb533afb45f34f40d2ece2b97bc72b2b08fc3f6919fd73e1eb7064bf6e8049a";
const RELEASE_SHA: &str = "879d27d9e60fb141d0e46ec2bc17aad3de61938460e678e7178841a8d2ca6d76";
const FREEZE_SHA: &str = "8a78b318a8791649edbee2daab12a4db2d8aa72e33758cd27ae2145a9114c38d";
const SOURCES: [(&str, &str, &str); 5] = [
    (
        "roster",
        "roster.jsonl",
        "31d35d30854006586bf0e9642e6b4abb5f11def7b3da2138599323292173597c",
    ),
    (
        "identity",
        "identity.json",
        "00d821207939472eed783771b3d60dc4a1a2493ec32e591f671a69f0c6b846a9",
    ),
    (
        "b1",
        "B1_predictions.jsonl",
        "03512b32026d929e8cdcce2a352bfbdafef0d90473330e7177b6e6ca36346c13",
    ),
    (
        "m1",
        "M1_predictions.jsonl",
        "a89086db767ba27e8c15927138c6c2eff2d0b52217679f0bee89c18b9997edd0",
    ),
    (
        "m3",
        "M3_predictions.jsonl",
        "cee7d7a4f77dd57424b7420ccb5c7b5c48dda68a067242bebe52fee45598d410",
    ),
];

pub fn sha256(bytes: &[u8]) -> String {
    let mut hex = String::with_capacity(64);
    for byte in Sha256::digest(bytes) {
        write!(hex, "{byte:02x}").expect("String writes are infallible");
    }
    hex
}

fn require(condition: bool, message: impl Into<String>) -> Result<()> {
    if condition {
        Ok(())
    } else {
        Err(message.into().into())
    }
}

fn is_digest(text: &str) -> bool {
    text.len() == 64
        && text
            .bytes()
            .all(|c| c.is_ascii_digit() || (b'a'..=b'f').contains(&c))
}

#[cfg(windows)]
fn is_link(metadata: &FsMetadata) -> bool {
    use std::os::windows::fs::MetadataExt;
    // Includes junctions, which aren't all represented by FileType::is_symlink.
    metadata.file_attributes() & 0x400 != 0
}

#[cfg(not(windows))]
fn is_link(metadata: &FsMetadata) -> bool {
    metadata.file_type().is_symlink()
}

fn check_dir(path: &Path) -> Result<()> {
    let meta = fs::symlink_metadata(path)?;
    require(
        meta.is_dir() && !is_link(&meta),
        format!("Expected regular directory: {}", path.display()),
    )
}

fn read_regular(path: &Path, cap: u64) -> Result<Vec<u8>> {
    let meta = fs::symlink_metadata(path)?;
    require(
        meta.is_file() && !is_link(&meta),
        format!("Expected regular file: {}", path.display()),
    )?;
    require(
        meta.len() <= cap,
        format!("File exceeds size limit: {}", path.display()),
    )?;
    let mut bytes = Vec::new();
    File::open(path)?.take(cap + 1).read_to_end(&mut bytes)?;
    require(
        bytes.len() as u64 <= cap,
        format!("File exceeds size limit: {}", path.display()),
    )?;
    Ok(bytes)
}

fn roundtrip_day(value: &str) -> Option<(u32, u32, u32)> {
    let bytes = value.as_bytes();
    if bytes.len() != 10
        || bytes[4] != b'-'
        || bytes[7] != b'-'
        || bytes
            .iter()
            .enumerate()
            .any(|(i, c)| i != 4 && i != 7 && !c.is_ascii_digit())
    {
        return None;
    }
    let year = value[..4].parse::<u32>().ok()?;
    let month = value[5..7].parse::<u32>().ok()?;
    let day = value[8..].parse::<u32>().ok()?;
    let last = match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if year % 4 == 0 && (year % 100 != 0 || year % 400 == 0) => 29,
        2 => 28,
        _ => return None,
    };
    (year != 0 && (1..=last).contains(&day)).then_some((year, month, day))
}

fn semver(value: &str) -> bool {
    let parts: Vec<_> = value.split('.').collect();
    parts.len() == 3
        && parts
            .iter()
            .all(|part| part.parse::<u32>().is_ok_and(|n| n.to_string() == *part))
}

fn verify_dates(source: &Source) -> Result<()> {
    require(
        [
            &source.evidence_through,
            &source.published_on,
            &source.retrieved_on,
        ]
        .iter()
        .all(|value| roundtrip_day(value).is_some())
            && source.evidence_through <= source.published_on
            && source.published_on <= source.retrieved_on,
        format!("Invalid source dates: {}", source.source_id),
    )
}

fn verify_metadata(meta: &Metadata) -> Result<usize> {
    let (year, month, day) = roundtrip_day(&meta.cutoff).ok_or("Invalid forecast cutoff")?;
    require(
        meta.schema_version == 1
            && semver(&meta.release_version)
            && meta.jurisdiction == "US"
            && meta.endpoint == "first_final_us_generic_approval",
        "Unsupported pack metadata",
    )?;
    let expected_months: &[u8] = if meta.kind == Kind::Replay {
        &[24]
    } else {
        &[12, 24]
    };
    require(
        meta.horizons.len() == expected_months.len(),
        "Invalid horizon inventory",
    )?;
    for (&months, horizon) in expected_months.iter().zip(&meta.horizons) {
        let expected = format!("{:04}-{month:02}-{day:02}", year + u32::from(months) / 12);
        require(
            horizon.months == months
                && horizon.ends_on == expected
                && roundtrip_day(&horizon.ends_on).is_some(),
            "Invalid horizon endpoint",
        )?;
    }
    if meta.kind == Kind::Replay {
        replay::verify_metadata(meta)?;
        return Ok(0);
    }
    let track_a = meta.kind == Kind::TrackA;
    if track_a {
        let freeze = meta.freeze.as_ref().ok_or("Missing Track A freeze")?;
        require(
            meta.release_id == "track-a-20261127"
                && meta.cutoff == TRACK_A_CUTOFF
                && meta.outcome_status == "pending"
                && matches!(meta.release_version.as_str(), "1.0.0" | "1.1.0")
                && freeze.tag == "loe-track-a-freeze-20261127"
                && freeze.archive_sha256 == ARCHIVE_SHA
                && freeze.release_sha256 == RELEASE_SHA
                && freeze.freeze_sha256 == FREEZE_SHA,
            "Unexpected Track A freeze or release",
        )?;
    } else {
        require(
            meta.release_id == "fictional-replay"
                && meta.outcome_status == "historical_replay"
                && meta.freeze.is_none(),
            "Invalid fictional replay metadata",
        )?;
    }
    require(
        meta.sources.len() == SOURCES.len(),
        "Unexpected default source inventory",
    )?;
    for ((id, member, pin), source) in SOURCES.into_iter().zip(&meta.sources) {
        verify_dates(source)?;
        require(
            source.source_id == id
                && source.member == member
                && source.edition
                    == if track_a {
                        "1.0.0"
                    } else {
                        &meta.release_version
                    }
                && source.evidence_through <= meta.cutoff
                && is_digest(&source.sha256),
            format!("Invalid or post-cutoff default source: {id}"),
        )?;
        if track_a {
            require(
                source.sha256 == pin
                    && source.canonical_url.as_deref() == Some(DOI)
                    && source.published_on == TRACK_A_PUBLISHED
                    && source.issuer == "Patent-to-Pilot / LOE-Bench",
                format!("Unpinned Track A source: {id}"),
            )?;
        } else {
            require(
                source.published_on <= meta.cutoff
                    && source.canonical_url.is_none()
                    && source.issuer == "Market Window fictional fixture",
                format!("Invalid default fixture source: {id}"),
            )?;
        }
    }
    Ok(if track_a { 651 } else { 5 })
}

fn verify_rights(rights: &Rights, track_a: bool, named: bool) -> Result<()> {
    let rules = [
        (
            "project",
            "pack.json#metadata roster.jsonl#* identities.json#drug_id identities.json#evidence forecast-*.json#* queue-*.json#*",
            "Apache-2.0",
        ),
        (
            "identity",
            "identities.json#active_moiety_unii identities.json#normalized_names identities.json#nda_ids",
            if track_a {
                "CC0-1.0 AND Apache-2.0"
            } else {
                "Apache-2.0"
            },
        ),
        (
            "unknown",
            "identities.json#salt identities.json#route identities.json#form identities.json#strength",
            "Apache-2.0",
        ),
        (
            "documentation",
            "pack.json#sources rights.json#* manifest.json#* LICENSE#* NOTICE#* SOURCE-RECIPES.md#*",
            "Apache-2.0",
        ),
    ];
    require(
        rights.fields.len() == rules.len() + usize::from(named),
        "Incomplete rights coverage",
    )?;
    for ((id, fields, license), entry) in rules.into_iter().zip(&rights.fields) {
        let terms = if id == "identity" && track_a {
            DOI
        } else {
            "https://www.apache.org/licenses/LICENSE-2.0"
        };
        require(
            entry.id == id
                && entry
                    .fields
                    .iter()
                    .map(String::as_str)
                    .eq(fields.split_whitespace())
                && entry.license == license
                && entry.terms_url == terms
                && !entry.attribution.trim().is_empty()
                && entry.redistribution
                && entry.commercial_use,
            format!("Invalid field rights: {id}"),
        )?;
    }
    if named {
        names::verify_rights(&rights.fields[rules.len()])?;
    }
    let [excluded] = rights.exclusions.as_slice() else {
        return Err("Missing rights exclusion".into());
    };
    require(
        excluded.id == "nber"
            && excluded.fields == ["raw_archive", "derived_fields"]
            && excluded.license == "NBER site terms"
            && excluded.terms_url == "https://www.nber.org/terms-and-conditions"
            && !excluded.attribution.trim().is_empty()
            && !excluded.redistribution
            && !excluded.commercial_use,
        "Invalid NBER exclusion",
    )
}

fn verify_evidence(
    evidence: &Evidence,
    claim_id: &str,
    source: &str,
    locator: &str,
    role: Role,
    kind: Kind,
) -> Result<()> {
    let state = if kind == Kind::TrackA {
        Verification::HashMatched
    } else {
        Verification::Synthetic
    };
    require(
        evidence.claim_id == claim_id
            && evidence.source_id == source
            && evidence.locator == locator
            && evidence.role == role
            && evidence.verification == state,
        format!("Invalid evidence reference for {claim_id}"),
    )
}

fn is_name(key: &str) -> bool {
    !key.is_empty()
        && key.len() <= 128
        && key.trim() == key
        && key
            .bytes()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == b' ')
}

fn verify_identity(row: &Identity, line: usize, kind: Kind) -> Result<()> {
    let key = &row.drug_id;
    let mut names = Vec::new();
    let mut uniis = Vec::new();
    for part in key.split('|') {
        if let Some(unii) = part.strip_prefix("U:") {
            require(
                unii.len() == 10
                    && unii
                        .bytes()
                        .all(|c| c.is_ascii_digit() || c.is_ascii_uppercase()),
                format!("Invalid UNII in {key}"),
            )?;
            uniis.push(unii);
        } else {
            let name = part.strip_prefix("E:").unwrap_or(part);
            require(is_name(name), format!("Invalid identity name in {key}"))?;
            names.push(name);
        }
    }
    require(
        row.normalized_names == names && row.active_moiety_unii == uniis,
        format!("Identity components disagree with key: {key}"),
    )?;
    require(
        row.nda_ids.windows(2).all(|ids| ids[0] < ids[1])
            && row.nda_ids.iter().all(|id| {
                id.strip_prefix("NDA").is_some_and(|suffix| {
                    suffix.len() == 6 && suffix.bytes().all(|c| c.is_ascii_digit())
                })
            }),
        format!("Invalid frozen NDA references: {key}"),
    )?;
    verify_evidence(
        &row.evidence.roster,
        &format!("roster/{key}"),
        "roster",
        &format!("line:{line}"),
        Role::Observed,
        kind,
    )?;
    verify_evidence(
        &row.evidence.applications,
        &format!("identity/{key}"),
        "identity",
        &format!("/roster_nda_ids/{key}"),
        Role::Observed,
        kind,
    )
}

fn verify_arm(forecast: &Forecast, arm: &str, capacity: usize) -> Result<Vec<QueueSlot>> {
    let mut ranked: Vec<_> = forecast
        .rows
        .iter()
        .map(|row| {
            let claim = match arm {
                "b1" => &row.claims.b1,
                "m1" => &row.claims.m1,
                _ => &row.claims.m3,
            };
            (&row.drug_id, claim)
        })
        .collect();
    ranked.sort_by(|a, b| {
        b.1.native
            .partial_cmp(&a.1.native)
            .expect("verified score")
            .then_with(|| a.0.cmp(b.0))
    });
    let mut selected = Vec::new();
    let mut above = 0;
    for group in ranked.chunk_by(|a, b| a.1.native == b.1.native) {
        let weight = capacity.saturating_sub(above).min(group.len()) as f64 / group.len() as f64;
        for (key, claim) in group {
            require(
                claim.inclusion_probability == weight,
                format!("Invalid {arm} queue weight: {key}"),
            )?;
            if weight > 0.0 {
                selected.push(QueueSlot {
                    drug_id: key.to_string(),
                    rank: above + 1,
                    inclusion_probability: weight,
                });
            }
        }
        above += group.len();
    }
    Ok(selected)
}

/// A pack that has passed byte verification and all default-projection checks.
#[derive(Debug)]
pub struct Pack {
    manifest_sha256: String,
    bytes: BTreeMap<&'static str, Vec<u8>>,
    metadata: Metadata,
    rights: Rights,
    identities: Vec<Identity>,
    forecasts: Vec<Forecast>,
    queues: Vec<Queue>,
    names: Option<NameCatalog>,
    replay_cases: Vec<ReplayCase>,
}

impl Pack {
    /// The caller obtains the expected manifest hash through a trusted release channel.
    pub fn open(directory: impl AsRef<Path>, expected_manifest: &str) -> Result<Self> {
        let directory = directory.as_ref();
        check_dir(directory)?;
        let manifest_bytes = read_regular(&directory.join("manifest.json"), MAX_MANIFEST)?;
        require(
            is_digest(expected_manifest) && sha256(&manifest_bytes) == expected_manifest,
            "Trusted manifest SHA-256 mismatch",
        )?;
        let manifest: Manifest = serde_json::from_slice(&manifest_bytes)?;
        require(manifest.schema_version == 1, "Unsupported manifest version")?;
        let mut bytes = BTreeMap::from([("manifest.json", manifest_bytes)]);
        let mut total = bytes["manifest.json"].len() as u64;
        for (name, pin) in manifest.files.entries() {
            require(
                pin.size_bytes <= MAX_MEMBER && is_digest(&pin.sha256),
                format!("Invalid file pin: {name}"),
            )?;
            total += pin.size_bytes;
            require(total <= MAX_TOTAL, "Pack exceeds size limit")?;
            let content = read_regular(&directory.join(name), pin.size_bytes)?;
            require(
                content.len() as u64 == pin.size_bytes && sha256(&content) == pin.sha256,
                format!("Member size or SHA-256 mismatch: {name}"),
            )?;
            bytes.insert(name, content);
        }
        for entry in fs::read_dir(directory)? {
            let name = entry?.file_name();
            require(
                name.to_str().is_some_and(|name| bytes.contains_key(name)),
                format!("Unexpected pack entry: {}", name.to_string_lossy()),
            )?;
        }
        Self::parse(bytes, expected_manifest)
    }

    fn parse(bytes: BTreeMap<&'static str, Vec<u8>>, manifest: &str) -> Result<Self> {
        let metadata: Metadata = serde_json::from_slice(&bytes["pack.json"])?;
        let size = verify_metadata(&metadata)?;
        let rights: Rights = serde_json::from_slice(&bytes["rights.json"])?;
        if metadata.kind == Kind::Replay {
            require(
                bytes.len() == 5 && bytes.contains_key("replay.json"),
                "Invalid replay default inventory",
            )?;
            let replay_cases = replay::verify_default(&bytes, &rights)?;
            return Ok(Self {
                manifest_sha256: manifest.to_owned(),
                bytes,
                metadata,
                rights,
                identities: Vec::new(),
                forecasts: Vec::new(),
                queues: Vec::new(),
                names: None,
                replay_cases,
            });
        }
        let named = metadata.kind == Kind::TrackA && metadata.release_version == "1.1.0";
        require(
            bytes.len() == 12 + usize::from(named)
                && bytes.contains_key("names.json") == named
                && [
                    "roster.jsonl",
                    "identities.json",
                    "forecast-12.json",
                    "forecast-24.json",
                    "queue-12.json",
                    "queue-24.json",
                    "NOTICE",
                    "SOURCE-RECIPES.md",
                ]
                .iter()
                .all(|name| bytes.contains_key(name)),
            "Invalid forecast pack inventory",
        )?;
        verify_rights(&rights, metadata.kind == Kind::TrackA, named)?;
        let identities: Vec<Identity> = serde_json::from_slice(&bytes["identities.json"])?;
        let forecasts: Vec<Forecast> = vec![
            serde_json::from_slice(&bytes["forecast-12.json"])?,
            serde_json::from_slice(&bytes["forecast-24.json"])?,
        ];
        let queues: Vec<Queue> = vec![
            serde_json::from_slice(&bytes["queue-12.json"])?,
            serde_json::from_slice(&bytes["queue-24.json"])?,
        ];
        require(
            identities.len() == size
                && identities
                    .windows(2)
                    .all(|rows| rows[0].drug_id < rows[1].drug_id),
            "Unexpected or unsorted identity roster",
        )?;
        for (index, row) in identities.iter().enumerate() {
            verify_identity(row, index + 1, metadata.kind)?;
        }
        let raw_roster = &bytes["roster.jsonl"];
        require(
            sha256(raw_roster) == metadata.sources[0].sha256,
            "Canonical roster SHA-256 mismatch",
        )?;
        let mut roster = raw_roster.as_slice().lines();
        for (i, ((h, forecast), queue)) in [12, 24]
            .into_iter()
            .zip(&forecasts)
            .zip(&queues)
            .enumerate()
        {
            require(
                forecast.horizon_months == h
                    && forecast.rows.len() == size
                    && queue.horizon_months == h
                    && queue.arm == "m3"
                    && queue.capacity == size / 5,
                "Invalid forecast roster or queue capacity",
            )?;
            for (j, (row, identity)) in forecast.rows.iter().zip(&identities).enumerate() {
                let frozen: RosterRow =
                    serde_json::from_str(&roster.next().ok_or("Incomplete roster")??)?;
                require(
                    row.drug_id == identity.drug_id
                        && frozen.key == row.drug_id
                        && frozen.horizon_months == h
                        && frozen.t0 == metadata.cutoff,
                    "Roster order or identity mismatch",
                )?;
                for (arm, claim) in row.claims.arms() {
                    require(
                        [claim.native, claim.calibrated, claim.inclusion_probability]
                            .into_iter()
                            .all(|v| (0.0..=1.0).contains(&v)),
                        "Invalid model probability",
                    )?;
                    verify_evidence(
                        &claim.evidence,
                        &format!("{arm}/{}/{h}", row.drug_id),
                        arm,
                        &format!("line:{}", i * size + j + 1),
                        Role::ModelOutput,
                        metadata.kind,
                    )?;
                }
            }
            verify_arm(forecast, "b1", queue.capacity)?;
            verify_arm(forecast, "m1", queue.capacity)?;
            require(
                verify_arm(forecast, "m3", queue.capacity)? == queue.slots,
                "Invalid M3 queue slots",
            )?;
        }
        require(roster.next().is_none(), "Extra roster rows")?;
        let names = bytes
            .get("names.json")
            .map(|raw| names::verify_catalog(raw, &identities, &metadata.cutoff))
            .transpose()?;
        Ok(Self {
            manifest_sha256: manifest.to_owned(),
            bytes,
            metadata,
            rights,
            identities,
            forecasts,
            queues,
            names,
            replay_cases: Vec::new(),
        })
    }

    pub fn manifest_sha256(&self) -> &str {
        &self.manifest_sha256
    }
    pub fn metadata(&self) -> &Metadata {
        &self.metadata
    }
    pub fn rights(&self) -> &Rights {
        &self.rights
    }
    pub fn identities(&self) -> &[Identity] {
        &self.identities
    }
    pub fn identity(&self, key: &str) -> Option<&Identity> {
        let index = self
            .identities
            .binary_search_by_key(&key, |row| row.drug_id.as_str())
            .ok()?;
        Some(&self.identities[index])
    }
    pub fn name_catalog(&self) -> Option<&NameCatalog> {
        self.names.as_ref()
    }

    /// Display the FDA preferred terms for each known moiety and the roster names for name keys.
    pub fn display_name(&self, drug: &str) -> Option<String> {
        let row = self.identity(drug)?;
        Some(names::display_name(row, self.names.as_ref()))
    }

    /// Case-insensitive exact, prefix and substring matches, in that order.
    pub fn search_identities(&self, query: &str) -> Vec<&Identity> {
        names::search(query, &self.identities, self.names.as_ref())
    }

    pub fn replay_cases(&self) -> &[ReplayCase] {
        &self.replay_cases
    }

    pub fn replay_case(&self, drug: &str) -> Option<&ReplayCase> {
        self.replay_cases.iter().find(|case| case.drug_id == drug)
    }

    /// Verify one deliberate historical reveal request without modifying the default reader.
    pub fn reveal_replay(
        &self,
        path: impl AsRef<Path>,
        expected_hash: &str,
        drug: &str,
        months: u8,
    ) -> Result<ReplayReveal> {
        require(
            self.metadata.kind == Kind::Replay,
            "This release has no historical reveal route",
        )?;
        require(self.replay_case(drug).is_some(), "Unknown replay identity")?;
        replay::reveal(self, path.as_ref(), expected_hash, drug, months)
    }

    pub fn forecast(&self, months: u8) -> Option<&Forecast> {
        self.forecasts
            .iter()
            .find(|forecast| forecast.horizon_months == months)
    }
    pub fn queue(&self, months: u8) -> Option<&Queue> {
        self.queues
            .iter()
            .find(|queue| queue.horizon_months == months)
    }
    pub fn source_for(&self, evidence: &Evidence) -> Option<&Source> {
        self.metadata
            .sources
            .iter()
            .find(|source| source.source_id == evidence.source_id)
    }

    /// Explicit request for a separate, pinned fictional outcome for this exact selection.
    pub fn reveal(
        &self,
        path: impl AsRef<Path>,
        expected_hash: &str,
        drug: &str,
        months: u8,
    ) -> Result<Reveal> {
        require(
            self.metadata.kind == Kind::HistoricalFixture,
            "This release has no reveal route",
        )?;
        require(self.identity(drug).is_some(), "Unknown historical identity")?;
        let horizon = self
            .metadata
            .horizons
            .iter()
            .find(|h| h.months == months)
            .ok_or("Unknown horizon")?;
        let bytes = read_regular(path.as_ref(), MAX_MANIFEST)?;
        require(
            is_digest(expected_hash) && sha256(&bytes) == expected_hash,
            "Reveal SHA-256 mismatch",
        )?;
        let reveal: Reveal = serde_json::from_slice(&bytes)?;
        require(
            reveal.schema_version == 1
                && reveal.default_manifest_sha256 == self.manifest_sha256
                && reveal.release_id == self.metadata.release_id
                && reveal.drug_id == drug
                && reveal.horizon_months == months,
            "Reveal belongs to another selection",
        )?;
        let source = &reveal.source;
        verify_dates(source)?;
        require(
            roundtrip_day(&reveal.first_final_anda_date).is_some()
                && reveal.first_final_anda_date > self.metadata.cutoff
                && reveal.first_final_anda_date <= horizon.ends_on
                && source.evidence_through == reveal.first_final_anda_date
                && source.source_id == "outcome"
                && source.member == "fictional-event.json"
                && source.canonical_url.is_none()
                && source.issuer == "Market Window fictional fixture"
                && source.edition == self.metadata.release_version
                && is_digest(&source.sha256),
            "Invalid reveal evidence scope",
        )?;
        verify_evidence(
            &reveal.evidence,
            &format!("outcome/{drug}/{months}"),
            "outcome",
            "/first_final_anda_date",
            Role::Observed,
            self.metadata.kind,
        )?;
        Ok(reveal)
    }
}
