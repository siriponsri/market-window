use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Manifest {
    pub schema_version: u8,
    pub files: Files,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct FilePin {
    pub sha256: String,
    pub size_bytes: u64,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct Files {
    #[serde(rename = "pack.json")]
    pack: FilePin,
    #[serde(rename = "rights.json")]
    rights: FilePin,
    #[serde(rename = "identities.json")]
    identities: FilePin,
    #[serde(rename = "roster.jsonl")]
    roster: FilePin,
    #[serde(rename = "forecast-12.json")]
    forecast_12: FilePin,
    #[serde(rename = "forecast-24.json")]
    forecast_24: FilePin,
    #[serde(rename = "queue-12.json")]
    queue_12: FilePin,
    #[serde(rename = "queue-24.json")]
    queue_24: FilePin,
    #[serde(rename = "LICENSE")]
    license: FilePin,
    #[serde(rename = "NOTICE")]
    notice: FilePin,
    #[serde(rename = "SOURCE-RECIPES.md")]
    recipes: FilePin,
}

impl Files {
    pub fn entries(&self) -> [(&'static str, &FilePin); 11] {
        [
            ("pack.json", &self.pack),
            ("rights.json", &self.rights),
            ("identities.json", &self.identities),
            ("roster.jsonl", &self.roster),
            ("forecast-12.json", &self.forecast_12),
            ("forecast-24.json", &self.forecast_24),
            ("queue-12.json", &self.queue_12),
            ("queue-24.json", &self.queue_24),
            ("LICENSE", &self.license),
            ("NOTICE", &self.notice),
            ("SOURCE-RECIPES.md", &self.recipes),
        ]
    }
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Kind {
    TrackA,
    HistoricalFixture,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Metadata {
    pub schema_version: u8,
    pub kind: Kind,
    pub release_id: String,
    pub release_version: String,
    pub cutoff: String,
    pub jurisdiction: String,
    pub endpoint: String,
    pub outcome_status: String,
    pub horizons: [Horizon; 2],
    #[serde(deserialize_with = "Deserialize::deserialize")]
    pub freeze: Option<Freeze>,
    pub sources: Vec<Source>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Horizon {
    pub months: u8,
    pub ends_on: String,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Freeze {
    pub tag: String,
    pub archive_sha256: String,
    pub freeze_sha256: String,
    pub release_sha256: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Source {
    pub source_id: String,
    pub member: String,
    pub edition: String,
    pub issuer: String,
    #[serde(deserialize_with = "Deserialize::deserialize")]
    pub canonical_url: Option<String>,
    pub published_on: String,
    pub retrieved_on: String,
    pub evidence_through: String,
    pub sha256: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Evidence {
    pub claim_id: String,
    pub source_id: String,
    pub locator: String,
    pub role: Role,
    pub verification: Verification,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    Observed,
    ModelOutput,
}

#[derive(Clone, Copy, Debug, Deserialize, Serialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Verification {
    HashMatched,
    Synthetic,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Identity {
    pub drug_id: String,
    pub active_moiety_unii: Vec<String>,
    pub normalized_names: Vec<String>,
    pub nda_ids: Vec<String>,
    pub salt: (),
    pub route: (),
    pub form: (),
    pub strength: (),
    pub evidence: IdentityEvidence,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct IdentityEvidence {
    pub roster: Evidence,
    pub applications: Evidence,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Forecast {
    pub horizon_months: u8,
    pub rows: Vec<ForecastRow>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ForecastRow {
    pub drug_id: String,
    pub claims: ForecastClaims,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ForecastClaims {
    pub b1: ModelClaim,
    pub m1: ModelClaim,
    pub m3: ModelClaim,
}

impl ForecastClaims {
    pub(crate) fn arms(&self) -> [(&'static str, &ModelClaim); 3] {
        [("b1", &self.b1), ("m1", &self.m1), ("m3", &self.m3)]
    }
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ModelClaim {
    pub native: f64,
    pub calibrated: f64,
    pub inclusion_probability: f64,
    pub evidence: Evidence,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Queue {
    pub arm: String,
    pub horizon_months: u8,
    pub capacity: usize,
    pub slots: Vec<QueueSlot>,
}

#[derive(Debug, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct QueueSlot {
    pub drug_id: String,
    pub rank: usize,
    pub inclusion_probability: f64,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Rights {
    pub fields: Vec<RightsEntry>,
    pub exclusions: Vec<RightsEntry>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct RightsEntry {
    pub id: String,
    pub fields: Vec<String>,
    pub license: String,
    pub terms_url: String,
    pub attribution: String,
    pub redistribution: bool,
    pub commercial_use: bool,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub(crate) struct RosterRow {
    pub key: String,
    pub horizon_months: u8,
    pub t0: String,
}

#[derive(Debug, Deserialize, Serialize)]
#[serde(deny_unknown_fields)]
pub struct Reveal {
    pub schema_version: u8,
    pub default_manifest_sha256: String,
    pub release_id: String,
    pub drug_id: String,
    pub horizon_months: u8,
    pub first_final_anda_date: String,
    pub source: Source,
    pub evidence: Evidence,
}
