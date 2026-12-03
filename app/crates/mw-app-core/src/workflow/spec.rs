//! Shared case identity and membership checks for the Dossier, Studio, and FTO Workspace.
use serde::{Deserialize, Serialize};
use std::{collections::BTreeMap, fmt};

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpecIdentity {
    pub case_id: String,
    pub spec_id: String,
    pub version: String,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpecRef {
    #[serde(flatten)]
    pub identity: SpecIdentity,
    pub spec_sha256: String,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Binding {
    #[serde(flatten)]
    pub spec: SpecRef,
    pub packet_sha256: String,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Presentation {
    pub ingredient: Option<String>,
    pub strength: Option<String>,
    pub dosage_form: Option<String>,
    pub route: Option<String>,
}

#[derive(Clone, Copy, Debug, Deserialize, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub enum SpecField {
    #[serde(rename = "presentation.ingredient")]
    Ingredient,
    #[serde(rename = "presentation.strength")]
    Strength,
    #[serde(rename = "presentation.dosageForm")]
    DosageForm,
    #[serde(rename = "presentation.route")]
    Route,
    #[serde(rename = "jurisdiction")]
    Jurisdiction,
    #[serde(rename = "channel")]
    Channel,
    #[serde(rename = "cutoff")]
    Cutoff,
}

const FIELDS: [SpecField; 7] = [
    SpecField::Ingredient,
    SpecField::Strength,
    SpecField::DosageForm,
    SpecField::Route,
    SpecField::Jurisdiction,
    SpecField::Channel,
    SpecField::Cutoff,
];

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct Scope {
    pub presentation: Presentation,
    pub jurisdiction: Option<String>,
    pub channel: Option<String>,
    pub cutoff: Option<String>,
}

impl Scope {
    fn fields(&self) -> [Option<&str>; 7] {
        [
            self.presentation.ingredient.as_deref(),
            self.presentation.strength.as_deref(),
            self.presentation.dosage_form.as_deref(),
            self.presentation.route.as_deref(),
            self.jurisdiction.as_deref(),
            self.channel.as_deref(),
            self.cutoff.as_deref(),
        ]
    }
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct SpecScope {
    #[serde(flatten)]
    pub scope: Scope,
    #[serde(default)]
    pub owners: BTreeMap<SpecField, String>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct SpecInput {
    #[serde(flatten)]
    pub identity: SpecIdentity,
    #[serde(flatten)]
    pub scope: SpecScope,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct MissingOwner {
    pub field: SpecField,
    pub owner: Option<String>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DisplayScope {
    #[serde(flatten)]
    pub scope: Scope,
    pub missing_owners: Vec<MissingOwner>,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct SharedSpec {
    #[serde(flatten)]
    pub reference: SpecRef,
    #[serde(flatten)]
    pub display: DisplayScope,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct SpecHeader {
    #[serde(flatten)]
    pub binding: Binding,
    #[serde(flatten)]
    pub display: DisplayScope,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub enum BindingState {
    #[serde(rename = "current")]
    Current,
    #[serde(rename = "STALE")]
    Stale,
}

#[derive(Clone, Debug, Deserialize, Eq, PartialEq, Serialize)]
pub struct BoundArtifact<T> {
    pub id: String,
    pub binding: Binding,
    pub state: String,
    pub value: T,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArtifactView<'a, T> {
    pub id: &'a str,
    pub binding: &'a Binding,
    pub state: &'a str,
    pub value: Option<&'a T>,
    pub binding_state: BindingState,
    pub original_state: &'a str,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub enum EvaluatorReturnReason {
    #[serde(rename = "STALE_BINDING")]
    StaleBinding,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq, Serialize)]
pub struct EvaluatorReturnDecision {
    pub accepted: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub reason: Option<EvaluatorReturnReason>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum SpecError {
    Identity,
    Cutoff,
    Digest,
    Artifact,
}

impl fmt::Display for SpecError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(match self {
            Self::Identity => "Invalid spec identity.",
            Self::Cutoff => "Invalid spec cutoff.",
            Self::Digest => "Invalid spec digest.",
            Self::Artifact => "Invalid artifact binding, ID or state.",
        })
    }
}

impl std::error::Error for SpecError {}

fn is_text(value: &str) -> bool {
    value
        .chars()
        .any(|c| !c.is_whitespace() && !c.is_control() && c != '\u{200b}' && c != '\u{feff}')
}

fn is_digest(value: &str) -> bool {
    value.len() == 64
        && value
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

fn valid_identity(id: &SpecIdentity) -> bool {
    [&id.case_id, &id.spec_id, &id.version]
        .iter()
        .all(|value| is_text(value))
}

fn valid_ref(reference: &SpecRef) -> bool {
    valid_identity(&reference.identity) && is_digest(&reference.spec_sha256)
}

fn valid_day(day: &str) -> bool {
    let bytes = day.as_bytes();
    if !matches!(bytes, [_, _, _, _, b'-', _, _, b'-', _, _])
        || !bytes
            .iter()
            .enumerate()
            .all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit())
    {
        return false;
    }
    let year: u32 = day[..4].parse().expect("four digits");
    let month: usize = day[5..7].parse().expect("two digits");
    let date: u32 = day[8..].parse().expect("two digits");
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days = [
        31,
        if leap { 29 } else { 28 },
        31,
        30,
        31,
        30,
        31,
        31,
        30,
        31,
        30,
        31,
    ];
    year > 0
        && month > 0
        && days
            .get(month - 1)
            .is_some_and(|last| (1..=*last).contains(&date))
}

fn display_scope(input: SpecScope) -> Result<DisplayScope, SpecError> {
    let SpecScope { mut scope, owners } = input;
    for field in [
        &mut scope.presentation.ingredient,
        &mut scope.presentation.strength,
        &mut scope.presentation.dosage_form,
        &mut scope.presentation.route,
        &mut scope.jurisdiction,
        &mut scope.channel,
        &mut scope.cutoff,
    ] {
        if field.as_deref().is_some_and(|value| !is_text(value)) {
            *field = None;
        }
    }
    if scope
        .cutoff
        .as_deref()
        .is_some_and(|cutoff| !valid_day(cutoff))
    {
        return Err(SpecError::Cutoff);
    }
    let missing_owners = FIELDS
        .into_iter()
        .zip(scope.fields())
        .filter_map(|(field, value)| {
            value.is_none().then(|| MissingOwner {
                field,
                owner: owners.get(&field).filter(|owner| is_text(owner)).cloned(),
            })
        })
        .collect();
    Ok(DisplayScope {
        scope,
        missing_owners,
    })
}

/// Seal a Market Window spec. The versioned tuple defines canonical UTF-8 bytes in both readers.
pub fn seal_spec(input: SpecInput) -> Result<SharedSpec, SpecError> {
    let SpecInput { identity, scope } = input;
    if !valid_identity(&identity) {
        return Err(SpecError::Identity);
    }
    let display = display_scope(scope)?;
    let missing: Vec<_> = display
        .missing_owners
        .iter()
        .map(|item| (item.field, item.owner.as_deref()))
        .collect();
    let canonical = serde_json::to_vec(&(
        "mw-shared-spec/1",
        &identity.case_id,
        &identity.spec_id,
        &identity.version,
        display.scope.fields(),
        missing,
    ))
    .expect("strings, arrays, and nulls always serialize");
    let reference = SpecRef {
        identity,
        spec_sha256: mw_pack::sha256(&canonical),
    };
    Ok(SharedSpec { reference, display })
}

/// Project a reference and scope already verified together by the local edition reader.
pub fn project_sealed_spec(reference: SpecRef, scope: SpecScope) -> Result<SharedSpec, SpecError> {
    if !is_digest(&reference.spec_sha256) {
        return Err(SpecError::Digest);
    }
    if !valid_identity(&reference.identity) {
        return Err(SpecError::Identity);
    }
    Ok(SharedSpec {
        reference,
        display: display_scope(scope)?,
    })
}

/// Attach a verified packet reference carrying its own spec identity and digest.
pub fn bind_spec(spec: &SharedSpec, packet: &Binding) -> Option<SpecHeader> {
    (valid_ref(&spec.reference)
        && spec.reference == packet.spec
        && is_digest(&packet.packet_sha256))
    .then(|| SpecHeader {
        binding: packet.clone(),
        display: spec.display.clone(),
    })
}

/// The current binding comes from the selected case and packet, independent of the candidate.
pub fn binding_state(candidate: Option<&Binding>, current: Option<&Binding>) -> BindingState {
    if let (Some(candidate), Some(current)) = (candidate, current)
        && candidate == current
        && valid_ref(&current.spec)
        && is_digest(&current.packet_sha256)
    {
        return BindingState::Current;
    }
    BindingState::Stale
}

pub fn bind_artifact<T>(
    binding: &Binding,
    id: String,
    state: String,
    value: T,
) -> Result<BoundArtifact<T>, SpecError> {
    if !valid_ref(&binding.spec)
        || !is_digest(&binding.packet_sha256)
        || !is_text(&id)
        || !is_text(&state)
    {
        return Err(SpecError::Artifact);
    }
    Ok(BoundArtifact {
        id,
        binding: binding.clone(),
        state,
        value,
    })
}

pub fn project_artifact<'a, T>(
    artifact: &'a BoundArtifact<T>,
    current: Option<&Binding>,
) -> ArtifactView<'a, T> {
    let freshness = if artifact.state == "STALE" {
        BindingState::Stale
    } else {
        binding_state(Some(&artifact.binding), current)
    };
    let usable = freshness == BindingState::Current;
    ArtifactView {
        id: &artifact.id,
        binding: &artifact.binding,
        state: if usable { &artifact.state } else { "STALE" },
        value: usable.then_some(&artifact.value),
        binding_state: freshness,
        original_state: &artifact.state,
    }
}

/// Call at admission, using the current binding from the same transaction as the write.
pub fn check_evaluator_return(
    candidate: Option<&Binding>,
    current: Option<&Binding>,
) -> EvaluatorReturnDecision {
    let accepted = binding_state(candidate, current) == BindingState::Current;
    EvaluatorReturnDecision {
        accepted,
        reason: (!accepted).then_some(EvaluatorReturnReason::StaleBinding),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::{Value, json};

    fn fixture() -> Value {
        serde_json::from_str(include_str!(
            "../../../../tests/workflow/spec/cases.fixture.json"
        ))
        .expect("valid shared FIXTURE")
    }

    fn input(example: &Value) -> SpecInput {
        serde_json::from_value(example["input"].clone()).expect("typed spec input")
    }

    fn packet(spec: &SharedSpec, sha: &Value) -> Binding {
        Binding {
            spec: spec.reference.clone(),
            packet_sha256: sha.as_str().unwrap().to_owned(),
        }
    }

    #[test]
    fn fixture_specs_match_canonical_digests_and_owner_gaps() {
        let fixture = fixture();
        assert_eq!(fixture["provenance"], "FIXTURE");
        assert_eq!(fixture["artifactValue"]["provenance"], "FIXTURE");
        for example in fixture["specs"].as_array().unwrap() {
            let input = input(example);
            let fields = &example["expectedPayload"][4];
            let expected = json!({
                "caseId": input.identity.case_id,
                "specId": input.identity.spec_id,
                "version": input.identity.version,
                "specSha256": example["specSha256"],
                "presentation": {"ingredient": fields[0], "strength": fields[1],
                    "dosageForm": fields[2], "route": fields[3]},
                "jurisdiction": fields[4], "channel": fields[5], "cutoff": fields[6],
                "missingOwners": example["missingOwners"],
            });
            let spec = seal_spec(input).unwrap();
            assert_eq!(json!(spec), expected, "{}", example["id"]);
            assert_eq!(
                serde_json::from_value::<SharedSpec>(expected).unwrap(),
                spec
            );
        }
    }

    #[test]
    fn fixture_scenarios_project_stale_and_guard_evaluator_returns() {
        let fixture = fixture();
        let specs = fixture["specs"].as_array().unwrap();
        let original = seal_spec(input(&specs[0])).unwrap();
        let original_packet = packet(&original, &fixture["packetDigests"]["original"]);
        for example in fixture["scenarios"].as_array().unwrap() {
            let mut candidate = json!(original_packet);
            candidate
                .as_object_mut()
                .unwrap()
                .extend(example["change"].as_object().unwrap().clone());
            let recorded_binding: Binding = serde_json::from_value(candidate.clone()).unwrap();
            let header = specs
                .iter()
                .find(|spec| spec["id"] == example["currentSpec"])
                .map(|selected| {
                    let current = seal_spec(input(selected)).unwrap();
                    let packet = packet(
                        &current,
                        &fixture["packetDigests"][example["currentPacket"].as_str().unwrap()],
                    );
                    let header = bind_spec(&current, &packet).unwrap();
                    let mut expected = json!(current);
                    expected["packetSha256"] = json!(packet.packet_sha256);
                    assert_eq!(json!(header), expected, "{}", example["id"]);
                    assert_eq!(
                        serde_json::from_value::<SpecHeader>(expected).unwrap(),
                        header
                    );
                    header
                });
            let current = header.as_ref().map(|header| &header.binding);
            let state = example["originalState"].as_str().unwrap();
            let artifact = bind_artifact(
                &recorded_binding,
                "FIXTURE-artifact".into(),
                state.into(),
                fixture["artifactValue"].clone(),
            )
            .unwrap();
            let stale = example["expectedState"] == "STALE";
            let expected_state = if stale { "STALE" } else { state };
            let expected_value = if stale {
                &Value::Null
            } else {
                &fixture["artifactValue"]
            };
            assert_eq!(
                json!(project_artifact(&artifact, current)),
                json!({
                    "id": "FIXTURE-artifact", "binding": candidate, "state": expected_state,
                    "originalState": state, "bindingState": example["expectedState"],
                    "value": expected_value,
                }),
                "{}",
                example["id"]
            );
            assert_eq!(
                json!(artifact),
                json!({
                    "id": "FIXTURE-artifact", "binding": candidate, "state": state, "value": fixture["artifactValue"],
                }),
                "{}",
                example["id"]
            );
            let expected_return = if example["evaluatorAccepted"] == true {
                json!({"accepted": true})
            } else {
                json!({"accepted": false, "reason": "STALE_BINDING"})
            };
            assert_eq!(
                json!(check_evaluator_return(Some(&recorded_binding), current)),
                expected_return,
                "{}",
                example["id"]
            );
        }
    }

    #[test]
    fn imported_spec_keeps_the_source_pin() {
        let fixture = fixture();
        let input = input(&fixture["specs"][0]);
        let source = SpecRef {
            identity: input.identity.clone(),
            spec_sha256: fixture["sealedSpecSha256"].as_str().unwrap().to_owned(),
        };
        let imported = project_sealed_spec(source.clone(), input.scope.clone()).unwrap();
        assert_eq!(imported.reference, source);
        let pinned = &fixture["packetDigests"]["original"];
        let header = bind_spec(&imported, &packet(&imported, pinned)).unwrap();
        let mut expected = json!(imported);
        expected["packetSha256"] = pinned.clone();
        assert_eq!(json!(header), expected);
        let local = seal_spec(input).unwrap();
        assert!(bind_spec(&imported, &packet(&local, pinned)).is_none());
    }

    #[test]
    fn absent_and_malformed_bindings_fail_closed() {
        let fixture = fixture();
        let spec = seal_spec(input(&fixture["specs"][0])).unwrap();
        let valid = packet(&spec, &fixture["packetDigests"]["original"]);
        let mut invalid = valid.clone();
        invalid.packet_sha256.make_ascii_uppercase();
        assert!(bind_spec(&spec, &invalid).is_none());
        assert_eq!(
            binding_state(Some(&invalid), Some(&invalid)),
            BindingState::Stale
        );
        assert_eq!(
            json!(check_evaluator_return(None, Some(&valid))),
            json!({"accepted": false, "reason": "STALE_BINDING"})
        );
        assert_eq!(
            bind_artifact(
                &invalid,
                "FIXTURE-invalid".into(),
                "REVIEWED".into(),
                Value::Null
            ),
            Err(SpecError::Artifact),
        );
    }

    #[test]
    fn invalid_dates_identities_and_imported_pins_are_rejected() {
        let fixture = fixture();
        let baseline = input(&fixture["specs"][0]);
        for cutoff in [
            "1900-02-29",
            "2024-02-29\n",
            "0000-01-01",
            "2024-04-31",
            "2024-W01",
        ] {
            let mut revised = baseline.clone();
            revised.scope.scope.cutoff = Some(cutoff.into());
            assert_eq!(seal_spec(revised), Err(SpecError::Cutoff));
        }
        let mut invalid = baseline.clone();
        invalid.identity.case_id = "\u{200b} ".into();
        assert_eq!(seal_spec(invalid), Err(SpecError::Identity));
        assert_eq!(
            project_sealed_spec(
                SpecRef {
                    identity: baseline.identity,
                    spec_sha256: "bad".into()
                },
                baseline.scope,
            ),
            Err(SpecError::Digest),
        );
    }
}
