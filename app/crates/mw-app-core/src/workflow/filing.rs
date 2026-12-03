//! P11 internal verification questions for a Thai generic filing.
use super::spec::{Binding, BindingState, SpecField, SpecHeader, binding_state};
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Debug, Serialize)]
pub struct Bilingual {
    pub en: String,
    pub th: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FilingTask<'a> {
    pub id: String,
    pub owner: &'a str,
    pub affected_output: &'static str,
    pub question: Bilingual,
    pub evidence_request: Bilingual,
    pub lookup_ids: &'static [&'static str],
    pub status: &'static str,
    pub review_state: &'static str,
    pub rule_state: Option<&'static str>,
    pub due_date: Option<&'a str>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FilingLookup {
    pub id: &'static str,
    pub url: &'static str,
    pub repository_citation: &'static str,
}

#[derive(Debug, Serialize)]
pub struct FilingChecklist<'a> {
    pub jurisdiction: &'static str,
    pub status: &'static str,
    pub header: &'a SpecHeader,
    pub tasks: Vec<FilingTask<'a>>,
    pub lookups: &'static [FilingLookup],
}

#[derive(Debug, Serialize)]
pub enum FilingState {
    #[serde(rename = "current")]
    Current,
    #[serde(rename = "STALE")]
    Stale,
    #[serde(rename = "OUT_OF_SCOPE")]
    OutOfScope,
}

#[derive(Debug, Serialize)]
pub struct FilingChecklistView<'a> {
    pub state: FilingState,
    pub checklist: Option<FilingChecklist<'a>>,
}

impl Bilingual {
    fn from_pair((en, th): (&str, &str)) -> Self {
        Self { en: en.to_owned(), th: th.to_owned() }
    }
}

struct Check {
    id: &'static str,
    owner: &'static str,
    affected_output: &'static str,
    question: (&'static str, &'static str),
    evidence_request: (&'static str, &'static str),
    lookup_ids: &'static [&'static str],
}

const CHECKS: &[Check] = &[
    Check {
        id: "filing-path", owner: "RA", affected_output: "filing-path",
        question: ("Which Thai generic registration pathway applies to this presentation?", "ผลิตภัณฑ์ตามสเปกนี้ต้องตรวจสอบช่องทางการขึ้นทะเบียนยาสามัญของไทยช่องทางใด"),
        evidence_request: ("Thai FDA pathway document for this presentation and a dated RA applicability note. Include the NDI record if a product registration is cited.", "ขอเอกสาร อย. ที่ระบุช่องทางสำหรับผลิตภัณฑ์ตามสเปกนี้ พร้อมบันทึกลงวันที่ของฝ่ายทะเบียนยา หากอ้างทะเบียนตำรับ ให้แนบรายการจาก NDI"),
        lookup_ids: &["thai-ndi"],
    },
    Check {
        id: "governing-edition", owner: "RA", affected_output: "filing-path",
        question: ("Which edition and clauses govern this Thai filing at the spec cutoff?", "ณ วันตัดข้อมูลของสเปก ต้องใช้ข้อกำหนดการยื่นทะเบียนฉบับใดและข้อใด"),
        evidence_request: ("Thai FDA title, edition, effective date, exact clauses, and any amendment or transition provisions. If regional guidance is cited, include dated Thai adoption evidence for this form and route.", "ขอชื่อเอกสาร อย. ฉบับ วันที่มีผล ข้อที่เกี่ยวข้อง และประกาศแก้ไขหรือบทเฉพาะกาล หากอ้างแนวทางอาเซียน ให้แนบหลักฐานลงวันที่ว่าไทยรับแนวทางนั้นมาใช้กับรูปแบบยาและวิถีให้ยานี้"),
        lookup_ids: &["asean-be"],
    },
    Check {
        id: "comparator", owner: "RA", affected_output: "be-plan",
        question: ("Which reference product and source market are proposed, and what supports suitability for this presentation?", "จะใช้ผลิตภัณฑ์อ้างอิงใดจากตลาดใด และมีหลักฐานอะไรว่าเหมาะกับผลิตภัณฑ์ตามสเปกนี้"),
        evidence_request: ("Reference brand and manufacturer, active ingredient and basis, strength, dosage form and release type, route, source market, product or registry record, and Thai FDA source for comparator suitability.", "ขอชื่อการค้า ผู้ผลิต ตัวยาสำคัญและฐานการระบุความแรง ความแรง รูปแบบยาและลักษณะการปลดปล่อย วิถีให้ยา ตลาดที่จัดหา เอกสารผลิตภัณฑ์หรือรายการทะเบียน และหลักฐานจาก อย. ที่ใช้ประเมินความเหมาะสมของผลิตภัณฑ์อ้างอิง"),
        lookup_ids: &["thai-ndi"],
    },
    Check {
        id: "be-basis", owner: "RA", affected_output: "be-plan",
        question: ("What is the proposed basis for a bioequivalence (BE) study or a waiver for this presentation?", "จะเสนอให้ศึกษาชีวสมมูล (BE) หรือขอยกเว้นการศึกษา โดยอ้างหลักฐานอะไรสำหรับผลิตภัณฑ์ตามสเปกนี้"),
        evidence_request: ("Presentation-specific rationale, applicable Thai FDA clause and edition, and supporting data for a study or waiver. Include dated Thai adoption evidence if invoking regional guidance.", "ขอเหตุผลที่ใช้กับผลิตภัณฑ์ตามสเปกนี้ ข้อและฉบับของเอกสาร อย. พร้อมข้อมูลประกอบการศึกษาหรือการขอยกเว้น หากอ้างแนวทางอาเซียน ให้แนบหลักฐานลงวันที่ว่าไทยรับแนวทางนั้นมาใช้"),
        lookup_ids: &["asean-be"],
    },
    Check {
        id: "be-study-plan", owner: "BE", affected_output: "be-plan",
        question: ("If a study is proposed, what design, reference lot and test batch would be used?", "หากเสนอให้ศึกษาชีวสมมูล จะใช้รูปแบบการศึกษา รุ่นผลิตของยาอ้างอิง และรุ่นผลิตของยาทดสอบใด"),
        evidence_request: ("Draft protocol linked to the proposed comparator, reference lot record and test batch identity, scale and link to the proposed formulation and process.", "ขอร่างโครงร่างการศึกษาที่ระบุยาอ้างอิงที่เสนอ หลักฐานรุ่นผลิตของยาอ้างอิง และข้อมูลรุ่นผลิตกับขนาดการผลิตของยาทดสอบที่เชื่อมกับสูตรและกระบวนการผลิตที่เสนอ"),
        lookup_ids: &[],
    },
    Check {
        id: "be-schedule", owner: "BE", affected_output: "technical-timeline",
        question: ("What dates and dependencies support the proposed BE timeline?", "มีหลักฐานอะไรยืนยันวันที่และเงื่อนไขที่ต้องทำให้เสร็จก่อนในแผนงาน BE ที่เสนอ"),
        evidence_request: ("Dated plan for reference sourcing, test batch release, study and reporting, or a dated RA note explaining why a study schedule does not apply.", "ขอแผนลงวันที่สำหรับการจัดหายาอ้างอิง การปล่อยผ่านรุ่นผลิตของยาทดสอบ การศึกษา และการออกรายงาน หรือบันทึกลงวันที่จากฝ่ายทะเบียนยาที่อธิบายเหตุผลหากไม่ต้องจัดทำกำหนดการศึกษา"),
        lookup_ids: &[],
    },
    Check {
        id: "formulation-process", owner: "R&D", affected_output: "submission-dossier",
        question: ("Which formulation and manufacturing process will the team assess for this spec edition?", "สำหรับสเปกฉบับนี้ ทีมจะประเมินสูตรตำรับและกระบวนการผลิตใด"),
        evidence_request: ("Controlled formulation and process documents covering active ingredient and strength basis, release characteristics, manufacturing site and batch scale.", "ขอเอกสารควบคุมสูตรและกระบวนการผลิตที่ระบุตัวยาสำคัญและฐานการระบุความแรง ลักษณะการปลดปล่อย สถานที่ผลิต และขนาดรุ่นผลิต"),
        lookup_ids: &[],
    },
    Check {
        id: "pack-unit", owner: "RD/RA", affected_output: "unit-crosswalk",
        question: ("Which product and pack codes and count per pack match this exact presentation?", "รหัสผลิตภัณฑ์ รหัสบรรจุภัณฑ์ และจำนวนหน่วยต่อบรรจุภัณฑ์ใดตรงกับผลิตภัณฑ์ตามสเปกนี้"),
        evidence_request: ("Controlled pack specification and dated code-list entries (including TMT identifier and level where applicable), with raw code, original unit, exact presentation match, pack size and conversion factor.", "ขอเอกสารควบคุมบรรจุภัณฑ์และรายการรหัสที่ระบุฉบับหรือวันที่มีผล รวมถึงรหัสและระดับ TMT หากเกี่ยวข้อง ระบุรหัสและหน่วยเดิม ผลการตรวจความตรงกับสเปก จำนวนหน่วยต่อบรรจุภัณฑ์ และตัวคูณแปลงหน่วย"),
        lookup_ids: &[],
    },
    Check {
        id: "labelling", owner: "RA", affected_output: "labels",
        question: ("Which draft labels and product information will be reviewed, and which Thai text governs them?", "จะตรวจร่างฉลากและเอกสารข้อมูลยาฉบับใด และอ้างข้อกำหนดไทยฉบับใด"),
        evidence_request: ("Draft labels by pack, proposed product information, and the applicable Thai FDA edition and clauses with an RA mapping to this presentation.", "ขอร่างฉลากแยกตามขนาดบรรจุ ร่างเอกสารข้อมูลยา เอกสาร อย. ฉบับและข้อที่เกี่ยวข้อง และบันทึกฝ่ายทะเบียนยาว่าแต่ละข้อใช้กับผลิตภัณฑ์ตามสเปกนี้อย่างไร"),
        lookup_ids: &[],
    },
    Check {
        id: "establishment", owner: "QA", affected_output: "submission-dossier",
        question: ("Which establishment will manufacture or import the proposed presentation, and what evidence covers its scope?", "สถานประกอบการใดจะผลิตหรือนำเข้าผลิตภัณฑ์ตามสเปกนี้ และมีหลักฐานอะไรยืนยันขอบเขตที่ได้รับอนุญาต"),
        evidence_request: ("Dated evidence of the specific site and activity, licence scope and supporting QA documents. Catalogue entries may help locate the site.", "ขอหลักฐานลงวันที่ที่ระบุสถานที่ กิจกรรม และขอบเขตใบอนุญาต พร้อมเอกสารประกอบจากฝ่ายประกันคุณภาพ โดยใช้แค็ตตาล็อกเป็นจุดเริ่มต้นในการค้นหาสถานที่"),
        lookup_ids: &["thai-manufacturers", "thai-importers"],
    },
];

// These are lookup leads. They supply no rule, edition, or product-level finding.
const LOOKUPS: &[FilingLookup] = &[
    FilingLookup {
        id: "thai-ndi",
        url: "https://ndi.fda.moph.go.th/drug_info",
        repository_citation: "docs/research/THAI-OPEN-DATA-G3.md#source-survey",
    },
    FilingLookup {
        id: "asean-be",
        url: "https://asean.org/wp-content/uploads/2021/01/ASEAN-Guideline-for-the-Conduct-of-Bioavailability-and-Bioequivalence-Studies.pdf",
        repository_citation: "docs/receipts/MW-G3B-BE.md",
    },
    FilingLookup {
        id: "thai-manufacturers",
        url: "https://data.go.th/en/dataset/drug-manufacturing-licensee",
        repository_citation: "data-pack/thai/recipes/sources.json#/7",
    },
    FilingLookup {
        id: "thai-importers",
        url: "https://data.go.th/en/dataset/drug-import-licensee",
        repository_citation: "data-pack/thai/recipes/sources.json#/8",
    },
];

fn spec_field(field: SpecField) -> (&'static str, &'static str, &'static str, &'static str) {
    match field {
        SpecField::Ingredient => ("presentation.ingredient", "active ingredient and strength basis", "ตัวยาสำคัญและฐานการระบุความแรง", "R&D"),
        SpecField::Strength => ("presentation.strength", "strength per unit", "ความแรงต่อหน่วย", "R&D"),
        SpecField::DosageForm => ("presentation.dosageForm", "dosage form and release type", "รูปแบบยาและลักษณะการปลดปล่อย", "R&D"),
        SpecField::Route => ("presentation.route", "route of administration", "วิถีให้ยา", "R&D"),
        SpecField::Jurisdiction => ("jurisdiction", "filing jurisdiction", "ประเทศที่จะยื่นทะเบียน", "RA"),
        SpecField::Channel => ("channel", "target channel", "ช่องทางจำหน่ายเป้าหมาย", "RD/RA"),
        SpecField::Cutoff => ("cutoff", "evidence cutoff", "วันตัดข้อมูลหลักฐาน", "RD/RA"),
    }
}

fn valid_day(day: &str) -> bool {
    let bytes = day.as_bytes();
    if !matches!(bytes, [_, _, _, _, b'-', _, _, b'-', _, _])
        || !bytes.iter().enumerate().all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit())
    {
        return false;
    }
    let year: u32 = day[..4].parse().expect("four digits");
    let month: usize = day[5..7].parse().expect("two digits");
    let date: u32 = day[8..].parse().expect("two digits");
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days = [31, if leap { 29 } else { 28 }, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    year > 0 && (1..=12).contains(&month) && (1..=days[month - 1]).contains(&date)
}

fn due_date<'a>(dates: &'a BTreeMap<String, String>, id: &str) -> Option<&'a str> {
    dates.get(id).map(String::as_str).filter(|date| valid_day(date))
}

/// Build an internal review checklist for the verified current header and requested case pins.
pub fn build_filing_checklist<'a>(
    requested: Option<&Binding>,
    current: Option<&'a SpecHeader>,
    due_dates: &'a BTreeMap<String, String>,
) -> FilingChecklistView<'a> {
    let Some(header) = current.filter(|header| {
        binding_state(requested, Some(&header.binding)) == BindingState::Current
    }) else {
        return FilingChecklistView { state: FilingState::Stale, checklist: None };
    };
    if header.display.scope.jurisdiction.as_deref().is_some_and(|jurisdiction| jurisdiction != "TH") {
        return FilingChecklistView { state: FilingState::OutOfScope, checklist: None };
    }

    let spec_tasks = header.display.missing_owners.iter().map(|missing| {
        let (field, en, th, default_owner) = spec_field(missing.field);
        let id = format!("spec:{field}");
        FilingTask {
            due_date: due_date(due_dates, &id),
            id,
            owner: missing.owner.as_deref().unwrap_or(default_owner),
            affected_output: "shared-spec",
            question: Bilingual {
                en: format!("What is the {en} for this case?"),
                th: format!("{th}ของกรณีนี้คืออะไร"),
            },
            evidence_request: Bilingual {
                en: format!("Dated spec record or approved case note that confirms the {en}."),
                th: format!("ขอสเปกหรือบันทึกของกรณีที่ลงวันที่และยืนยัน{th}"),
            },
            lookup_ids: &[],
            status: "OPEN",
            review_state: "HUMAN_PENDING",
            rule_state: None,
        }
    });
    let checks = CHECKS.iter().map(|check| FilingTask {
        id: check.id.to_owned(),
        owner: check.owner,
        affected_output: check.affected_output,
        question: Bilingual::from_pair(check.question),
        evidence_request: Bilingual::from_pair(check.evidence_request),
        lookup_ids: check.lookup_ids,
        status: "OPEN",
        review_state: "HUMAN_PENDING",
        rule_state: Some("UNVERIFIED"),
        due_date: due_date(due_dates, check.id),
    });

    FilingChecklistView {
        state: FilingState::Current,
        checklist: Some(FilingChecklist {
            jurisdiction: "TH",
            status: "OPEN",
            header,
            tasks: spec_tasks.chain(checks).collect(),
            lookups: LOOKUPS,
        }),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workflow::spec::{Presentation, Scope, SpecInput, bind_spec, seal_spec};
    use serde::Deserialize;
    use serde_json::{Value, json};

    #[derive(Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Fixture {
        provenance: String,
        spec: SpecInput,
        packet_sha256: String,
        due_dates: BTreeMap<String, String>,
        open_checks: Vec<Value>,
        expected_missing_tasks: Vec<Value>,
        lookups: Vec<Value>,
    }

    fn fixture() -> Fixture {
        let fixture: Fixture = serde_json::from_str(include_str!(
            "../../../../tests/workflow/filing/cases.fixture.json"
        )).unwrap();
        assert_eq!(fixture.provenance, "FIXTURE");
        fixture
    }

    fn header(input: SpecInput, packet_sha256: &str) -> SpecHeader {
        let spec = seal_spec(input).unwrap();
        let binding = Binding { spec: spec.reference.clone(), packet_sha256: packet_sha256.into() };
        bind_spec(&spec, &binding).unwrap()
    }

    #[test]
    fn complete_header_keeps_every_check_open() {
        let f = fixture();
        let current = header(f.spec, &f.packet_sha256);
        assert_eq!(json!(build_filing_checklist(Some(&current.binding), Some(&current), &f.due_dates)), json!({
            "state": "current",
            "checklist": {
                "jurisdiction": "TH",
                "status": "OPEN",
                "header": current,
                "tasks": f.open_checks,
                "lookups": f.lookups,
            },
        }));
    }

    #[test]
    fn missing_header_fields_have_individual_tasks_and_owner_fallbacks() {
        let mut f = fixture();
        f.spec.scope.scope = Scope {
            presentation: Presentation { ingredient: None, strength: None, dosage_form: None, route: None },
            jurisdiction: None,
            channel: None,
            cutoff: None,
        };
        f.spec.scope.owners.insert(SpecField::Strength, "Formulation lead".into());
        let current = header(f.spec, &f.packet_sha256);
        f.expected_missing_tasks.extend(f.open_checks);
        assert_eq!(json!(build_filing_checklist(Some(&current.binding), Some(&current), &f.due_dates)), json!({
            "state": "current",
            "checklist": {
                "jurisdiction": "TH",
                "status": "OPEN",
                "header": current,
                "tasks": f.expected_missing_tasks,
                "lookups": f.lookups,
            },
        }));
        assert_eq!(current.display.scope.jurisdiction, None);
    }

    #[test]
    fn no_task_plan_leaves_all_due_dates_null() {
        let f = fixture();
        let current = header(f.spec, &f.packet_sha256);
        let dates = BTreeMap::new();
        let checklist = build_filing_checklist(Some(&current.binding), Some(&current), &dates).checklist.unwrap();
        assert!(checklist.tasks.iter().all(|task| task.due_date.is_none()));
    }

    #[test]
    fn verified_non_thai_case_is_out_of_scope() {
        let mut f = fixture();
        f.spec.scope.scope.jurisdiction = Some("US".into());
        let us = header(f.spec, &f.packet_sha256);
        assert_eq!(json!(build_filing_checklist(Some(&us.binding), Some(&us), &f.due_dates)), json!({
            "state": "OUT_OF_SCOPE", "checklist": null
        }));
    }

    #[test]
    fn changed_strength_invalidates_old_pins() {
        let mut f = fixture();
        let original = header(f.spec.clone(), &f.packet_sha256);
        f.spec.scope.scope.presentation.strength = Some("20 mg".into());
        let changed = header(f.spec, &f.packet_sha256);
        assert_eq!(json!(build_filing_checklist(Some(&original.binding), Some(&changed), &f.due_dates)), json!({
            "state": "STALE", "checklist": null
        }));
    }

    #[test]
    fn independent_packet_change_invalidates_old_pins() {
        let f = fixture();
        let original = header(f.spec.clone(), &f.packet_sha256);
        let changed = header(f.spec, &"b".repeat(64));
        assert_eq!(json!(build_filing_checklist(Some(&original.binding), Some(&changed), &f.due_dates)), json!({
            "state": "STALE", "checklist": null
        }));
    }

    #[test]
    fn missing_or_invalid_binding_withholds_checklist() {
        let f = fixture();
        let current = header(f.spec, &f.packet_sha256);
        let mut invalid = current.clone();
        invalid.binding.spec.spec_sha256 = "malformed".into();
        let stale = json!({"state": "STALE", "checklist": null});
        for (requested, selected) in [
            (None, Some(&current)),
            (Some(&current.binding), None),
            (Some(&invalid.binding), Some(&invalid)),
        ] {
            assert_eq!(json!(build_filing_checklist(requested, selected, &f.due_dates)), stale);
        }
    }
}
