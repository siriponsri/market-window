"""Build equivalent Thai and English document models from the verified projection."""
from dataclasses import dataclass, field
from decimal import Decimal, ROUND_CEILING
from hashlib import sha256

NOTICE = "Decision support only. Qualified counsel determines freedom to operate."
TITLES = {
    "dossier": ("Digital Product Dossier", "แฟ้มข้อมูลผลิตภัณฑ์"),
    "fto": ("FTO evidence pack", "ชุดหลักฐานสำหรับทบทวน FTO"),
    "letter": ("Hand-off letter", "หนังสือขอข้อมูลเพื่อส่งต่อ"),
    "investment": ("Product Investment Proposal", "ข้อเสนอการลงทุนพัฒนาผลิตภัณฑ์"),
    "portfolio": ("Portfolio screening report", "รายงานคัดกรองกลุ่มผลิตภัณฑ์"),
}
ROUTES = {
    "dip": ("Department of Intellectual Property (Thailand)", "กรมทรัพย์สินทางปัญญา",
            "Please identify the procedure and records required to request Thai patent status.",
            "ขอทราบขั้นตอนและเอกสารที่ต้องใช้เพื่อขอตรวจสอบสถานะสิทธิบัตรในประเทศไทย"),
    "fda": ("Thai Food and Drug Administration", "สำนักงานคณะกรรมการอาหารและยา",
            "Please identify the form and channel for a Thai drug registration inquiry.",
            "ขอทราบแบบฟอร์มและช่องทางสอบถามข้อมูลทะเบียนตำรับยา"),
    "counsel": ("Qualified patent counsel", "ที่ปรึกษากฎหมายสิทธิบัตร",
                "Please identify the records and scope needed to review the proposed acts in Thailand.",
                "ขอให้ระบุเอกสารและขอบเขตที่ต้องใช้ในการตรวจสอบกิจกรรมที่วางแผนไว้ในประเทศไทย"),
}


@dataclass(frozen=True)
class Span:
    value: str
    lang: str


def en(value):
    return Span(str(value), "en")


@dataclass
class Edition:
    kind: str
    lang: str
    issue: str
    cutoff: str
    release: str
    key: str
    route: str
    blocks: list = field(default_factory=list)
    sources: list = field(default_factory=list)

    def tr(self, english, thai):
        return thai if self.lang == "th" else english

    @property
    def title(self):
        return self.tr(*TITLES[self.kind])

    @property
    def document_id(self):
        identity = f"{self.release}/{self.cutoff}/{self.key}/{self.route if self.kind == 'letter' else ''}"
        suffix = sha256(identity.encode()).hexdigest()[:10].upper()
        return f"MW-{self.kind.upper()}-{self.lang.upper()}-{suffix}"

    def section(self, english, thai):
        self.blocks.append(("h2", self.tr(english, thai)))

    def paragraph(self, *parts):
        self.blocks.append(("p", parts))

    def table(self, headings, rows):
        self.blocks.append(("table", ([self.tr(*heading) for heading in headings], rows)))

    def source(self, source, locator):
        row = (source["source_id"], source["issuer"], source["edition"], locator,
               source["sha256"], source.get("canonical_url"))
        if row not in self.sources:
            self.sources.append(row)
        return f"[{self.sources.index(row) + 1}]"

    def seed_source(self, inputs, label, version, locator):
        return self.source({"source_id": label, "issuer": "Market Window fictional fixtures",
                            "edition": version, "sha256": inputs.ledger[label]}, locator)

    def gap(self):
        self.paragraph(self.tr("Unresolved. No eligible record in this edition.",
                               "ยังไม่ได้ข้อยุติ ฉบับนี้ยังไม่มีข้อมูลที่ใช้ยืนยันได้"))


def case_identity(doc, inputs, drug):
    refs = " ".join(doc.source(source, locator) for source, locator in inputs.identity_sources(drug))
    doc.paragraph(en(inputs.name(drug)), en(f"({drug}) {refs}"))


def track_context(doc, inputs, drug):
    case_identity(doc, inputs, drug)
    claim = inputs.forecasts[drug]
    evidence = claim["evidence"]
    ref = doc.source(inputs.source_catalog[evidence["source_id"]], evidence["locator"])
    value = f'{Decimal(str(claim["calibrated"])) * 100:.2f}%'
    doc.paragraph(doc.tr("Model estimate (M3)", "ค่าประมาณจากแบบจำลอง (M3)"), en(f"{value} {ref}"))
    doc.paragraph(doc.tr(
        "Endpoint: first final US generic approval. Prospective outcomes pending. Horizon ends",
        "เกณฑ์ที่ติดตาม: การอนุมัติยาสามัญครั้งแรกแบบสมบูรณ์ในสหรัฐฯ ยังไม่ทราบผล วันสิ้นสุดช่วงติดตาม"),
        en(inputs.end))


def dossier(doc, inputs, drug):
    doc.paragraph(doc.tr("Decision requested: review the candidate for development in Thailand.",
                         "เรื่องเสนอพิจารณา: ทบทวนผลิตภัณฑ์ที่อาจพัฒนาในประเทศไทย"))
    doc.paragraph(doc.tr("Next reviewer: business development.", "ผู้ทบทวนลำดับถัดไป: ทีมพัฒนาธุรกิจ"))
    if inputs.kind == "replay":
        row = inputs.replay[drug]
        doc.paragraph(doc.tr("Historical replay. Outcomes remain hidden.",
                             "กรณีย้อนหลัง ฉบับนี้ยังไม่เปิดเผยผลลัพธ์"))
        doc.paragraph(en(row["display_name"]), en(f'({drug})'))
        doc.section("Archived US records", "เอกสารย้อนหลังจากสหรัฐฯ")
        for field, label in (("products", "listed_products"), ("patent", "listed_us_patent")):
            ref = row[f"{field}_evidence"]
            citation = doc.source(inputs.source_catalog[ref["source_id"]], ref["locator"])
            value = row[label]
            doc.paragraph(en(", ".join(value) if isinstance(value, list) else value), en(citation))
        return
    track_context(doc, inputs, drug)
    doc.paragraph(doc.tr("Supported US approval date and Thai launch target: unresolved.",
                         "วันที่อนุมัติในสหรัฐฯ และเป้าหมายเริ่มจำหน่ายในไทย: ยังต้องตรวจสอบ"))
    for english, thai, owner, thai_owner in (
        ("Market", "ตลาด", "Business development", "ทีมพัฒนาธุรกิจ"),
        ("Scientific evidence", "หลักฐานทางวิทยาศาสตร์", "Scientific reviewer", "ผู้ทบทวนหลักฐานทางวิทยาศาสตร์"),
        ("Regulatory records", "ข้อมูลทะเบียนยา", "Regulatory affairs", "ทีมทะเบียนยา"),
        ("Patent records", "ข้อมูลสิทธิบัตร", "Patent reviewer", "ผู้ทบทวนข้อมูลสิทธิบัตร"),
    ):
        doc.section(english, thai)
        doc.gap()
        doc.paragraph(doc.tr(f"Follow-up: {owner}.", f"ผู้ติดตาม: {thai_owner}"))


def fto(doc, inputs, drug):
    doc.paragraph(doc.tr("Assignment: prepare the Thai case for qualified counsel.",
                         "งานที่มอบหมาย: เตรียมข้อมูลในประเทศไทยให้ที่ปรึกษากฎหมายสิทธิบัตรทบทวน"))
    doc.paragraph(en(NOTICE))
    case_identity(doc, inputs, drug)
    doc.section("Intended acts and search scope", "กิจกรรมที่วางแผนไว้และขอบเขตการสืบค้น")
    doc.paragraph(doc.tr("Intended acts, presentation and dates: awaiting confirmation.",
                         "กิจกรรมที่วางแผนไว้ รูปแบบยา และวันที่: รอการยืนยัน"))
    doc.paragraph(doc.tr("Territory: Thailand. Search history and source coverage: unavailable.",
                         "พื้นที่: ประเทศไทย ประวัติการสืบค้นและขอบเขตแหล่งข้อมูล: ยังไม่มีข้อมูล"))
    doc.section("Claim comparison and exhibits", "การเทียบข้อถือสิทธิและเอกสารประกอบ")
    doc.paragraph(doc.tr("Original claim text, dependencies, exhibits and reviewer comments: unavailable.",
                         "ข้อความข้อถือสิทธิฉบับเดิม ความเชื่อมโยงระหว่างข้อ เอกสารประกอบ และความเห็นผู้ทบทวน: ยังไม่มีข้อมูล"))
    doc.section("Open tasks", "งานที่ต้องติดตาม")
    doc.paragraph(doc.tr("Regulatory affairs: record the planned acts and confirm the presentation. Counsel: define the search and review scope.",
                         "ทีมทะเบียนยา: บันทึกกิจกรรมที่วางแผนไว้และยืนยันรูปแบบยา ที่ปรึกษากฎหมาย: กำหนดขอบเขตการสืบค้นและการทบทวน"))
    doc.paragraph(doc.tr("G4 draft and verification record: unavailable.",
                         "ร่างและบันทึกการตรวจสอบจาก G4: ยังไม่มีข้อมูล"))


def letter(doc, inputs, drug):
    companies, label, version = inputs.thai("companies.json")
    company = companies["records"][0]
    ref = doc.seed_source(inputs, label, version, "/records/0")
    en_route, th_route, en_request, th_request = ROUTES[doc.route]
    doc.paragraph(doc.tr("Private company draft. Review and signature pending.",
                         "ร่างหนังสือบริษัท รอตรวจทานและลงนาม"))
    doc.paragraph(doc.tr("Sender:", "ผู้ส่ง:"), doc.tr(company["name_en"], company["name_th"]), en(ref))
    doc.paragraph(doc.tr("To:", "เรียน"), doc.tr(en_route, th_route))
    doc.paragraph(doc.tr("Subject: Request for information", "เรื่อง ขอข้อมูลประกอบการตรวจสอบ"))
    case_identity(doc, inputs, drug)
    products, label, version = inputs.thai("portfolios.json")
    sample = next(((i, row) for i, row in enumerate(products["records"])
                   if row["drug_id"] == drug and row["company_id"] == company["id"]), None)
    if sample:
        index, presentation = sample
        doc.paragraph(doc.tr("Example presentation (fictional):", "ตัวอย่างรูปแบบยา (สมมติ): ยาเม็ดเคลือบฟิล์ม"),
                      en(presentation["form"]) if doc.lang == "en" else "",
                      en(f'{presentation["strength_mg"]} mg'),
                      en(doc.seed_source(inputs, label, version, f"/records/{index}")))
    doc.paragraph(doc.tr(en_request, th_request))
    if doc.route in {"dip", "counsel"}:
        doc.paragraph(en(NOTICE))
    doc.paragraph(doc.tr("Enclosures: none selected. Next action: sender to review.",
                         "สิ่งที่ส่งมาด้วย: ยังไม่ได้เลือกเอกสาร ผู้ส่งเป็นผู้ตรวจทานขั้นถัดไป"))
    doc.paragraph(doc.tr("G4 drafting record: unavailable.", "บันทึกการร่างด้วย G4: ยังไม่มีข้อมูล"))
    doc.paragraph(doc.tr("Signature ____________________", "ลงชื่อ ____________________"))


def scenario(row):
    units = row["sellingMonths"] * row["unitsPerMonth"]
    price, cost, fixed, funding = (Decimal(row[k]) for k in
                                   ("unitPrice", "unitVariableCost", "fixedCost", "investment"))
    margin = price - cost
    net = margin * units - fixed - funding
    break_even = ((fixed + funding) / margin).to_integral_value(rounding=ROUND_CEILING) if margin > 0 else None
    return units, price * units, margin * units, net, net / funding if funding > 0 else None, break_even


def investment(doc, inputs, drug):
    studio, label, version = inputs.seed("a", "studio.json")
    doc.paragraph(doc.tr("Decision requested: review a development funding proposal for Thailand.",
                         "เรื่องเสนอพิจารณา: ทบทวนข้อเสนอขอทุนพัฒนาผลิตภัณฑ์สำหรับประเทศไทย"))
    case_identity(doc, inputs, drug)
    doc.paragraph(doc.tr("Decision owner: unresolved. Next review: finance team.",
                         "ผู้มีอำนาจตัดสินใจ: รอระบุ ผู้ทบทวนลำดับถัดไป: ทีมการเงิน"))
    if drug == studio["drugId"] and studio["synthetic"]:
        rows = studio["scenarios"]
        doc.paragraph(doc.tr("Fictional scenario. Funding input:", "สถานการณ์สมมติ วงเงินที่ใช้คำนวณ:"),
                      en(f'{rows[0]["currency"]} {int(rows[0]["investment"]):,}'),
                      en(doc.seed_source(inputs, label, version, "/scenarios/0/investment")))
        doc.section("Alternatives and downside", "ทางเลือกและกรณีผลประกอบการต่ำกว่าคาด")
        labels = {"base": ("Base", "กรณีฐาน"), "downside": ("Downside", "กรณีต่ำกว่าคาด"),
                  "delayed": ("Delayed", "กรณีล่าช้า")}
        for index, row in enumerate(rows):
            units, revenue, contribution, net, roi, break_even = scenario(row)
            ref = doc.seed_source(inputs, label, version, f"/scenarios/{index}")
            doc.paragraph(doc.tr(*labels[row["kind"]]), en(f'{row["periodStart"]} / {row["periodEnd"]} {ref}'))
            doc.table([("Input", "ข้อมูลตั้งต้น"), ("Saved value", "ค่าที่บันทึกไว้")], [
                [doc.tr("Selling months × tablets/month", "เดือนที่ขาย × เม็ดต่อเดือน"),
                 en(f'{row["sellingMonths"]} × {row["unitsPerMonth"]}')],
                [doc.tr("Price / variable cost (THB per tablet)", "ราคา / ต้นทุนผันแปร (บาทต่อเม็ด)"),
                 en(f'{row["unitPrice"]} / {row["unitVariableCost"]}')],
                [doc.tr("Fixed cost / funding (THB)", "ต้นทุนคงที่ / เงินลงทุน (บาท)"),
                 en(f'{row["fixedCost"]} / {row["investment"]}')],
            ])
            doc.table([("Units", "จำนวนเม็ด"), ("Revenue (THB)", "รายได้ (บาท)"),
                       ("Contribution (THB)", "ส่วนเกินหลังหักต้นทุนผันแปร (บาท)"),
                       ("Net (THB)", "ผลสุทธิ (บาท)"), ("Simple ROI", "ผลตอบแทนแบบง่าย"),
                       ("Break-even units", "จำนวนเม็ด ณ จุดคุ้มทุน")],
                      [[en(f"{v:,}") for v in (units, revenue, contribution, net)]
                       + [en(f"{roi:.0%}"), en(f"{break_even:,}")]])
    else:
        doc.paragraph(doc.tr("Funding, currency, assumptions and alternatives: unresolved.",
                             "เงินลงทุน สกุลเงิน สมมติฐาน และทางเลือก: รอระบุ"))
    doc.section("Milestones, stop conditions and approval", "กำหนดงาน เงื่อนไขการหยุด และการอนุมัติ")
    doc.paragraph(doc.tr("Milestones and stop conditions: awaiting owner review.",
                         "กำหนดงานและเงื่อนไขการหยุด: รอผู้รับผิดชอบทบทวน"))
    doc.paragraph(doc.tr("Decision ____________________    Signature ____________________",
                         "ผลการพิจารณา ____________________    ลงชื่อ ____________________"))


def portfolio(doc, inputs, _drug):
    eligible, capacity = len(inputs.forecasts), inputs.queue["capacity"]
    tie_count = len(inputs.slots) - len({slot["rank"] for slot in inputs.slots.values()})
    ref = doc.source({"source_id": inputs.queue_member, "issuer": "Market Window / LOE-Bench",
                      "edition": inputs.meta["release_version"],
                      "sha256": inputs.ledger[f"pack/{inputs.queue_member}"]}, "/slots")
    doc.paragraph(doc.tr("Assignment: review the selected candidates. Next reviewer: portfolio team.",
                         "งานที่มอบหมาย: ทบทวนผลิตภัณฑ์ที่ได้รับคัดเลือก ผู้ทบทวนลำดับถัดไป: ทีมดูแลกลุ่มผลิตภัณฑ์"))
    doc.paragraph(doc.tr("Eligible US roster / review slots", "รายการในสหรัฐฯ ที่เข้าเกณฑ์ / จำนวนที่ทบทวน"),
                  en(f"{eligible} / {capacity} {ref}"))
    doc.paragraph(doc.tr("Endpoint: first final US generic approval. Prospective outcomes pending. Horizon ends",
                         "เกณฑ์ที่ติดตาม: การอนุมัติยาสามัญครั้งแรกแบบสมบูรณ์ในสหรัฐฯ ยังไม่ทราบผล วันสิ้นสุดช่วงติดตาม"),
                  en(inputs.end))
    doc.paragraph(doc.tr("Rank by descending M3 native score. Ties share a rank. A tie at the boundary splits the remaining slots evenly.",
                         "เรียงคะแนนดิบ M3 จากมากไปน้อย คะแนนเท่ากันใช้อันดับเดียวกัน หากคะแนนเท่ากันตรงจุดตัด จะแบ่งโควตาที่เหลือเท่ากัน"))
    doc.paragraph(doc.tr("Additional selected rows sharing a rank / roster rows outside the queue",
                         "รายการที่คัดเลือกและใช้อันดับร่วม / รายการนอกคิว"),
                  en(f"{tie_count} / {eligible - len(inputs.slots)}"))
    doc.paragraph(doc.tr("Local deferrals, unmatched imports and assigned owners: unresolved.",
                         "รายการที่เลื่อน รายการนำเข้าที่จับคู่ไม่ได้ และผู้รับผิดชอบรายรายการ: รอตรวจสอบ"))
    doc.blocks.append(("figure", (eligible, capacity, ref)))
    doc.section("Review queue", "ลำดับการทบทวน")
    rows = []
    for index, (key, slot) in enumerate(inputs.slots.items()):
        name_locators = []
        for source, locator in inputs.identity_sources(key):
            source_ref = doc.source(source, source["member"])
            name_locators.append(f"{source_ref} {locator}")
        rows.append([en(slot["rank"]), en(f"{inputs.name(key)} ({key})"), en(slot["inclusion_probability"]),
                     en(f"{ref} /slots/{index}; " + ", ".join(name_locators))])
    doc.table([("Rank", "อันดับ"), ("Candidate and roster ID", "ชื่อและรหัสรายการ"),
               ("Review weight", "น้ำหนักในการคัดเลือก"), ("Evidence locator", "ตำแหน่งข้อมูลอ้างอิง")], rows)


BUILDERS = {"dossier": dossier, "fto": fto, "letter": letter, "investment": investment, "portfolio": portfolio}


def edition(inputs, kind, lang, drug, route):
    if inputs.kind == "replay" and kind != "dossier":
        raise ValueError("Only the dossier supports the historical default pack")
    key = f"{inputs.horizon}m" if kind == "portfolio" else f"{drug}/{inputs.horizon}m"
    doc = Edition(kind, lang, inputs.issue, inputs.cutoff,
                  f'{inputs.meta["release_id"]} / {inputs.meta["release_version"]}', key, route)
    BUILDERS[kind](doc, inputs, drug)
    return doc
