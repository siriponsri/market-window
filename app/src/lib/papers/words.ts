/** Words shared by the printed tables, following Studio and Portfolio. */
export const words: Record<string, [string, string]> = {
  claim: ['Claim', 'ข้อถือสิทธิ'], matched: ['Matched', 'จับคู่แล้ว'], duplicate: ['Duplicate', 'รายการซ้ำ'], ambiguous: ['Ambiguous', 'กำกวม'],
  unmatched: ['Unmatched', 'จับคู่ไม่ได้'], rejected: ['Rejected', 'ปฏิเสธ'], invalid: ['Invalid', 'ข้อมูลไม่ถูกต้อง'],
  unitsPerMonth: ['Units per month', 'จำนวนหน่วยต่อเดือน'], sellingMonths: ['Selling months', 'จำนวนเดือนที่ขาย'],
  unitPrice: ['Price per unit', 'ราคาต่อหน่วย'], unitVariableCost: ['Variable cost per unit', 'ต้นทุนผันแปรต่อหน่วย'],
  fixedCost: ['Fixed cost', 'ต้นทุนคงที่'], investment: ['Investment', 'เงินลงทุน'], units: ['Units sold', 'จำนวนหน่วยที่ขาย'],
  revenue: ['Revenue', 'รายได้'], contribution: ['Contribution', 'ส่วนเกินหลังต้นทุนผันแปร'],
  netAfterInvestment: ['Net after investment', 'ผลสุทธิหลังหักเงินลงทุน'], simpleRoi: ['Simple ROI', 'ผลตอบแทนการลงทุนอย่างง่าย'],
  breakEvenUnits: ['Break-even units', 'จำนวนหน่วยที่คุ้มทุน'], base: ['Base', 'พื้นฐาน'],
  downside: ['Downside', 'กรณีแย่'], delayed: ['Delayed launch', 'เปิดตัวล่าช้า'],
};
export function word(key: string, lang: 'en' | 'th', missing: string): string {
  const value = words[key];
  return value ? value[lang === 'th' ? 1 : 0] : missing;
}
export function numberValue(value: unknown, lang: 'en' | 'th', missing: string, unit = ''): string {
  if (value === null || value === undefined || value === '') return missing;
  const number = Number(value);
  if (!Number.isFinite(number)) return missing;
  return `${number.toLocaleString(lang, { maximumFractionDigits: 8 })}${unit ? ` ${unit}` : ''}`;
}

const ftoWords: Record<string, [string, string]> = {
  "unreviewed": ["Unreviewed", "ยังไม่ได้ตรวจ"],
  "verified": ["Verified for this scope", "ยืนยันแล้วตามขอบเขตนี้"],
  "locked": ["Locked", "ล็อกแล้ว"],
  "reopened": ["Reopened for review", "เปิดให้ตรวจใหม่"],
  "rejected": ["Rejected as support", "ไม่รับเป็นหลักฐานสนับสนุน"],
  "flagged": ["Issue flagged", "มีประเด็นค้าง"],
  "parent-missing": ["Parent lookup needed", "ต้องค้นข้อถือสิทธิแม่"],
  "claim-missing": ["Claim text needed", "ต้องหาข้อความข้อถือสิทธิ"],
  "unresolved": ["Unresolved, for counsel", "ยังไม่ได้ข้อสรุป ส่งที่ปรึกษากฎหมาย"],
  "fto.flagged": ["Resolve the flagged issue", "ตรวจสอบและปิดประเด็นที่แจ้ง"],
  "fto.unreviewed": ["Review the claim evidence for this scope", "ตรวจหลักฐานข้อถือสิทธิสำหรับขอบเขตนี้"],
  "fto.verified": ["Lock the verified row for this scope", "ล็อกแถวที่ยืนยันแล้วสำหรับขอบเขตนี้"],
  "fto.reopened": ["Reverify the revised evidence", "ยืนยันหลักฐานที่แก้ไขใหม่อีกครั้ง"],
  "fto.parent-missing": ["Locate the original parent claim", "ค้นหาข้อถือสิทธิแม่ฉบับเดิม"],
  "fto.claim-missing": ["Locate the original claim text", "ค้นหาข้อความข้อถือสิทธิฉบับเดิม"],
  "fto.rejected": ["Find evidence for the tablet presentation", "หาหลักฐานสำหรับผลิตภัณฑ์รูปแบบยาเม็ด"],
  "fto.unresolved": ["Verify Thai patent status with the national authority", "ตรวจสถานะสิทธิบัตรในไทยกับหน่วยงานของชาติ"],
  "TH": ["Thailand", "ไทย"],
  "US": ["United States", "สหรัฐอเมริกา"],
  "original comparison entry": ["original comparison entry", "รายการเปรียบเทียบเดิม"],
  "superseding comparison entry": ["superseding comparison entry", "รายการเปรียบเทียบที่แทนที่"],
  "application scope comparison": ["application scope comparison", "การเปรียบเทียบขอบเขตใบสมัคร"],
  "GLOBAL": ["Global", "ทั่วโลก"],
  "Thai patent status": ["Thai patent status", "สถานะสิทธิบัตรในไทย"],
  "manufacture": ["Manufacture", "ผลิต"],
  "import": ["Import", "นำเข้า"],
  "sell": ["Sell", "ขาย"],
  "export": ["Export", "ส่งออก"],
  "Patent analyst": ["Patent analyst", "นักวิเคราะห์สิทธิบัตร"],
  "Regulatory affairs": ["Regulatory affairs", "งานกำกับดูแลด้านทะเบียน"],
  "Counsel": ["Counsel", "ที่ปรึกษากฎหมาย"],
  "listed expiry": ["Expiry listed by the US FDA", "วันหมดอายุตามรายการของ FDA สหรัฐฯ"],
  "not searched": ["Thai record not searched yet", "ยังไม่ได้ค้นระเบียนไทย"],
  "Verify the Thai patent record": ["Verify the Thai patent record", "ตรวจสอบทะเบียนสิทธิบัตรไทย"],
};

const regulatoryKinds: Record<string, [string, string]> = {
  "product-specific-guidance": ["Product-specific guidance", "แนวทางเฉพาะผลิตภัณฑ์"],
  "registration": ["Registration", "การขึ้นทะเบียน"],
  "approval": ["New drug application", "คำขอขึ้นทะเบียนยาใหม่ (NDA)"],
  "candidate": ["Candidate record", "รายการผู้สมัคร"],
  "regional-guidance": ["Regional guidance", "แนวทางระดับภูมิภาค"],
  "essential-medicine": ["National List of Essential Medicines, hospital list", "บัญชียาหลักแห่งชาติ บัญชียาสำหรับโรงพยาบาล"],
};

export function regulatoryKind(value: unknown, lang: 'en' | 'th', missing: string): string {
  return typeof value === 'string' ? regulatoryKinds[value]?.[lang === 'th' ? 1 : 0] ?? missing : missing;
}

export function ftoWord(value: unknown, lang: 'en' | 'th', missing: string): string {
  return typeof value === 'string' ? ftoWords[value]?.[lang === 'th' ? 1 : 0] ?? missing : missing;
}

export function featureName(value: unknown, lang: 'en' | 'th', missing: string): string {
  if (typeof value !== 'string' || !value) return missing;
  return ftoWords[value]?.[lang === 'th' ? 1 : 0] ?? value;
}

export function taskName(label: string, key: unknown, lang: 'en' | 'th', missing: string): string {
  if (typeof key === 'string') return ftoWord(key, lang, missing);
  if (lang === 'en') return label;
  const translated = Object.values(ftoWords).find(([en]) => en === label);
  return translated?.[1] ?? missing;
}

export function scenarioName(row: Record<string, unknown>, lang: 'en' | 'th', missing: string): string {
  return typeof row.name === 'string' && row.name ? row.name : word(String(row.kind), lang, missing);
}
