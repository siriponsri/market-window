//! Public research pane wire contract and offline edition reader.
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const VERSION: &str = "mw-research/1.0.0";

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Binding {
    pub case_id: String,
    pub spec_id: String,
    pub version: String,
    pub spec_sha256: String,
    pub packet_sha256: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ResearchQuery {
    pub base_digest: String,
    pub as_of: String,
    pub binding: Option<Binding>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Label {
    #[serde(rename = "observed")]
    Observed,
    #[serde(rename = "forecast")]
    Forecast,
    #[serde(rename = "scenario")]
    Scenario,
    #[serde(rename = "human-pending")]
    HumanPending,
    #[serde(rename = "UNVERIFIED")]
    Unverified,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum Status {
    Blocked,
    NotRun,
    Excluded,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(untagged)]
pub enum Scalar {
    Text(String),
    Number(serde_json::Number),
    Boolean(bool),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Field {
    pub id: String,
    pub value: Option<Scalar>,
    pub label: Label,
    pub status: Option<Status>,
    pub original_state: Option<String>,
    pub reason: Option<String>,
    pub unit: Option<String>,
    pub scope_id: String,
    pub trace_id: String,
    pub owner: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct SpecHeader {
    pub binding: Binding,
    pub presentation: Option<String>,
    pub jurisdiction: Option<String>,
    pub channel: Option<String>,
    pub cutoff: String,
    pub missing_owners: BTreeMap<String, Option<String>>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ScopeKind {
    General,
    Case,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Scope {
    pub id: String,
    pub kind: ScopeKind,
    pub endpoint: String,
    pub geography: Option<String>,
    pub presentation: Option<String>,
    pub exposure: String,
    pub event_period: Option<String>,
    pub available_on: String,
    pub cutoff: Option<String>,
    pub retrieved_on: Option<String>,
    pub limitation: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Rights {
    pub license: String,
    pub terms_url: Option<String>,
    pub attribution: String,
    pub transformation: String,
    pub redistribution: bool,
    pub commercial_use: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct EvidenceRef {
    pub id: String,
    pub issuer: String,
    pub edition: String,
    pub sha256: String,
    pub locator: String,
    pub summary: String,
    pub rights: Rights,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct Trace {
    pub id: String,
    pub source: Option<EvidenceRef>,
    pub receipt: Option<EvidenceRef>,
    pub snapshot: Option<String>,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum PaneState {
    Available,
    Partial,
    Unavailable,
    Incompatible,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum BindingState {
    General,
    Current,
    #[serde(rename = "STALE")]
    Stale,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pane {
    pub version: &'static str,
    pub edition: Option<String>,
    pub state: PaneState,
    pub header: Option<SpecHeader>,
    pub binding_state: BindingState,
    pub fields: Vec<Field>,
    pub scopes: Vec<Scope>,
    pub traces: Vec<Trace>,
}

use serde_json::{Map, Value};
use std::collections::{BTreeSet, HashSet};
use std::fs::{self, File, Metadata};
use std::io::{self, Read};
use std::path::Path;

const STALE: &str = "Case binding differs from the sealed spec or packet.";
const FILES: [(&str, usize); 4] = [
    ("fields.json", 2 * 1024 * 1024),
    ("sources.json", 128 * 1024),
    ("receipts.json", 128 * 1024),
    ("NOTICE", 16 * 1024),
];
const MAX_MANIFEST: usize = 128 * 1024;

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Manifest {
    version: String,
    edition: String,
    as_of: String,
    research_commit: String,
    compatible_base_digests: Vec<String>,
    files: BTreeMap<String, FilePin>,
    source_pins: BTreeMap<String, String>,
    receipt_pins: BTreeMap<String, String>,
    field_ids: Vec<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct FilePin {
    size_bytes: usize,
    sha256: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Fields {
    header: Option<SpecHeader>,
    header_support: Vec<String>,
    fields: Vec<Value>,
    scopes: Vec<Scope>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Asset {
    issuer: String,
    edition: String,
    sha256: String,
    summary: String,
    rights: Rights,
}

type Invalid = ();
type Checked<T> = std::result::Result<T, Invalid>;

fn is_hex(s: &str, length: usize) -> bool {
    s.len() == length && s.bytes().all(|ch| ch.is_ascii_digit() || (b'a'..=b'f').contains(&ch))
}

fn is_id(s: &str) -> bool {
    s.as_bytes().first().is_some_and(u8::is_ascii_alphanumeric)
        && s.bytes().all(|ch| ch.is_ascii_alphanumeric() || matches!(ch, b'_' | b'.' | b'-'))
}

fn day(s: &str) -> bool {
    let Some((y, rest)) = s.split_once('-') else { return false };
    let Some((m, d)) = rest.split_once('-') else { return false };
    if y.len() != 4 || m.len() != 2 || d.len() != 2 || ![y, m, d].iter().all(|part| part.bytes().all(|b| b.is_ascii_digit())) {
        return false;
    }
    let (Ok(y), Ok(m), Ok(d)) = (y.parse::<u16>(), m.parse::<u8>(), d.parse::<u8>()) else { return false };
    let days = match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if y % 4 == 0 && (y % 100 != 0 || y % 400 == 0) => 29,
        2 => 28,
        _ => return false,
    };
    y >= 1000 && (1..=days).contains(&d)
}

fn nonempty(s: &str) -> bool {
    !s.trim().is_empty()
}

fn text_or_null(v: &Value) -> bool {
    v.is_null() || v.as_str().is_some_and(nonempty)
}

fn optional_text(v: &Value) -> Option<String> {
    v.as_str().map(str::to_owned)
}

fn has_keys(value: &Value, keys: &[&str]) -> bool {
    value.as_object().is_some_and(|obj| obj.len() == keys.len() && keys.iter().all(|k| obj.contains_key(*k)))
}

fn binding_ok(binding: &Binding) -> bool {
    [&binding.case_id, &binding.spec_id, &binding.version].into_iter().all(|s| nonempty(s))
        && is_hex(&binding.spec_sha256, 64) && is_hex(&binding.packet_sha256, 64)
}

fn before(value: Option<&str>, cutoff: &str) -> bool {
    value.is_none_or(|date| date <= cutoff)
}

fn scope_ok(scope: &Scope, as_of: &str) -> bool {
    is_id(&scope.id) && day(&scope.available_on) && scope.available_on.as_str() <= as_of
        && [&scope.endpoint, &scope.exposure, &scope.limitation].into_iter().all(|s| nonempty(s))
        && [&scope.geography, &scope.presentation, &scope.event_period].into_iter().all(|s| s.as_deref().is_none_or(nonempty))
        && scope.cutoff.as_deref().is_none_or(day)
        && scope.retrieved_on.as_deref().is_none_or(day)
        && before(scope.retrieved_on.as_deref(), &scope.available_on)
}

fn locator_ok(locator: &str) -> bool {
    if let Some(path) = locator.strip_prefix("json:/") {
        return !path.is_empty() && !path.chars().any(char::is_whitespace);
    }
    if let Some(csv) = locator.strip_prefix("csv:") {
        return csv.split_once('#').is_some_and(|(key, column)| {
            !column.is_empty() && !column.contains('#')
                && key.split_once('=').is_some_and(|(name, value)| !name.is_empty() && !value.is_empty())
        });
    }
    locator.strip_prefix("lines:").and_then(|lines| lines.split_once('-')).is_some_and(|(first, last)| {
        [first, last].into_iter().all(|item| item.as_bytes().first().is_some_and(|ch| (b'1'..=b'9').contains(ch))
            && item.bytes().all(|ch| ch.is_ascii_digit()))
    })
}

fn evidence_ref(
    value: &Value, pins: &BTreeMap<String, String>, list: &Map<String, Value>, role: &str,
) -> std::result::Result<EvidenceRef, &'static str> {
    let (locator_err, pin_err) = if role == "source" { ("source-locator", "source-pin") } else { ("receipt-locator", "receipt-pin") };
    let locator = value["locator"].as_str().filter(|s| has_keys(value, &["id", "locator"]) && locator_ok(s)).ok_or(locator_err)?;
    let id = value["id"].as_str().filter(|s| is_id(s)).ok_or(pin_err)?;
    let expected = pins.get(id).ok_or(pin_err)?;
    let raw = list.get(id).ok_or(pin_err)?;
    if !has_keys(&raw["rights"], &["license", "termsUrl", "attribution", "transformation", "redistribution", "commercialUse"]) {
        return Err(pin_err);
    }
    let asset: Asset = serde_json::from_value(raw.clone()).map_err(|_| pin_err)?;
    if asset.sha256 != *expected || !asset.rights.redistribution || !asset.rights.commercial_use
        || ![&asset.issuer, &asset.edition, &asset.summary, &asset.rights.license, &asset.rights.attribution,
             &asset.rights.transformation].into_iter().all(|s| nonempty(s))
        || !asset.rights.terms_url.as_deref().is_none_or(nonempty)
    {
        return Err(pin_err);
    }
    Ok(EvidenceRef { id: id.into(), issuer: asset.issuer, edition: asset.edition, sha256: asset.sha256,
        locator: locator.into(), summary: asset.summary, rights: asset.rights })
}

fn failure_reason(failure: &str) -> &'static str {
    match failure {
        "source-pin" => "The source is missing or does not match its reviewed SHA-256.",
        "receipt-pin" => "The receipt is missing or does not match its reviewed SHA-256.",
        "source-locator" => "The exact source locator is missing.",
        "receipt-locator" => "The exact receipt locator is missing.",
        "denied" => "The source content is outside the public admission boundary.",
        _ => "This field or evidence state is outside the reviewed projection.",
    }
}

fn status_of(value: &Value) -> Checked<Option<Status>> {
    if value.is_null() { return Ok(None); }
    serde_json::from_value(value.to_owned()).map(Some).map_err(|_| ())
}

fn row_failure(row: &Value, allowed: bool) -> Option<&str> {
    let value = &row["value"];
    let scalar = text_or_null(value) || value.is_boolean()
        || value.as_f64().is_some_and(|n| n.is_finite() && n.abs() <= 9_007_199_254_740_991.0);
    let valid_state = row["originalState"].is_null() || matches!(row["originalState"].as_str(), Some(
        "BLOCKED" | "NOT_RUN" | "EXCLUDED" | "UNVERIFIED" | "SIMULATION" | "NOT_ESTIMABLE" | "NOT_REVIEWED"
        | "NOT_MEASURED" | "REVISED_HISTORY_DIAGNOSTIC" | "MISSING" | "CURRENT_RELEASE" | "OBSERVED"
        | "ASSUMED" | "SYNTHETIC" | "OFFICIAL_PROJECTION" | "DERIVED" | "UNKNOWN"));
    let valid_provenance = matches!(row["provenance"].as_str(),
        Some("observed" | "diagnostic" | "assumed" | "synthetic" | "official-projection" | "derived" | "unknown" | "missing"));
    if !allowed || !matches!(row["admission"].as_str(), Some("denied" | "public")) || !valid_provenance
        || status_of(&row["status"]).is_err() || !valid_state || !scalar
        || !["owner", "unit", "reason"].iter().all(|key| text_or_null(&row[*key]))
        || !row["synthetic"].is_boolean() || !row["assignedReview"].is_boolean()
        || (row["assignedReview"] == true && !row["owner"].as_str().is_some_and(nonempty))
    {
        Some("unsupported")
    } else if row["admission"] == "denied" {
        Some("denied")
    } else if row["failure"].is_null() {
        None
    } else {
        Some(row["failure"].as_str().unwrap_or("unsupported"))
    }
}

fn label_of(row: &Value, scope: &Scope) -> Label {
    let provenance = row["provenance"].as_str().unwrap_or_default();
    if row["value"].is_null() || matches!(provenance, "missing" | "unknown" | "derived") {
        return Label::Unverified;
    }
    if row["assignedReview"] == true { return Label::HumanPending; }
    if row["synthetic"] == true || matches!(provenance, "synthetic" | "assumed") { return Label::Scenario; }
    match provenance {

        "observed" => Label::Observed,
        "diagnostic" => Label::Forecast,
        "official-projection" if projection_ok(&row["projection"], &scope.available_on) => Label::Forecast,
        _ => Label::Unverified,
    }
}

fn projection_ok(value: &Value, available_on: &str) -> bool {
    has_keys(value, &["issuedOn", "cutoff", "horizon", "target"])
        && ["issuedOn", "cutoff"].into_iter().all(|key| value[key].as_str().is_some_and(|s| day(s) && s <= available_on))
        && ["horizon", "target"].into_iter().all(|key| value[key].as_str().is_some_and(nonempty))
}

fn mark_stale(field: &mut Field, trace: &mut Trace) {
    field.value = None;
    field.label = Label::Unverified;
    field.status = None;
    field.original_state = Some("STALE".into());
    field.reason = Some(STALE.into());
    field.unit = None;
    field.owner = None;
    trace.source = None;
    trace.receipt = None;
    trace.snapshot = None;
    trace.reason = Some(STALE.into());
}

fn stale_scope(scope: &Scope) -> Scope {
    Scope { id: scope.id.clone(), kind: ScopeKind::Case, endpoint: "Case evidence".into(),
        geography: None, presentation: None, exposure: "STALE".into(), event_period: None,
        available_on: scope.available_on.clone(), cutoff: None, retrieved_on: None, limitation: STALE.into() }
}

impl Pane {
    pub fn empty(state: PaneState) -> Self {
        Self { version: VERSION, edition: None, state, header: None, binding_state: BindingState::General,
            fields: Vec::new(), scopes: Vec::new(), traces: Vec::new() }
    }
}

fn project(
    manifest: Manifest, doc: Fields, sources: &Map<String, Value>, receipts: &Map<String, Value>, query: &ResearchQuery,
    selected_case: Option<&str>,
) -> Checked<Pane> {
    let field_ids: HashSet<_> = manifest.field_ids.iter().map(String::as_str).collect();
    let mut scopes = BTreeMap::new();
    for scope in &doc.scopes {
        if !scope_ok(scope, &manifest.as_of) || scopes.insert(scope.id.as_str(), scope).is_some() {
            return Err(());
        }
    }
    if doc.header.as_ref().is_some_and(|h| !binding_ok(&h.binding) || !day(&h.cutoff)
        || [&h.presentation, &h.jurisdiction, &h.channel].into_iter().any(|s| s.as_deref().is_some_and(|s| !nonempty(s)))
        || h.missing_owners.values().any(|s| s.as_deref().is_some_and(|s| !nonempty(s))))
        || !doc.header_support.iter().all(|id| is_id(id))
    {
        return Err(());
    }
    let binding = match selected_case {
        Some(case) => doc.header.as_ref().filter(|header| header.binding.case_id == case).map(|header| &header.binding),
        None => query.binding.as_ref(),
    };
    let included = |scope: &Scope| scope.available_on <= query.as_of && before(scope.cutoff.as_deref(), &query.as_of);
    let case_visible = doc.scopes.iter().any(|scope| scope.kind == ScopeKind::Case && included(scope));
    let mut pane = Pane { edition: Some(manifest.edition), ..Pane::empty(PaneState::Available) };
    if let Some(binding) = binding {
        if case_visible {
            pane.binding_state = if doc.header.as_ref().is_some_and(|header| header.cutoff <= query.as_of && header.binding == *binding) {
                BindingState::Current
            } else { BindingState::Stale };
        }
    }
    let mut seen = BTreeSet::new();
    let mut visible = BTreeSet::new();
    let mut restricted = false;
    for row in &doc.fields {
        if !has_keys(row, &["id", "scopeId", "value", "admission", "assignedReview", "synthetic", "provenance", "status",
            "originalState", "reason", "unit", "owner", "source", "receipt", "failure", "projection"]) {
            return Err(());
        }
        let id = row["id"].as_str().filter(|id| is_id(id) && seen.insert(*id)).ok_or(())?;
        let scope = *scopes.get(row["scopeId"].as_str().ok_or(())?).ok_or(())?;
        if scope.kind == ScopeKind::Case && binding.is_none() { continue; }
        if !included(scope) {
            restricted = true;
            continue;
        }
        visible.insert(scope.id.as_str());
        let mut field = Field { id: id.into(), value: None, label: Label::Unverified, status: None,
            original_state: None, reason: None, unit: None, scope_id: scope.id.clone(), trace_id: id.into(), owner: None };
        let mut trace = Trace { id: id.into(), source: None, receipt: None, snapshot: None, reason: None };
        if scope.kind == ScopeKind::Case && pane.binding_state != BindingState::Current {
            mark_stale(&mut field, &mut trace);
        } else {
            let support = row_failure(row, field_ids.contains(id)).map_or_else(|| {
                let source = evidence_ref(&row["source"], &manifest.source_pins, sources, "source")?;
                let receipt = evidence_ref(&row["receipt"], &manifest.receipt_pins, receipts, "receipt")?;
                Ok((source, receipt))
            }, Err);
            match support {
                Err(failure) => {
                    field.reason = Some(failure_reason(failure).into());
                    trace.reason.clone_from(&field.reason);
                }
                Ok((source, receipt)) => {
                    field.label = label_of(row, scope);
                    field.status = status_of(&row["status"])?;
                    field.original_state = optional_text(&row["originalState"]);
                    field.unit = optional_text(&row["unit"]);
                    field.owner = optional_text(&row["owner"]);
                    if field.label == Label::Unverified {
                        field.reason = Some(optional_text(&row["reason"]).unwrap_or_else(|| "Evidence value is unverified.".into()));
                    } else {
                        field.value = serde_json::from_value(row["value"].clone()).map_err(|_| ())?;
                    }
                    trace.source = Some(source);
                    trace.receipt = Some(receipt);
                    trace.snapshot = Some(scope.cutoff.as_ref().unwrap_or(&scope.available_on).clone());
                }
            }
        }
        pane.fields.push(field);
        pane.traces.push(trace);
    }
    if pane.binding_state == BindingState::Current {
        let support = pane.fields.iter().filter(|field| field.label != Label::Unverified)
            .map(|field| field.id.as_str()).collect::<HashSet<_>>();
        if !doc.header_support.is_empty() && doc.header_support.iter().all(|key| support.contains(key.as_str())) {
            pane.header = doc.header;
        } else {
            pane.binding_state = BindingState::Stale;
            for (field, trace) in pane.fields.iter_mut().zip(&mut pane.traces) {
                if scopes.get(field.scope_id.as_str()).is_some_and(|scope| scope.kind == ScopeKind::Case) {
                    mark_stale(field, trace);
                }
            }
        }
    }
    pane.scopes = doc.scopes.iter().filter(|scope| visible.contains(scope.id.as_str())).map(|scope| {
        if scope.kind == ScopeKind::Case && pane.binding_state == BindingState::Stale { stale_scope(scope) } else { scope.clone() }
    }).collect();
    if pane.fields.is_empty() { return Ok(Pane::empty(PaneState::Unavailable)); }
    if restricted || pane.fields.iter().any(|field| field.label == Label::Unverified) {
        pane.state = PaneState::Partial;
    }
    Ok(pane)
}

fn load_edition(
    manifest_bytes: &[u8], expected_pin: &str, query: &ResearchQuery,
    selected_case: Option<&str>,
    mut reader: impl FnMut(&str, usize) -> io::Result<Vec<u8>>,
) -> Checked<Pane> {
    if manifest_bytes.len() > MAX_MANIFEST || mw_pack::sha256(manifest_bytes) != expected_pin { return Err(()); }
    let manifest: Manifest = serde_json::from_slice(manifest_bytes).map_err(|_| ())?;
    let known_ids = manifest.field_ids.iter().collect::<HashSet<_>>();
    if manifest.version != VERSION || !is_id(&manifest.edition) || !day(&manifest.as_of)
        || !is_hex(&manifest.research_commit, 40) || manifest.files.len() != FILES.len()
        || !manifest.compatible_base_digests.iter().all(|hash| is_hex(hash, 64))
        || !manifest.compatible_base_digests.contains(&query.base_digest)
        || !manifest.source_pins.iter().chain(&manifest.receipt_pins).all(|(id, hash)| is_id(id) && is_hex(hash, 64))
        || known_ids.len() != manifest.field_ids.len() || !known_ids.iter().all(|id| is_id(id))
    {
        return Err(());
    }
    let mut documents = BTreeMap::new();
    for (name, cap) in FILES {
        let descriptor = manifest.files.get(name).ok_or(())?;
        if descriptor.size_bytes == 0 || descriptor.size_bytes > cap || !is_hex(&descriptor.sha256, 64) { return Err(()); }
        let bytes = reader(name, descriptor.size_bytes).map_err(|_| ())?;
        if bytes.len() != descriptor.size_bytes || mw_pack::sha256(&bytes) != descriptor.sha256 { return Err(()); }
        if name != "NOTICE" {

            documents.insert(name, serde_json::from_slice::<Value>(&bytes).map_err(|_| ())?);
        }
    }
    let raw_fields = documents.remove("fields.json").ok_or(())?;
    if !has_keys(&raw_fields, &["fields", "scopes", "header", "headerSupport"])
        || !raw_fields["scopes"].as_array().is_some_and(|scopes| scopes.iter().all(|scope| has_keys(scope,
            &["id", "kind", "endpoint", "geography", "presentation", "exposure", "eventPeriod", "availableOn", "cutoff", "retrievedOn", "limitation"])))
        || (!raw_fields["header"].is_null() && !has_keys(&raw_fields["header"], &["binding", "presentation", "jurisdiction", "channel", "cutoff", "missingOwners"]))
    {
        return Err(());
    }
    let fields = serde_json::from_value(raw_fields).map_err(|_| ())?;
    project(manifest, fields, documents["sources.json"].as_object().ok_or(())?,
        documents["receipts.json"].as_object().ok_or(())?, query, selected_case)
}

fn linked(meta: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        meta.file_attributes() & 0x400 != 0
    }
    #[cfg(not(windows))]
    meta.file_type().is_symlink()
}

fn read_regular(path: &Path, cap: usize) -> io::Result<Vec<u8>> {
    let meta = fs::symlink_metadata(path)?;
    if linked(&meta) || !meta.is_file() || meta.len() > cap as u64 {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "Invalid research member"));
    }
    let mut bytes = Vec::with_capacity(meta.len() as usize);
    File::open(path)?.take(cap as u64 + 1).read_to_end(&mut bytes)?;
    if bytes.len() > cap { return Err(io::Error::new(io::ErrorKind::InvalidData, "Oversize research member")); }
    Ok(bytes)
}

/// Manifest lookup is the only optional read. Every named member of an existing edition is required.
pub fn read(dir: &Path, pin: &str, query: &ResearchQuery, active_base: &str) -> Pane {
    read_edition(dir, pin, query, active_base, None)
}

/// Select the case from the verified edition before projecting its evidence.
pub fn read_case(dir: &Path, pin: &str, active_base: &str, as_of: &str, case_id: &str) -> Pane {
    let query = ResearchQuery { base_digest: active_base.into(), as_of: as_of.into(), binding: None };
    read_edition(dir, pin, &query, active_base, Some(case_id))
}

fn read_edition(dir: &Path, pin: &str, query: &ResearchQuery, active_base: &str, selected_case: Option<&str>) -> Pane {
    if !is_hex(pin, 64) || !is_hex(&query.base_digest, 64) || query.base_digest != active_base
        || !day(&query.as_of) || !query.binding.as_ref().is_none_or(binding_ok)
    {
        return Pane::empty(PaneState::Incompatible);
    }
    match fs::symlink_metadata(dir) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Pane::empty(PaneState::Unavailable),
        Ok(meta) if meta.is_dir() && !linked(&meta) => (),
        _ => return Pane::empty(PaneState::Incompatible),
    }
    match read_regular(&dir.join("manifest.json"), MAX_MANIFEST) {
        Err(error) if error.kind() == io::ErrorKind::NotFound => Pane::empty(PaneState::Unavailable),
        Err(_) => Pane::empty(PaneState::Incompatible),
        Ok(bytes) => load_edition(&bytes, pin, query, selected_case, |name, cap| read_regular(&dir.join(name), cap))
            .unwrap_or_else(|_| Pane::empty(PaneState::Incompatible)),
    }
}

pub fn trusted_pin(pins: &str) -> Option<String> {
    let pins: Value = serde_json::from_str(pins).ok()?;
    pins["research"].as_str().filter(|pin| is_hex(pin, 64)).map(str::to_owned)
}

pub fn trusted_as_of(pins: &str) -> Option<String> {
    let pins: Value = serde_json::from_str(pins).ok()?;
    pins["researchAsOf"].as_str().filter(|as_of| day(as_of)).map(str::to_owned)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::path::PathBuf;

    const FIXTURE: &str = include_str!("../../../../data-pack/research/fixtures/FIXTURE-release.json");
    const PINS: &str = include_str!("../../../pins.json");

    fn bundle() -> Value {
        serde_json::from_str(FIXTURE).unwrap()
    }

    fn fixture(change: impl FnOnce(&mut Value)) -> (Vec<u8>, String, ResearchQuery, BTreeMap<&'static str, Vec<u8>>) {
        let mut seed = bundle();
        change(&mut seed);
        let files = BTreeMap::from([
            ("fields.json", serde_json::to_vec(&seed["document"]).unwrap()),
            ("sources.json", serde_json::to_vec(&seed["sources"]).unwrap()),
            ("receipts.json", serde_json::to_vec(&seed["receipts"]).unwrap()),
            ("NOTICE", b"FIXTURE. Fictional evidence.\n".to_vec()),
        ]);
        for (name, bytes) in &files {
            seed["manifest"]["files"][name] = json!({"sizeBytes": bytes.len(), "sha256": mw_pack::sha256(bytes)});
        }
        let manifest = serde_json::to_vec(&seed["manifest"]).unwrap();
        let hash = mw_pack::sha256(&manifest);
        let query = serde_json::from_value(seed["query"].clone()).unwrap();
        (manifest, hash, query, files)
    }

    fn run_fixture(change: impl FnOnce(&mut Value)) -> Pane {
        let (manifest, hash, query, files) = fixture(change);
        load_edition(&manifest, &hash, &query, None, |name, _| Ok(files[name].clone())).unwrap()
    }

    fn field(pane: &Pane, id: &str) -> Value {
        serde_json::to_value(pane.fields.iter().find(|f| f.id == id).unwrap()).unwrap()
    }

    fn release() -> (PathBuf, String, ResearchQuery) {
        let path = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../../data-pack/research/editions/research-v1");
        let header: Value = serde_json::from_slice(&fs::read(path.join("fields.json")).unwrap()).unwrap();
        let mut query: ResearchQuery = serde_json::from_value(bundle()["query"].clone()).unwrap();
        query.binding = serde_json::from_value(header["header"]["binding"].clone()).unwrap();
        (path, trusted_pin(PINS).unwrap(), query)
    }

    #[test]
    fn precedence_classifies_admitted_values_and_withholds_unknowns() {
        let pane = run_fixture(|_| {});
        for (id, label, value) in [
            ("observed_zero", "observed", json!(0)),
            ("diag_forecast", "forecast", json!(100)),
            ("synthetic_forecast", "scenario", json!(100)),
            ("assigned_review", "human-pending", json!("Verify the fictional tablet.")),
            ("assumed", "scenario", json!(5)),
            ("derived", "UNVERIFIED", Value::Null),
            ("missing", "UNVERIFIED", Value::Null),
            ("complete_official", "forecast", json!(101)),
            ("incomplete_official", "UNVERIFIED", Value::Null),
            ("future_projection_issue", "UNVERIFIED", Value::Null),
        ] {
            let row = field(&pane, &format!("fixture.{id}"));
            assert_eq!(row["label"], label, "{id}");
            assert_eq!(row["value"], value, "{id}");
        }
    }

    #[test]
    fn original_states_preserve_the_difference_between_zero_and_null() {
        let pane = run_fixture(|_| {});
        assert_eq!(field(&pane, "fixture.observed_zero")["value"], 0);
        for (id, value, status, state) in [
            ("unknown_null", Value::Null, json!("BLOCKED"), "NOT_ESTIMABLE"),
            ("not_measured", Value::Null, Value::Null, "NOT_MEASURED"),
            ("excluded", Value::Null, json!("EXCLUDED"), "EXCLUDED"),
            ("assigned_review", json!("Verify the fictional tablet."), json!("NOT_RUN"), "NOT_REVIEWED"),
        ] {
            let row = field(&pane, &format!("fixture.{id}"));
            assert_eq!(row["value"], value);
            assert_eq!(row["status"], status);
            assert_eq!(row["originalState"], state);
        }
    }

    #[test]
    fn support_fails_closed_for_each_locator_pin_enum_and_denial() {
        let pane = run_fixture(|_| {});
        for (id, failure) in [
            ("missing_source_locator", "source-locator"),
            ("missing_receipt_locator", "receipt-locator"),
            ("missing_receipt", "receipt-pin"),
            ("tampered_source", "source-pin"),
            ("tampered_receipt", "receipt-pin"),
            ("unknown_enum", "unsupported"),
            ("unknown_status", "unsupported"),
            ("denied_synthetic", "denied"),
            ("out_of_inventory", "unsupported"),
        ] {
            let key = format!("fixture.{id}");
            let row = field(&pane, &key);
            assert!(row["value"].is_null(), "{id}");
            assert_eq!(row["label"], "UNVERIFIED");
            assert_eq!(row["reason"], failure_reason(failure));
            let trace = pane.traces.iter().find(|trace| trace.id == key).unwrap();
            assert!(trace.source.is_none() && trace.receipt.is_none());
        }
        assert!(!serde_json::to_string(&pane).unwrap().contains("FIXTURE_DENIED_RAW_VALUE"));
        let trace = pane.traces.iter().find(|trace| trace.id == "fixture.observed_zero").unwrap();
        let (source, receipt) = (trace.source.as_ref().unwrap(), trace.receipt.as_ref().unwrap());
        assert_eq!((&source.locator[..], &source.sha256), ("json:/sample", &"a".repeat(64)));
        assert_eq!((&receipt.locator[..], &receipt.sha256), ("lines:1-2", &"b".repeat(64)));
    }

    #[test]
    fn each_binding_mismatch_withholds_case_only() {
        for key in ["caseId", "specId", "version", "specSha256", "packetSha256"] {
            let pane = run_fixture(|seed| {
                seed["query"]["binding"][key] = if key.ends_with("256") { json!("f".repeat(64)) } else { json!("FIXTURE-CHANGED") };
            });
            assert_eq!(pane.binding_state, BindingState::Stale);
            assert!(pane.header.is_none());
            assert_eq!(field(&pane, "fixture.case_forecast")["originalState"], "STALE");
            assert_eq!(field(&pane, "fixture.observed_zero")["value"], 0);
        }
    }

    #[test]
    fn header_support_is_required_even_for_a_matching_tuple() {
        let pane = run_fixture(|seed| {
            let row = seed["document"]["fields"].as_array_mut().unwrap().iter_mut()
                .find(|row| row["id"] == "fixture.case_forecast").unwrap();
            row["source"]["locator"] = json!("");
        });
        assert_eq!(pane.binding_state, BindingState::Stale);
        assert!(pane.header.is_none());
        assert!(field(&pane, "fixture.case_forecast")["value"].is_null());
    }

    #[test]
    fn rejects_future_scope_before_returning_fields_scopes_or_traces() {
        let pane = run_fixture(|seed| seed["query"]["binding"] = Value::Null);
        assert_eq!(pane.binding_state, BindingState::General);
        let rendered = serde_json::to_string(&pane).unwrap();
        for omitted in ["fixture.case", "\"fixture.future\"", "future-source"] {
            assert!(!rendered.contains(omitted));
        }
        let pane = run_fixture(|seed| seed["query"]["asOf"] = json!("2026-12-04"));
        assert_eq!(field(&pane, "fixture.future")["value"], 923);
    }

    #[test]
    fn rejects_altered_sealed_members_and_malformed_queries() {
        let (manifest, hash, query, files) = fixture(|_| {});
        assert!(load_edition(&manifest, &"f".repeat(64), &query, None, |name, _| Ok(files[name].clone())).is_err());
        for altered in ["fields.json", "sources.json", "receipts.json", "NOTICE"] {
            assert!(load_edition(&manifest, &hash, &query, None, |name, _| {
                let mut current = files[name].clone();
                if name == altered { current.push(b' '); }
                Ok(current)
            }).is_err());
        }
        let (path, _, _) = release();
        assert_eq!(read(&path.join("absent"), &hash, &query, &query.base_digest).state, PaneState::Unavailable);
        assert_eq!(read(&path, &hash, &query, &"f".repeat(64)).state, PaneState::Incompatible);
        let invalid = ResearchQuery { as_of: "2026-02-30".into(), ..query };
        assert_eq!(read(&path, &hash, &invalid, &invalid.base_digest).state, PaneState::Incompatible);
    }

    #[test]
    fn sealed_s3_and_w14_keep_point_interval_and_primary_separate() {
        let (path, pin, mut query) = release();
        query.binding = None;
        let pane = read(&path, &pin, &query, &query.base_digest);
        for (id, expected) in [

            ("pairs", 304), ("origins", 8), ("ingredient_clusters", 38), ("difference", -1252967),
            ("interval95_lower", -2113051), ("interval95_upper", -660704),
        ] {
            let row = field(&pane, &format!("s3.paired.{id}"));
            assert_eq!(row["value"], expected);
            assert_eq!(row["label"], "forecast");
        }
        assert_eq!(field(&pane, "s3.target.vintage")["value"], "CURRENT_RELEASE");
        assert_eq!(field(&pane, "s3.audit.forecast_refits")["label"], "observed");
        assert_eq!(field(&pane, "s3.arm.timesfm_2_0_500m.execution")["status"], "NOT_RUN");
        assert_eq!(field(&pane, "s3.timesfm_cpu.1.paired_with_actual")["value"], 304);
        assert_eq!(field(&pane, "w14.primary.admitted_pairs")["value"], 0);
        let primary = field(&pane, "w14.primary.estimate");
        assert!(primary["value"].is_null());
        assert_eq!(primary["originalState"], "NOT_ESTIMABLE");
        assert_eq!(primary["status"], "BLOCKED");
        assert_eq!(primary["reason"], "NO_ADMITTED_MATURE_ARM_PAIRS");
    }

    #[test]
    fn sealed_s5_preserves_retrieval_scope_and_open_reviews() {
        let (path, pin, mut query) = release();
        query.binding = None;
        let pane = read(&path, &pin, &query, &query.base_digest);
        assert_eq!(field(&pane, "s5.coverage_end")["value"], "2025-12-30");
        for (name, count) in [("amlodipine", 83), ("atorvastatin", 70), ("metformin", 172)] {
            assert_eq!(field(&pane, &format!("s5.{name}.grant_count"))["value"], count);
            for key in ["claims", "status", "term"] {
                let task = field(&pane, &format!("s5.{name}.review.{key}"));
                assert_eq!(task["label"], "human-pending");
                assert_eq!(task["status"], "NOT_RUN");
            }
        }
    }

    #[test]
    fn sealed_wf005_requires_both_current_pins_and_preserves_simulation() {
        let (path, pin, query) = release();
        let pane = read(&path, &pin, &query, &query.base_digest);
        assert_eq!(pane.binding_state, BindingState::Current);
        assert_eq!(pane.header.as_ref().map(|h| &h.binding), query.binding.as_ref());
        assert_eq!(field(&pane, "wf005.legal_clearance_issued")["value"], false);
        assert_eq!(field(&pane, "wf005.forecast.2027.point")["label"], "scenario");
        assert_eq!(field(&pane, "wf005.spec.formulation")["label"], "UNVERIFIED");
        assert_eq!(field(&pane, "wf005.issue.provide_spec_field")["label"], "human-pending");
    }
}
