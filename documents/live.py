"""Build public editions from the app's frozen JSON projections."""
from dataclasses import dataclass
from collections import OrderedDict
from decimal import Decimal, InvalidOperation
import re

from content import Edition, NOTICE

MODULES = {
    "market": ("Market", "ตลาด"),
    "competitor": ("Competitor", "คู่แข่ง"),
    "scientific": ("Scientific", "วิทยาศาสตร์"),
    "regulatory": ("Regulatory", "ทะเบียนยา"),
    "patent": ("Patent", "สิทธิบัตร"),
    "fto": ("FTO", "เสรีภาพในการดำเนินการ (FTO)"),
}
THAI_NOTICE = "ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)"
ESTIMATE = (
    "Calibrated score for first final US generic approval within {m} months. Not validated for a single drug; prospective outcomes pending.",
    "คะแนนที่ปรับเทียบแล้วสำหรับการอนุมัติยาสามัญรายแรกขั้นสุดท้ายในสหรัฐฯ ภายใน {m} เดือน ยังไม่ผ่านการตรวจสอบสำหรับยารายใดรายหนึ่ง ผลจริงเชิงคาดการณ์ยังไม่ออก",
)
BUDGET = {
    "inside": ("Inside budget", "อยู่ในงบตรวจ"),
    "boundary": ("Boundary tie, partly inside", "เสมอที่เส้นแบ่ง อยู่ในงบบางส่วน"),
    "outside": ("Outside budget", "อยู่นอกงบตรวจ"),
}
STATUS = {
    "listed expiry": ("Expiry listed by the US FDA", "วันหมดอายุตามรายการของ FDA สหรัฐฯ"),
    "unresolved": ("unresolved", "ยังไม่ได้ข้อสรุป"),
    "not searched": ("not searched", "ยังไม่ได้ค้น"),
}
GAP = ("No prepared record. This does not show that no record exists.",
       "ยังไม่มีข้อมูลที่จัดเตรียมไว้ การไม่มีข้อมูลในรายงานนี้ไม่ได้ยืนยันว่าไม่มีข้อมูลดังกล่าว")
SOURCE = ("Source", "แหล่งที่มา")

# Ordered by importance in the printed detail cell. Values come from one reader row.
FIELDS = {
    "market": ("originalName", "measure", "period", "form", "strength", "pack", "value", "currency", "unit"),
    "competitor": ("originalName", "role", "country", "application", "form", "route", "strength", "marketingStatus", "registrationDate", "launchDate"),
    "scientific": ("trialId", "identity", "mechanism", "mechanismOfAction", "actionType", "targetName", "targetId", "evidenceEdition"),
    "regulatory": ("country", "authority", "form", "route", "strength", "registrationDate", "registrationStatus", "status", "beWaiverStatus", "nationalAdoptionStatus"),
    "patent": ("tradeName", "application", "listedPatentNumber", "patentNumber", "patent", "publicationNumber", "exclusivityCode", "productNumbers", "dateRole", "listedDate", "useCode"),
    "fto": ("feature", "territory", "intendedAct", "route", "form", "datedStatus", "statusDate", "originalClaimNumber"),
}
MEASURES = {
    "national-prescriptions": ("Medicaid prescriptions, all states", "จำนวนใบสั่งยา Medicaid ทุกรัฐ"),
    "national-reimbursement": ("Medicaid reimbursement, all states", "ยอดเบิกจ่าย Medicaid ทุกรัฐ"),
    "england-items": ("Prescription items, England", "จำนวนรายการยาตามใบสั่ง อังกฤษ"),
    "england-cost": ("Net ingredient cost, England", "ต้นทุนตัวยาสุทธิ อังกฤษ"),
}
# Quarterly series print as one table each: heading, short name, then a column per measure.
SERIES = {
    "national": (("Medicaid by quarter", "ข้อมูล Medicaid รายไตรมาส"), [
        ("national-prescriptions", ("Prescriptions", "ใบสั่งยา")),
        ("national-reimbursement", ("Reimbursement (USD)", "ยอดเบิก (USD)"))]),
    "england": (("England by quarter", "ข้อมูลอังกฤษรายไตรมาส"), [
        ("england-items", ("Prescription items", "รายการยาตามใบสั่ง")),
        ("england-cost", ("Net ingredient cost (GBP)", "ต้นทุนตัวยาสุทธิ (GBP)"))]),
}


def reject_synthetic(value):
    if isinstance(value, dict):
        if value.get("synthetic") is True or value.get("label") == "synthetic":
            raise ValueError("Synthetic evidence in a public edition")
        for item in value.values():
            reject_synthetic(item)
    elif isinstance(value, list):
        for item in value:
            reject_synthetic(item)


def typography(value):
    return str(value).replace("μ", "µ").replace("—", ", ").replace("·", ", ").replace("–", "-").replace("•", ", ").replace("&&", "; ")


@dataclass
class LiveEdition(Edition):
    subject: str = ""
    live = True

    @property
    def title(self):
        return f"{super().title}: {self.subject}"

    def add_source(self, source, publisher, rights=None):
        row = (typography(publisher), typography(source["edition"]), typography(source["locator"]),
               source.get("url") or source.get("canonical_url"),
               typography(rights or source.get("license") or self.tr("Licence not recorded", "ไม่ได้ระบุสิทธิการใช้ข้อมูล")),
               source["sha256"])
        if row not in self.sources:
            self.sources.append(row)
        return f"[{self.sources.index(row) + 1}]"


def display_rows(rows, limit):
    if limit is None:
        return rows
    # Take the first row of each evidence kind or measure, then fill in reader order.
    first = {}
    for position, row in enumerate(rows):
        first.setdefault((row.get("kind"), row.get("measure")), position)
    chosen = list(first.values())[:limit]
    chosen.extend(i for i in range(len(rows)) if i not in first.values())
    return [rows[i] for i in sorted(chosen[:limit])]


def refs_for(doc, row, view, publishers):
    refs = row.get("sourceRefs") or [source for source in view["sources"]
                                    if source["sourceId"] in row.get("sourceIds", [])]
    return " ".join(dict.fromkeys(doc.add_source(source, source.get("issuer") or
                                                 publishers.get(source["sourceId"], "Market Window"))
                                  for source in refs))


def detail(doc, module, row):
    values = []
    for field in FIELDS[module]:
        value = row.get(field)
        if value is None or value == "" or value == []:
            continue
        if field == "measure":
            value = doc.tr(*MEASURES.get(value, (value, value)))
        elif field == "datedStatus":
            value = doc.tr(*STATUS.get(value, (value, value)))
        elif isinstance(value, list):
            value = ", ".join(map(str, value))
        values.append(typography(value))
    if row.get("registry"):
        registry = row["registry"]
        values.extend(typography(v) for v in (registry.get("status"), ", ".join(registry.get("phase", [])),
                      ", ".join(registry.get("conditions", [])), registry.get("start"), registry.get("updated")) if v)
    if module == "patent":
        if row.get("kind") == "orangeBookPatentListing":
            values.insert(0, doc.tr("US patent listing", "รายการสิทธิบัตรสหรัฐฯ"))
        elif row.get("kind") == "orangeBookExclusivity":
            values.insert(0, doc.tr("US exclusivity", "สิทธิผูกขาดตลาด"))
        if row.get("delistRequested"):
            values.append(doc.tr("Delisting requested", "มีคำขอให้นำออกจากรายการ"))
    return ", ".join(dict.fromkeys(values))


def cell(row, *keys):
    values = []
    for key in keys:
        value = row
        for part in key.split('.'):
            value = value.get(part) if isinstance(value, dict) else None
        if value is not None and value != '' and value != []:
            if isinstance(value, list):
                value = ', '.join(map(str, value))
            if key == 'value':
                try:
                    value = format(Decimal(str(value)), ',f')
                except InvalidOperation:
                    pass
            # Registry codes such as NOT_YET_RECRUITING need spaces so that a narrow column can wrap them.
            values.append(typography(value).replace('_', ' ') if key.startswith('registry.') else typography(value))
        elif key in ('value', 'assayValue'):
            return ''  # A unit without its number is not a value.
    return (' ' if 'value' in keys or 'assayValue' in keys else ' / ').join(dict.fromkeys(values))


# Each column is populated only from exported fields. Empty columns are omitted.
COLUMNS = {
 ('market', 'reference-price'): [(('Product','ผลิตภัณฑ์'),('originalName',)), (('Form','รูปแบบยา'),('form',)), (('Strength','ความแรง'),('strength',)), (('Pack','ขนาดบรรจุ'),('pack',)), (('Price','ราคา'),('value','currency')), (('Published','วันที่เผยแพร่'),('period',))],
 ('market', 'market-point'): [(('Measure','ตัวชี้วัด'),('originalName','measure')), (('Country','ประเทศ'),('country',)), (('Period','ช่วงเวลา'),('period',)), (('Value and unit','ค่าและหน่วย'),('value','unit'))],
 ('competitor', 'presentation'): [(('Product','ผลิตภัณฑ์'),('originalName',)), (('Country','ประเทศ'),('country',)), (('Form and route','รูปแบบและวิธีใช้'),('form','route')), (('Strength','ความแรง'),('strength',)), (('Application or registration','เลขคำขอหรือทะเบียน'),('application','_licence')), (('Status','สถานะ'),('marketingStatus',)), (('Approval date','วันที่อนุมัติ'),('registrationDate',))],
 ('competitor', 'company-role'): [(('Company','บริษัท'),('originalName',)), (('Role','บทบาท'),('role',)), (('Country','ประเทศ'),('country',))],
 ('scientific', 'molecule'): [(('Name','ชื่อ'),('identity',)), (('ChEMBL ID','รหัส ChEMBL'),('moleculeId',))],
 ('scientific', 'mechanism'): [(('Mechanism','กลไก'),('mechanism','mechanismOfAction')), (('Action','การออกฤทธิ์'),('actionType',)), (('Target','เป้าหมาย'),('targetName','targetId'))],
 ('scientific', 'assay'): [(('Target','เป้าหมาย'),('target','targetId')), (('Type','ประเภท'),('standardType','assayType')), (('Value','ค่า'),('relation','assayValue','assayUnit'))],
 ('scientific', 'presentation'): [(('Product','ผลิตภัณฑ์'),('tradeName','identity')), (('Form and route','รูปแบบและวิธีใช้'),('form','route')), (('Strength','ความแรง'),('strength',)), (('Approval date','วันที่อนุมัติ'),('approvalDate',))],
 ('scientific', 'trial'): [(('Trial ID','รหัสการศึกษา'),('trialId',)), (('Phase','ระยะ'),('registry.phase',)), (('Status','สถานะ'),('registry.status',)), (('Conditions','โรคที่ศึกษา'),('registry.conditions',)), (('Start','วันเริ่ม'),('registry.start',)), (('Last update','วันที่ปรับปรุง'),('registry.updated','lastUpdate'))],
 ('regulatory', 'registration'): [(('Authority','หน่วยงาน'),('authority',)), (('Registration number','เลขทะเบียน'),('_licence',)), (('Form and route','รูปแบบและวิธีใช้'),('form','route')), (('Strength','ความแรง'),('strength',)), (('Status','สถานะ'),('registrationStatus','status')), (('Date','วันที่'),('registrationDate',))],
 ('regulatory', 'approval'): [(('Application','เลขคำขอ'),('applicationNumber',)), (('Applicant','ผู้ยื่นคำขอ'),('applicant',)), (('First approved','อนุมัติครั้งแรก'),('approvalDate',)), (('FDA class','ประเภทตาม FDA'),('submissionClass','reviewPriority')), (('Form and route','รูปแบบและวิธีใช้'),('form','route')), (('Status','สถานะ'),('status',)), (('Supplements, latest','คำขอเพิ่มเติม, ล่าสุด'),('supplements','lastSupplement'))],
 ('regulatory', 'product-specific-guidance'): [(('Ingredient','ตัวยา'),('ingredient',)), (('Form and route','รูปแบบและวิธีใช้'),('form','route')), (('Status','สถานะ'),('status',)), (('Recommended','วันที่แนะนำ'),('recommendationDate',)), (('Application','เลขคำขอ'),('applicationNumber',))],
 ('regulatory', 'essential-medicine'): [(('Medicine','ยา'),('originalName',)), (('Form','รูปแบบยา'),('form',)), (('Status','สถานะ'),('status',)), (('Edition','ฉบับ'),('edition',))],
 ('patent', 'orangeBookPatentListing'): [(('Patent','สิทธิบัตร'),('listedPatentNumber',)), (('Product','ผลิตภัณฑ์'),('tradeName',)), (('Application / product numbers','เลขคำขอ / ผลิตภัณฑ์'),('application','productNumbers')), (('Listed date','วันที่ในรายการ'),('listedDate',)), (('Notes','หมายเหตุ'),('_notes',))],
 ('patent', 'orangeBookExclusivity'): [(('Code','รหัส'),('exclusivityCode',)), (('Product','ผลิตภัณฑ์'),('tradeName',)), (('Application / product numbers','เลขคำขอ / ผลิตภัณฑ์'),('application','productNumbers')), (('Listed date','วันที่ในรายการ'),('listedDate',))],
 ('patent', 'usGrant'): [(('Patent','สิทธิบัตร'),('publicationNumber','patentNumber')), (('Kind','ชนิด'),('kindCode',)), (('Grant date','วันที่อนุมัติ'),('grantDate',)), (('Territory','ประเทศ'),('territory',))],
 ('patent', 'thaiLookup'): [(('Territory','ประเทศ'),('territory',)), (('Patent status','สถานะสิทธิบัตร'),('_status',))],
}


def module_section(doc, module, view, publishers, limit=8):
    doc.section(*MODULES[module])
    rows = view["rows"]
    if not rows:
        doc.paragraph(doc.tr(*GAP))
    else:
        shown = rows
        if module == "market":
            if any(row.get("kind") == "reference-price" for row in shown):
                doc.paragraph(doc.tr(
                    "Each price is the reference price that Thai state agencies use when they buy the medicine, in baht including VAT. It does not show sales, demand or the price actually paid.",
                    "ราคาแต่ละรายการคือราคากลางที่หน่วยงานของรัฐใช้ในการจัดซื้อยา หน่วยเป็นบาทและรวมภาษีมูลค่าเพิ่มแล้ว ตัวเลขนี้ไม่ได้บอกยอดขาย ความต้องการ หรือราคาที่ซื้อจริง"))
            national = [row for row in shown if str(row.get("measure")).startswith("national-")]
            if national:
                n = national[0].get("packages", 0)
                doc.paragraph(doc.tr(
                    f"US Medicaid only, added up over {n} package codes that carry this ingredient, including generics. Small counts that CMS withheld are left out, so the true total can be higher. This is not the whole US market, not Thai demand and not a forecast.",
                    f"เฉพาะโครงการ Medicaid ของสหรัฐฯ รวมจากรหัสบรรจุภัณฑ์ {n} รหัสที่มีตัวยานี้ รวมยาชื่อสามัญด้วย จำนวนน้อยที่ CMS ปิดบังไว้ไม่ได้นับรวม ยอดจริงจึงอาจสูงกว่านี้ ตัวเลขนี้ไม่ใช่ตลาดสหรัฐฯ ทั้งหมด ไม่ใช่ความต้องการในไทย และไม่ใช่การพยากรณ์"))
            england = [row for row in shown if str(row.get("measure")).startswith("england-")]
            if england:
                n = england[0].get("substances", 0)
                doc.paragraph(doc.tr(
                    f"Items dispensed in the community in England. Substance codes added up for this drug: {n}. Medicines given in hospitals are left out. Net ingredient cost is the list price before discounts. NHSBSA publishes these tables as management information, not as an official statistic. This is not Thai demand and not a forecast.",
                    f"รายการยาที่จ่ายนอกโรงพยาบาลในอังกฤษ รวมจากรหัสตัวยา {n} รหัสของยานี้ ไม่รวมยาที่ให้ในโรงพยาบาล ต้นทุนตัวยาสุทธิคือราคาตามบัญชีก่อนหักส่วนลด NHSBSA เผยแพร่ตารางนี้เป็นข้อมูลเพื่อการบริหาร ไม่ใช่สถิติทางการ ตัวเลขนี้ไม่ใช่ความต้องการในไทย และไม่ใช่การพยากรณ์"))
        tasks = {task.get("rowId"): task for task in view["openTasks"] if task.get("rowId")}
        groups = OrderedDict()
        for row in rows:
            key = str(row.get('measure')).split('-')[0] if module == 'market' and row.get('measure') in MEASURES else row.get('kind', 'other')
            groups.setdefault(key, []).append(row)
        for kind, group in groups.items():
            if kind in SERIES:
                heading, columns = SERIES[kind]
                quarters = {}
                for row in group:
                    quarters.setdefault(row.get('period', ''), []).append(row)
                periods = sorted(quarters, reverse=True)
                selected = periods if limit is None else periods[:8]
                doc.blocks.append(('h3', doc.tr(*heading)))
                if len(selected) < len(periods):
                    doc.paragraph(doc.tr(f'{len(selected)} of {len(periods)} quarters. The remaining rows are in the app.', f'แสดง {len(selected)} จาก {len(periods)} ไตรมาส ดูรายการที่เหลือได้ในแอป'))
                table = []
                for period in selected:
                    entries = quarters[period]
                    measures = {r.get('measure'): r for r in entries}
                    def amount(key):
                        r = measures.get(key)
                        return (cell(r, 'value') or doc.tr('not reported','ไม่มีรายงาน')) if r else doc.tr('not reported','ไม่มีรายงาน')
                    table.append([period, *(amount(measure) for measure, _ in columns), ' '.join(dict.fromkeys(refs_for(doc, r, view, publishers) for r in entries))])
                doc.table([('Quarter','ไตรมาส'), *(label for _, label in columns), SOURCE], table)
                continue
            selected = group if limit is None else group[:12 if kind == 'reference-price' else limit]
            labels = {'reference-price': ('Reference prices','ราคากลาง'), 'market-point': ('Market measures','ข้อมูลตลาด'), 'presentation': ('Presentations','รายการผลิตภัณฑ์'), 'company-role': ('Company roles','บทบาทบริษัท'), 'molecule': ('Molecules','ข้อมูลตัวยา'), 'mechanism': ('Mechanisms','กลไกการออกฤทธิ์'), 'assay': ('Assays','ผลการทดสอบ'), 'trial': ('Trials','การศึกษาทางคลินิก'), 'registration': ('Registrations','ทะเบียนยา'), 'approval': ('FDA approvals','การอนุมัติของ FDA'), 'product-specific-guidance': ('Product guidance','แนวทางสำหรับผลิตภัณฑ์'), 'essential-medicine': ('Essential medicines','บัญชียาหลัก'), 'orangeBookPatentListing': ('Orange Book patent listings','สิทธิบัตรใน Orange Book'), 'orangeBookExclusivity': ('Orange Book exclusivity','สิทธิผูกขาดใน Orange Book'), 'usGrant': ('US grants','สิทธิบัตรสหรัฐฯ'), 'thaiLookup': ('Thai patent lookup','การค้นสิทธิบัตรไทย'), 'claimReview': ('Claims to review','ข้อถือสิทธิที่ต้องตรวจ'), 'thaiReview': ('Thai patent review','การตรวจสิทธิบัตรไทย')}
            caption = doc.tr(*labels.get(kind, (kind, kind)))
            if kind == 'reference-price' and any(r.get('includesVat') is True for r in selected):
                caption += doc.tr(' (incl. VAT)', ' (รวม VAT)')
            doc.blocks.append(('h3', typography(caption)))
            if len(selected) < len(group):
                doc.paragraph(doc.tr(f'{len(selected)} of {len(group)} rows. The remaining rows are in the app.', f'แสดง {len(selected)} จาก {len(group)} รายการ ดูรายการที่เหลือได้ในแอป'))
            if module == 'fto':
                def task_text(row):
                    label = tasks.get(row.get('id'), {}).get('label')
                    return label and doc.tr(typography(label),
                        'ตรวจสถานะสิทธิบัตรจากฐานข้อมูลทางการของไทย' if kind == 'thaiReview'
                        else 'ตรวจหลักฐานข้อถือสิทธิสำหรับขอบเขตนี้')
                # One shared check is stated once above the rows.
                labels = {task_text(row) for row in selected}
                shared = labels.pop() if len(selected) > 1 and len(labels) == 1 else None
                if shared:
                    doc.paragraph(doc.tr('Check for every row:', 'สิ่งที่ต้องตรวจทุกรายการ:'), shared)
                for row in selected:
                    ref = refs_for(doc, row, view, publishers)
                    if kind == 'claimReview':
                        doc.blocks.append(('patent', (cell(row, 'feature'),
                            [doc.tr('Listed date', 'วันที่ในรายการ'), cell(row, 'statusDate') + ',', cell(row, 'route', 'form', 'territory'), ref])))
                        if row.get('originalClaimNumber') or row.get('originalClaimSpan'):
                            doc.paragraph(doc.tr('Claim', 'ข้อถือสิทธิ'), cell(row, 'originalClaimNumber'), cell(row, 'originalClaimSpan'))
                        if row.get('claimShortened'):
                            doc.paragraph(doc.tr('Claim text shortened.', 'ข้อความข้อถือสิทธิถูกย่อ'))
                    else:
                        status = row.get('datedStatus', '')
                        doc.paragraph(doc.tr('Thai patent status:', 'สถานะสิทธิบัตรไทย:'), doc.tr(*STATUS.get(status, (status, status))), cell(row, 'statusDate'), ref)
                    if task_text(row) and not shared:
                        doc.paragraph(task_text(row))
                continue
            spec = COLUMNS.get((module, kind), [((field, field), (field,)) for field in FIELDS[module]])
            prepared = []
            for row in selected:
                notes = [doc.tr(*label) for key, label in [('delistRequested', ('Delisting requested','มีคำขอให้นำออกจากรายการ')), ('paediatricExtension', ('Paediatric extension','ขยายเวลาสำหรับเด็ก')), ('drugSubstance', ('Substance','ตัวยา')), ('drugProduct', ('Product','ผลิตภัณฑ์'))] if row.get(key)]
                notes += [cell(row, 'useCodes')] if row.get('useCodes') else []
                licence = row['id'].removeprefix('hsa:') if str(row.get('id', '')).startswith('hsa:SIN') else None
                status = row.get('patentStatus')
                prepared.append(dict(row, _notes=', '.join(notes), _licence=licence,
                                     _status=status and doc.tr(*STATUS.get(status, (status, status)))))
            active = [(label, keys) for label, keys in spec if any(cell(r, *keys) for r in prepared)]
            missing = doc.tr('not reported', 'ไม่มีรายงาน')
            mapped = [[cell(row, *keys) or ('' if keys == ('_notes',) else missing) for _, keys in active] + [refs_for(doc, row, view, publishers)] for row in prepared]
            doc.table([label for label, _ in active] + [SOURCE], mapped)
    general = [task for task in view["openTasks"] if not task.get("rowId")]
    for task in general:
        label = typography(task["label"])
        if label == "Assess technical feasibility using local plant inputs":
            label = doc.tr(label, "ประเมินความเป็นไปได้ทางเทคนิคจากข้อมูลของโรงงานในประเทศ")
        doc.paragraph(label)


def build(data, kind, lang):
    reject_synthetic(data)
    if kind == "portfolio":
        summary = data["summary"]
        horizon = data["horizon"]
        doc = LiveEdition(kind, lang, summary["cutoff"], summary["cutoff"], summary["release_id"],
                          str(horizon), "", subject=("%s เดือน" if lang == "th" else "%s months") % horizon)
        doc.paragraph(doc.tr(NOTICE, THAI_NOTICE))
        picked = sorted((r for r in data["ranks"] if r["inReleasedQueue"]), key=lambda r: r["nativeOrder"])
        doc.paragraph(doc.tr(f'{data["capacity"]} of {summary["roster_size"]} entries fit the budget',
                             f'งบตรวจครอบคลุม {data["capacity"]} จาก {summary["roster_size"]} รายการ'))
        doc.paragraph(doc.tr(*ESTIMATE).format(m=horizon))
        source = dict(picked[0]["source"], locator="M3_predictions.jsonl")
        ref = doc.add_source(source, "Patent-to-Pilot / LOE-Bench", "Apache-2.0")
        doc.table([("Rank", "อันดับ"), ("Medicine", "ยา"), ("Model estimate (M3)", "ค่าประมาณจากแบบจำลอง (M3)"), SOURCE],
                  [[str(r["nativeRank"]), typography(r["displayName"]), f'{r["calibrated"]:.1%}',
                    f'{ref} {r["source"]["locator"]}'] for r in picked])
        return doc

    dossier = data.get("dossier")
    release = dossier["release"] if dossier else data["summary"]
    modules = data["modules"]
    drug = dossier["drug"] if dossier else data["drug"]
    issue = max([release["cutoff"], *(view["edition"]["asOf"] for view in modules.values()),
                 *(cite["source"]["published_on"] for cite in (dossier or {}).get("citations", []))])
    doc = LiveEdition(kind, lang, issue, release["cutoff"], release["release_id"], drug["drug_id"], "",
                      subject=typography(drug["display_name"]))
    doc.paragraph(doc.tr(NOTICE, THAI_NOTICE))
    if kind == "fto":
        doc.paragraph(doc.tr(
            "The United States rows come from the FDA Orange Book. They are not Thai patents. The Orange Book leaves out manufacturing process patents and most biological products, so a short list does not mean there are no other patents.",
            "แถวของสหรัฐอเมริกามาจาก Orange Book ของ FDA ไม่ใช่สิทธิบัตรไทย และ Orange Book ไม่รวมสิทธิบัตรกรรมวิธีการผลิตกับยาชีววัตถุส่วนใหญ่ รายการที่สั้นจึงไม่ได้แปลว่าไม่มีสิทธิบัตรอื่น"))
        doc.paragraph(doc.tr("Listed dates are as published and are not a statement of when any right ends.",
                             "วันที่ที่แสดงเป็นไปตามที่เผยแพร่ ไม่ใช่การระบุว่าสิทธิใดสิ้นสุดเมื่อใด"))
        for module in ("fto", "patent"):
            doc.paragraph(doc.tr("Evidence date", "วันที่ของหลักฐาน"), modules[module]["edition"]["asOf"])
            module_section(doc, module, modules[module], data["publishers"], limit=None)
        doc.section("Reviewer notes", "บันทึกของผู้ตรวจ")
        doc.blocks.append(("notes", ""))
        return doc

    if dossier is None:
        doc.paragraph(drug["drug_id"])
        doc.paragraph(doc.tr("The current Track A roster has no forecast or queue position for this drug. "
                             "The app provides a separate historical replay.",
                             "บัญชีรายการ Track A ฉบับปัจจุบันไม่มีค่าพยากรณ์หรืออันดับในคิวของยานี้ "
                             "แอปมีกรณีย้อนหลังให้ดูแยกต่างหาก"))
        for module in MODULES:
            module_section(doc, module, modules[module], data["publishers"])
        return doc

    citations = {}
    for cite in dossier["citations"]:
        source = cite["source"]
        citations[cite["n"]] = doc.add_source({**source, "locator": f'{source["member"]}, {cite["locator"]}'},
                                               source["issuer"], cite["rights"]["license"])
    doc.paragraph(drug["drug_id"], citations[1], citations[2])
    doc.section("Launch window", "ช่วงเวลาเปิดตลาด")
    doc.paragraph(doc.tr("Last supported US forecast date", "วันสุดท้ายที่พยากรณ์สหรัฐฯ รองรับ"),
                  dossier["window"]["last_supported"])
    doc.paragraph(doc.tr(*ESTIMATE).format(m="12 or 24" if lang == "en" else "12 หรือ 24"))
    doc.table([("Horizon", "ขอบเขต"), ("Model estimate (M3)", "ค่าประมาณจากแบบจำลอง (M3)"),
               ("Queue position", "อันดับในคิว"), SOURCE],
              [[doc.tr(f'{h["months"]} months', f'{h["months"]} เดือน'),
                f'{h["m3"]["calibrated"]:.1%}',
                doc.tr(f'Rank {h["rank"]} of {h["roster_size"]}', f'อันดับ {h["rank"]} จาก {h["roster_size"]}')
                + "\n" + doc.tr(*BUDGET[h["budget"]]), citations[h["cite"]]]
               for h in dossier["horizons"]])
    capacity = dossier["horizons"][0]
    doc.paragraph(doc.tr(f'{capacity["capacity"]} of {capacity["roster_size"]} entries fit the budget',
                         f'งบตรวจครอบคลุม {capacity["capacity"]} จาก {capacity["roster_size"]} รายการ'))
    doc.section("Evidence and next checks", "หลักฐานและสิ่งที่ควรตรวจต่อ")
    doc.table([("Module", "หมวดข้อมูล"), ("Prepared evidence", "ข้อมูลที่จัดเตรียมไว้")],
              [[doc.tr(*label), doc.tr(f'{len(modules[key]["rows"])} rows', f'{len(modules[key]["rows"])} รายการ')
                if modules[key]["rows"] else doc.tr("No prepared record", "ยังไม่มีข้อมูลที่จัดเตรียมไว้")]
               for key, label in MODULES.items()])
    doc.paragraph(doc.tr("Check record scope and the open tasks before using the evidence.",
                         "ตรวจขอบเขตข้อมูลและรายการที่ต้องทบทวนก่อนใช้หลักฐาน"))
    for module in MODULES:
        module_section(doc, module, modules[module], data["publishers"])
    return doc

