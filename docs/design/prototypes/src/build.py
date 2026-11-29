"""Generate the three Market Window design-study prototypes (MW-VISUAL2).

Standard library only. Run from anywhere:  python docs/design/prototypes/src/build.py
Every visible string is written once in English and once in Thai (T helper). Sample data only:
the drug, company, patent and court-order names are fictional. Registered values (recall 66.85%,
precision 26.62% at one review in five, age baseline 46.48% and 18.51%, H1 +20.37 pp with 95% CI
+14.37 to +26.16) are quoted from the LOE-Bench registration.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parents[1]


def T(en, th):
    return f'<span lang="en">{en}</span><span lang="th">{th}</span>'


SPRITE = """<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="i-logo" viewBox="0 0 96 96"><rect width="96" height="96" rx="10" fill="#0b2545"/><path d="M24 14H58L72 28V82H24Z" fill="#fff"/><path d="M58 14V28H72Z" fill="#c9d6ea"/><rect x="45" y="25" width="14" height="47" fill="#0b5cad" opacity=".16"/><path d="M32 72H64" stroke="#0b2545" stroke-width="2" stroke-linecap="round" opacity=".35"/><polyline points="32,64 40,58 50,46 58,51 64,40" fill="none" stroke="#0b2545" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="i-check" viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></symbol>
<symbol id="i-flag" viewBox="0 0 24 24"><path d="M4 22V4"/><path d="M4 4h13l-2 4 2 4H4"/></symbol>
<symbol id="i-lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></symbol>
<symbol id="i-draft" viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></symbol>
<symbol id="i-counsel" viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></symbol>
<symbol id="i-warn" viewBox="0 0 24 24"><path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5"/><path d="M12 18h.01"/></symbol>
<symbol id="i-sun" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></symbol>
<symbol id="i-moon" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></symbol>
<symbol id="i-down" viewBox="0 0 24 24"><path d="M12 3v12"/><path d="m8 11 4 4 4-4"/><path d="M4 21h16"/></symbol>
<symbol id="i-up" viewBox="0 0 24 24"><path d="M12 15V3"/><path d="m8 7 4-4 4 4"/><path d="M4 21h16"/></symbol>
<symbol id="i-bell" viewBox="0 0 24 24"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></symbol>
<symbol id="i-pause" viewBox="0 0 24 24"><path d="M8 5v14"/><path d="M16 5v14"/></symbol>
<symbol id="i-close" viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="M6 6l12 12"/></symbol>
</defs></svg>"""


def ic(name):
    return f'<svg class="icon" aria-hidden="true"><use href="#i-{name}"/></svg>'


NAV = [
    ("portfolio-scout.html", T("Scout", "คัดเลือกยา")),
    ("dossier-overview.html", T("Dossier", "แฟ้มข้อมูลยา")),
    ("fto-review.html", T("FTO review", "ตรวจ FTO")),
    ("#", T("Sources", "แหล่งข้อมูล")),
]


def topbar(active):
    links = "".join(
        f'<a href="{h}"{" aria-current=\"page\"" if h == active else ""}>{t}</a>' for h, t in NAV
    )
    return f"""<header class="topbar">
  <a class="wordmark" href="dossier-overview.html"><svg aria-hidden="true"><use href="#i-logo"/></svg><span>Market Window</span></a>
  <nav class="topnav" aria-label="{'Main'}">{links}</nav>
  <div class="tools">
    <div class="seg" role="group" aria-label="Theme">
      <button type="button" class="themebtn" data-theme-set="light" aria-pressed="true" aria-label="Light theme">{ic('sun')}</button>
      <button type="button" class="themebtn" data-theme-set="dark" aria-pressed="false" aria-label="Dark theme">{ic('moon')}</button>
    </div>
    <div class="seg" role="group" aria-label="Language">
      <button type="button" data-lang="en" aria-pressed="true">EN</button>
      <button type="button" data-lang="th" aria-pressed="false">ไทย</button>
    </div>
  </div>
</header>"""


LEGAL = f"""<footer class="legal">
  <p><b>{T('Decision support only. Qualified counsel determines freedom to operate.', 'ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)')}</b></p>
  <p>{T('Sample data, fictional drug and company. Analysis plan registered at', 'ข้อมูลตัวอย่าง ยาและบริษัทสมมติ แผนวิเคราะห์ลงทะเบียนที่')} <a href="https://doi.org/10.17605/OSF.IO/P2SMD">doi:10.17605/OSF.IO/P2SMD</a></p>
</footer>"""

DRAWER = f"""<aside class="drawer" id="drawer" aria-hidden="true" aria-labelledby="dr-h">
  <header><h2 id="dr-h">{T('Source', 'แหล่งข้อมูล')} [<span data-cite-n>1</span>]</h2>
    <button type="button" class="btn btn-2 btn-sm close" aria-label="Close">{ic('close')}<span lang="en">Close</span><span lang="th">ปิด</span></button></header>
  <div class="body"><dl>
    <dt>{T('Title', 'ชื่อ')}</dt><dd>FDA Orange Book data files, edition 10 Jul 2026 (sample record)</dd>
    <dt>{T('Issuer', 'ผู้เผยแพร่')}</dt><dd>US Food and Drug Administration</dd>
    <dt>{T('Retrieved', 'ดึงเมื่อ')}</dt><dd>{T('27 Nov 2026', '27 พ.ย. 2569')}</dd>
    <dt>{T('Locator', 'ตำแหน่ง')}</dt><dd>products.txt, row 18422</dd>
    <dt>SHA-256</dt><dd class="hash">f0155a30ba…63f6c0</dd>
    <dt>{T('Rights', 'สิทธิ์')}</dt><dd>{T('US government work, open data', 'งานของรัฐบาลสหรัฐฯ ข้อมูลเปิด')}</dd>
  </dl>
  <p class="small" style="margin-top:12px">{T('A matching hash shows the file is unchanged. A reviewer still checks that the passage supports the statement.', 'แฮชที่ตรงกันแสดงว่าไฟล์ไม่เปลี่ยน ผู้ตรวจยังต้องตรวจว่าข้อความสนับสนุนข้อความที่อ้าง')}</p></div>
</aside>"""


def page(title_en, title_th, active, body, solo=False, rail=""):
    shell_cls = "shell solo" if solo else "shell"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title data-en="{title_en}" data-th="{title_th}">{title_en}</title>
<meta name="color-scheme" content="light dark">
<link rel="stylesheet" href="mw.css">
</head>
<body>
{SPRITE}
<a class="skip" href="#main">Skip to content</a>
{topbar(active)}
<div class="{shell_cls}">
{rail}
<main class="main" id="main">
{body}
</main>
</div>
{DRAWER}
{LEGAL}
<script src="mw.js"></script>
</body>
</html>
"""


def cite(n):
    return f'<button type="button" class="cite" data-n="{n}" aria-label="Source {n}">[{n}]</button>'


# ---------------------------------------------------------------- dossier overview
RAIL_ITEMS = [
    ("dossier-overview.html", T("Overview", "ภาพรวม"), "", True),
    None,
    ("#", T("Market", "ตลาด"), "", False),
    ("#", T("Product Scout", "คัดเลือกผลิตภัณฑ์"), "", False),
    ("#", T("Competitor", "คู่แข่ง"), "", False),
    ("#", T("Scientific", "วิทยาศาสตร์"), "", False),
    ("#", T("Regulatory", "กำกับดูแล"), "", False),
    None,
    ("#", T("Patent", "สิทธิบัตร"), "2", False),
    ("fto-review.html", T("FTO Workspace", "พื้นที่ทำงาน FTO"), "1", False),
    ("#", T("Decision Studio", "สตูดิโอตัดสินใจ"), "", False),
]


def rail():
    out = []
    for it in RAIL_ITEMS:
        if it is None:
            out.append("<hr>")
            continue
        h, t, c, cur = it
        cur_attr = ' aria-current="page"' if cur else ""
        cnt = f'<span class="count" title="Items to review">{c}</span>' if c else ""
        out.append(f'<a href="{h}"{cur_attr}><span>{t}</span>{cnt}</a>')
    return f'<aside class="rail" aria-label="Dossier modules"><nav>{"".join(out)}</nav></aside>'


def dossier():
    p_sup, p_tgt, p_12 = 77.2, 87.1, 38.6
    body = f"""
<nav class="crumb" aria-label="Breadcrumb"><a href="#">{T('Dossiers', 'แฟ้มข้อมูลยา')}</a><span aria-hidden="true">/</span><span>Daravexin 400 mg</span></nav>
<div class="pagehead">
  <h1><span lang="en">Daravexin tablets 400 mg</span><span lang="th">Daravexin ยาเม็ด 400 มก.</span></h1>
  <div class="actions">
    <button type="button" class="btn btn-2">{ic('bell')}{T('Watching', 'ติดตามอยู่')}</button>
    <button type="button" class="btn">{ic('down')}{T('Export PDF', 'ส่งออก PDF')}</button>
  </div>
</div>
<p class="meta"><span>{T('As of', 'ข้อมูล ณ')} <b>{T('27 Nov 2026', '27 พ.ย. 2569')}</b></span><span>{T('Orange Book edition', 'ฉบับ Orange Book')} <b>{T('10 Jul 2026', '10 ก.ค. 2569')}</b></span><span>{T('Market', 'ตลาด')} <b>{T('US forecast, Thailand target', 'พยากรณ์สหรัฐฯ เป้าหมายไทย')}</b></span></p>
<div class="chips"><span class="chip chip-navy">{T('Inside review budget', 'อยู่ในงบตรวจ')}</span><span class="chip">{T('Sample data, fictional drug', 'ข้อมูลตัวอย่าง ยาสมมติ')}</span></div>

<div class="grid-2">
 <div class="stack">
  <section class="panel" aria-labelledby="w-h">
    <div class="panel-head"><h2 id="w-h">{T('Launch window', 'ช่วงเวลาเปิดตลาด')}</h2><span class="panel-meta">{T('Horizon 24 months', 'ขอบเขต 24 เดือน')}</span></div>
    <div class="panel-body">
      <p style="max-width:62ch">{T('The registered model covers the first US generic approval up to the date below. Your launch target is later.', 'แบบจำลองที่ลงทะเบียนไว้ครอบคลุมการอนุมัติยาสามัญรายแรกในสหรัฐฯ ถึงวันที่ด้านล่าง เป้าหมายเปิดตลาดของทีมอยู่หลังจากนั้น')}</p>
      <div class="dates" style="margin-top:16px">
        <div class="date"><p class="k">{T('Last supported US forecast date', 'วันสุดท้ายที่พยากรณ์สหรัฐฯ รองรับ')}</p><p class="v">{T('27 Nov 2028', '27 พ.ย. 2571')}</p></div>
        <span class="gapnote">{T('About 3 months with no forecast', 'ประมาณ 3 เดือนที่ไม่มีการพยากรณ์')}</span>
        <div class="date r"><p class="k">{T('Team launch target', 'เป้าหมายเปิดตลาดของทีม')}</p><p class="v">{T('1 Mar 2029', '1 มี.ค. 2572')}</p></div>
      </div>
      <div class="track" style="--p-sup:{p_sup}%;--p-tgt:{p_tgt}%" role="img" aria-label="{'Timeline from 27 Nov 2026 to mid 2029. Supported until 27 Nov 2028, uncovered until the launch target of 1 Mar 2029.'}">
        <div class="axis"></div><div class="sup"></div><div class="gap"></div>
        <span class="tick" style="left:0"></span><span class="tick" style="left:{p_12}%"></span><span class="tick" style="left:calc({p_sup}% - 2px)"></span><span class="tick" style="left:calc({p_tgt}% - 2px)"></span>
        <span class="tl up" style="left:0"><b>{T('Reference date', 'วันอ้างอิง')}</b>{T('27 Nov 2026', '27 พ.ย. 2569')}</span>
        <span class="tl up mid" style="left:{p_12}%"><b>{T('12 months', '12 เดือน')}</b>{T('27 Nov 2027', '27 พ.ย. 2570')}</span>
        <span class="tl up end" style="right:calc(100% - {p_sup}%)"><b>{T('Last supported date', 'วันสุดท้ายที่รองรับ')}</b>{T('27 Nov 2028', '27 พ.ย. 2571')}</span>
        <span class="tl dn end" style="right:calc(100% - {p_tgt}%)"><b>{T('Launch target', 'เป้าหมายเปิดตลาด')}</b>{T('1 Mar 2029', '1 มี.ค. 2572')}</span>
      </div>
      <table class="sr-only"><caption>{T('Dates on the launch window', 'วันที่บนช่วงเวลาเปิดตลาด')}</caption>
        <tr><th>{T('Date', 'วันที่')}</th><th>{T('Meaning', 'ความหมาย')}</th></tr>
        <tr><td>27 Nov 2026</td><td>{T('Reference date', 'วันอ้างอิง')}</td></tr>
        <tr><td>27 Nov 2027</td><td>{T('12 month horizon ends', 'สิ้นสุดขอบเขต 12 เดือน')}</td></tr>
        <tr><td>27 Nov 2028</td><td>{T('Last supported US forecast date', 'วันสุดท้ายที่พยากรณ์สหรัฐฯ รองรับ')}</td></tr>
        <tr><td>1 Mar 2029</td><td>{T('Team launch target, no forecast', 'เป้าหมายเปิดตลาดของทีม ไม่มีการพยากรณ์')}</td></tr></table>
      <p class="track-foot">{T('Nothing is forecast for the hatched period. Thai demand in 2029 is unknown.', 'ไม่มีการพยากรณ์สำหรับช่วงที่แรเงา ความต้องการยาในไทยปี 2572 ไม่ทราบ')}</p>
    </div>
  </section>

  <section class="panel" aria-labelledby="k-h">
    <div class="panel-head"><h2 id="k-h">{T('Key figures', 'ตัวเลขสำคัญ')}</h2><span class="panel-meta">{T('Sample data', 'ข้อมูลตัวอย่าง')}</span></div>
    <div class="panel-body">
      <dl class="facts facts-wrap">
        <div class="row"><dt>{T('Chance of a first US generic approval within 24 months', 'โอกาสได้รับอนุมัติยาสามัญรายแรกในสหรัฐฯ ภายใน 24 เดือน')}<small>{T('Registered model M3', 'แบบจำลองที่ลงทะเบียน M3')}</small></dt><dd>41.7%</dd><div class="who"><span class="tag tag-model">{T('Model output', 'ผลจากแบบจำลอง')}</span>{cite(1)}</div></div>
        <div class="row"><dt>{T('Queue position at one review in five', 'อันดับในคิวเมื่อตรวจ 1 ใน 5')}<small>{T('130 of 651 entries fit the budget', 'งบตรวจครอบคลุม 130 จาก 651 รายการ')}</small></dt><dd>{T('Rank 27 of 651', 'อันดับ 27 จาก 651')}</dd><div class="who"><span class="tag tag-model">{T('Model output', 'ผลจากแบบจำลอง')}</span>{cite(1)}</div></div>
        <div class="row"><dt>{T('Last observed US demand', 'ข้อมูลความต้องการล่าสุดที่สังเกตได้ (สหรัฐฯ)')}<small>{T('Medicaid reimbursement, mapped packages', 'การเบิกจ่าย Medicaid เฉพาะบรรจุภัณฑ์ที่จับคู่ได้')}</small></dt><dd>{T('Q3 2026', 'ไตรมาส 3 ปี 2569')}</dd><div class="who"><span class="tag tag-observed">{T('Observed', 'สังเกตได้')}</span>{cite(2)}</div></div>
        <div class="row"><dt>{T('Thai demand', 'ความต้องการยาในไทย')}<small>{T('No open national series', 'ไม่มีข้อมูลระดับประเทศแบบเปิด')}</small></dt><dd>{T('Unknown', 'ไม่ทราบ')}</dd><div class="who"><span class="tag tag-assume">{T('Gap', 'ช่องว่าง')}</span></div></div>
      </dl>
      <details class="more"><summary>{T('How the model was tested', 'ทดสอบแบบจำลองอย่างไร')}</summary>
        <p>{T('Registered benchmark on historical data, one review in five: the model found 66.85% of events and 26.62% of reviewed entries had one. Difference from the drug-age baseline: +20.37 pp (95% CI +14.37 to +26.16, H1 passed). This describes a cohort, not the chance for one drug.', 'เกณฑ์ทดสอบที่ลงทะเบียนไว้บนข้อมูลย้อนหลัง เมื่อตรวจ 1 ใน 5: แบบจำลองพบเหตุการณ์ 66.85% และรายการที่ตรวจมีเหตุการณ์ 26.62% ผลต่างจากเกณฑ์อายุยา +20.37 pp (ช่วงความเชื่อมั่น 95% +14.37 ถึง +26.16, ผ่าน H1) ผลนี้อธิบายกลุ่มยา ไม่ใช่โอกาสของยารายใดรายหนึ่ง')}</p></details>
    </div>
  </section>
 </div>

 <div class="stack">
  <section class="panel" aria-labelledby="n-h">
    <div class="panel-head"><h2 id="n-h">{T('Next actions', 'สิ่งที่ต้องทำต่อ')}</h2><span class="panel-meta">{T('3 open', 'ค้าง 3 รายการ')}</span></div>
    <ul class="todo">
      <li>{ic('warn')}<div><b>{T('Verify the tablet source', 'ตรวจแหล่งข้อมูลของยาเม็ด')}</b><span class="who">{T('Patent P-1042, page 3. Reviewer A, due 3 Dec 2026', 'สิทธิบัตร P-1042 หน้า 3 ผู้ตรวจ A กำหนด 3 ธ.ค. 2569')}</span></div></li>
      <li>{ic('warn')}<div><b>{T('Thai patent status is unknown', 'ยังไม่ทราบสถานะสิทธิบัตรในไทย')}</b><span class="who">{T('Ask the DIP for the national-phase record. Unassigned', 'ขอข้อมูลระยะแห่งชาติจาก DIP ยังไม่มอบหมาย')}</span></div></li>
      <li>{ic('warn')}<div><b>{T('Confirm the launch target', 'ยืนยันเป้าหมายเปิดตลาด')}</b><span class="who">{T('Business lead, with finance', 'ผู้นำฝ่ายธุรกิจ ร่วมกับการเงิน')}</span></div></li>
    </ul>
    <div class="panel-body" style="border-top:1px solid var(--line)"><a class="btn btn-2" href="fto-review.html">{T('Open counsel referral', 'เปิดเอกสารส่งที่ปรึกษากฎหมาย')}</a>
      <p class="small" style="margin-top:10px">{T('Last agent run: 28 Nov 2026, 14:05. 8 rows drafted, 2 verified by a person.', 'เอเจนต์ทำงานล่าสุด 28 พ.ย. 2569 14:05 ร่าง 8 แถว ตรวจโดยคนแล้ว 2 แถว')}</p></div>
  </section>
 </div>
</div>
"""
    return page("Market Window: dossier overview", "Market Window: ภาพรวมแฟ้มข้อมูลยา", "dossier-overview.html", body, rail=rail())


# ---------------------------------------------------------------- portfolio scout
def portfolio():
    def tagm(kind):
        m = {
            "matched": ('tag-observed', 'check', T('Matched', 'จับคู่แล้ว')),
            "ambig": ('tag-ambig', 'warn', T('Choose one', 'เลือกหนึ่งรายการ')),
            "none": ('tag-none', 'warn', T('No match found', 'ไม่พบรายการที่ตรงกัน')),
            "out": ('tag-assume', 'warn', T('Outside first-approval queue', 'อยู่นอกคิวการอนุมัติรายแรก')),
            "pend": ('tag-draft', 'draft', T('Matching', 'กำลังจับคู่')),
        }[kind]
        return f'<span class="tag {m[0]}">{ic(m[1])}{m[2]}</span>'

    def rank(n, inside):
        lab = T("Inside budget", "อยู่ในงบตรวจ") if inside else T("Outside budget", "เกินงบตรวจ")
        return f'<span class="who2 inl">{lab}</span><span class="num">{n}</span>'

    rows = [
        (1, "Daravexin 400 mg tab", "Daravexin", rank(27, True), "78", tagm("matched")),
        (2, "Zentrolax (brand)", T("Two ingredients possible", "อาจเป็นได้สองสารออกฤทธิ์"), "–", "–", tagm("ambig")),
        (3, "Pemirova 10 mg", "Pemirova", rank(112, True), "64", tagm("matched")),
        (4, "Calmisore cream", T("Not in the queue", "ไม่อยู่ในคิว"), "–", "–", tagm("none")),
        (5, "Orvanex XR", "Orvanex", rank(8, True), "85", tagm("matched")),
        (6, "Tessoril 50 mg", "Tessoril", rank(203, False), "52", tagm("matched")),
        (7, "Valdiran injectable", "Valdiran", T("Not ranked", "ไม่มีอันดับ"), "–", tagm("out")),
        (8, "Lumifen 5 mg", "Lumifen", rank(64, True), "71", tagm("matched")),
    ]
    trs = ""
    for n, name, ing, rk, pr, st in rows:
        trs += f'<tr><td class="c-num">{n}</td><td>{name}</td><td>{ing}</td><td class="c-num">{rk}</td><td class="c-num">{pr}</td><td>{st}</td></tr>'
    trs += f'<tr><td class="c-num">9</td><td>Brevacet 250 mg</td><td><span class="caret">Brevacet</span></td><td class="c-num"><span class="skel" style="width:40px;margin-left:auto"></span></td><td class="c-num"><span class="skel" style="width:30px;margin-left:auto"></span></td><td>{tagm("pend")}</td></tr>'
    for n, name in [(10, "Ostivane 20 mg"), (11, "Kelmora 100 mg"), (12, "Nutrasyn gel")]:
        trs += f'<tr class="is-skel"><td class="c-num">{n}</td><td>{name}</td><td><span class="skel" style="width:110px"></span></td><td class="c-num"><span class="skel" style="width:40px;margin-left:auto"></span></td><td class="c-num"><span class="skel" style="width:30px;margin-left:auto"></span></td><td><span class="skel" style="width:90px"></span></td></tr>'

    body = f"""
<div class="pagehead" style="margin-top:0">
  <div><h1>{T('Scout: portfolio', 'คัดเลือกยา: พอร์ตโฟลิโอ')}</h1>
  <p class="small" style="margin-top:6px;max-width:70ch">{T('Rows keep your import order. Window rank comes from the registered model. Team priority is your own preference, not a forecast.', 'แถวคงลำดับตามที่นำเข้า อันดับช่วงเวลามาจากแบบจำลองที่ลงทะเบียนไว้ ลำดับความสำคัญของทีมเป็นความชอบของคุณเอง ไม่ใช่การพยากรณ์')}</p></div>
  <div class="actions"><button type="button" class="btn btn-2">{ic('up')}{T('Import portfolio', 'นำเข้าพอร์ตโฟลิโอ')}</button><button type="button" class="btn">{ic('down')}{T('Export', 'ส่งออก')}</button></div>
</div>
<div class="chips"><span class="chip">{T('Sample data, fictional portfolio', 'ข้อมูลตัวอย่าง พอร์ตโฟลิโอสมมติ')}</span></div>

<div class="grid-2" style="grid-template-columns:minmax(0,1fr) 340px">
 <section aria-labelledby="t-h">
  <div class="agent" role="status"><span class="dot" aria-hidden="true"></span>
    <div class="grow"><b>{T('Matching agent', 'เอเจนต์จับคู่')}</b> {T('is filling this table, row 9 of 12.', 'กำลังเติมตารางนี้ แถวที่ 9 จาก 12')} {T('Every row stays a draft until you confirm it.', 'ทุกแถวเป็นฉบับร่างจนกว่าคุณจะยืนยัน')}</div>
    <button type="button" class="btn btn-2 btn-sm" id="pause">{ic('pause')}<span lang="en">Pause</span><span lang="th">หยุดชั่วคราว</span></button></div>
  <div class="panel">
    <div class="panel-head"><h2 id="t-h">portfolio-sample.csv</h2><span class="panel-meta">{T('12 rows, 8 matched', '12 แถว จับคู่แล้ว 8')}</span></div>
    <div class="tablewrap"><table>
      <thead><tr><th class="c-num">#</th><th>{T('As imported', 'ตามที่นำเข้า')}</th><th>{T('Matched ingredient', 'สารออกฤทธิ์ที่จับคู่')}</th><th class="c-num">{T('Window rank, 24 months', 'อันดับช่วงเวลา 24 เดือน')}</th><th class="c-num">{T('Team priority', 'ลำดับของทีม')}</th><th>{T('Status', 'สถานะ')}</th></tr></thead>
      <tbody>{trs}</tbody></table></div>
    <div class="panel-body" style="border-top:1px solid var(--line)"><p class="small">{T('Window rank from the frozen release of 27 Nov 2026', 'อันดับช่วงเวลามาจากรุ่นที่ล็อกไว้เมื่อ 27 พ.ย. 2569')} {cite(1)} {T('Team priority combines window rank with your own weights.', 'ลำดับของทีมรวมอันดับช่วงเวลากับน้ำหนักที่คุณกำหนด')}</p></div>
  </div>
 </section>

 <section class="panel" aria-labelledby="b-h">
  <div class="panel-head"><h2 id="b-h">{T('Review budget', 'งบการตรวจ')}</h2><span class="chip chip-navy">{T('1 in 5', '1 ใน 5')}</span></div>
  <div class="panel-body">
    <p class="small" style="margin-bottom:16px">{T('Historical benchmark: what each queue rule found when one entry in five was reviewed.', 'เกณฑ์ทดสอบย้อนหลัง: แต่ละวิธีจัดคิวพบอะไรเมื่อตรวจ 1 ใน 5 ของรายการ')}</p>
    <div class="bar-group"><h3>{T('Events found', 'เหตุการณ์ที่พบ')}</h3>
      <div class="bars">
        <div class="bar-row"><div class="lab"><span>{T('Evidence model (M3)', 'แบบจำลองหลักฐาน (M3)')}</span><b>66.85%</b></div><div class="rail2"><span style="--w:66.85%"></span></div></div>
        <div class="bar-row alt"><div class="lab"><span>{T('Drug age only (B1)', 'อายุยาอย่างเดียว (B1)')}</span><b>46.48%</b></div><div class="rail2"><span style="--w:46.48%"></span></div></div>
      </div></div>
    <div class="bar-group"><h3>{T('Reviewed entries that had an event', 'รายการที่ตรวจแล้วมีเหตุการณ์')}</h3>
      <div class="bars">
        <div class="bar-row"><div class="lab"><span>{T('Evidence model (M3)', 'แบบจำลองหลักฐาน (M3)')}</span><b>26.62%</b></div><div class="rail2"><span style="--w:26.62%"></span></div></div>
        <div class="bar-row alt"><div class="lab"><span>{T('Drug age only (B1)', 'อายุยาอย่างเดียว (B1)')}</span><b>18.51%</b></div><div class="rail2"><span style="--w:18.51%"></span></div></div>
      </div></div>
    <div class="bar-group"><p><b>+20.37 pp</b> {T('more events found than the age baseline (95% CI +14.37 to +26.16). Registered test H1 passed.', 'พบเหตุการณ์มากกว่าเกณฑ์อายุยา (ช่วงความเชื่อมั่น 95% +14.37 ถึง +26.16) การทดสอบที่ลงทะเบียน H1 ผ่าน')}</p>
      <p class="small" style="margin-top:8px">{T('A cohort result on historical data. It is not the chance for any single drug.', 'เป็นผลระดับกลุ่มบนข้อมูลย้อนหลัง ไม่ใช่โอกาสของยารายใดรายหนึ่ง')}</p></div>
  </div>
 </section>
</div>
"""
    return page("Market Window: portfolio scout", "Market Window: คัดเลือกพอร์ตโฟลิโอ", "portfolio-scout.html", body, solo=True)


# ---------------------------------------------------------------- FTO review
def fto():
    def row(state, ltr, el_en, el_th, ref_en, ref_th, orig, src_en, src_th, feat_en, feat_th, read_b_en, read_b_th, read_s_en, read_s_th, who_en, who_th, cites):
        return f"""<tr data-state="{state}">
<td><div class="el"><span class="ltr">{ltr}</span><div><b>{T(el_en, el_th)}</b><small>{T(ref_en, ref_th)}</small></div></div></td>
<td><blockquote class="orig" lang="en">{orig}</blockquote><span class="orig-src">{T(src_en, src_th)}</span></td>
<td>{T(feat_en, feat_th)}</td>
<td class="reading"><b>{T(read_b_en, read_b_th)}</b><small>{T(read_s_en, read_s_th)}</small><span>{cites}</span></td>
<td class="state-cell"><span class="tag"></span><span class="who2">{T(who_en, who_th)}</span></td>
<td><div class="rowact"><button type="button">{ic('check')}<span lang="en">Verify</span><span lang="th">ตรวจแล้ว</span></button><button type="button">{ic('flag')}<span lang="en">Flag</span><span lang="th">ติดธง</span></button><button type="button">{ic('lock')}<span lang="en">Lock</span><span lang="th">ล็อก</span></button></div></td>
</tr>"""

    rows = "".join([
        row("locked", "A", "Tablet dosage form", "รูปแบบยาเม็ด", "Claim 1, preamble", "ข้อถือสิทธิ 1 ส่วนนำ",
            "“A solid oral dosage form in the form of a tablet, comprising…”", "Patent P-1042, claim 1, page 3 (English original)", "สิทธิบัตร P-1042 ข้อถือสิทธิ 1 หน้า 3 (ต้นฉบับภาษาอังกฤษ)",
            "Oral tablet, 400 mg", "ยาเม็ดรับประทาน 400 มก.", "Matched", "ตรงกัน", "Same dosage form", "รูปแบบยาเดียวกัน",
            "Locked by Reviewer A, 29 Nov 2026", "ล็อกโดยผู้ตรวจ A 29 พ.ย. 2569", cite(3)),
        row("verified", "B", "Amount of active compound", "ปริมาณสารออกฤทธิ์", "Claim 1(a)", "ข้อถือสิทธิ 1(a)",
            "“…from 350 mg to 450 mg of Daravexin or a pharmaceutically acceptable salt…”", "Patent P-1042, claim 1, page 3 (English original)", "สิทธิบัตร P-1042 ข้อถือสิทธิ 1 หน้า 3 (ต้นฉบับภาษาอังกฤษ)",
            "400 mg per tablet", "400 มก. ต่อเม็ด", "Matched", "ตรงกัน", "Value falls inside the stated range", "ค่าอยู่ในช่วงที่ระบุ",
            "Verified by Reviewer A, 29 Nov 2026", "ตรวจโดยผู้ตรวจ A 29 พ.ย. 2569", cite(3)),
        row("draft", "C", "Binder and coating", "สารยึดเกาะและการเคลือบ", "Claim 1(b), dependent claim 4", "ข้อถือสิทธิ 1(b) และข้อ 4",
            "“…a binder selected from the group consisting of… and a film coating…”", "Patent P-1042, claims 1 and 4, page 3 (English original)", "สิทธิบัตร P-1042 ข้อถือสิทธิ 1 และ 4 หน้า 3 (ต้นฉบับภาษาอังกฤษ)",
            "Coating named, binder not listed in the product file", "ระบุการเคลือบแล้ว แต่แฟ้มผลิตภัณฑ์ไม่ได้ระบุสารยึดเกาะ", "Partial", "ตรงบางส่วน", "Binder needs a source", "สารยึดเกาะยังต้องมีแหล่งข้อมูล",
            "Drafted by agent, 28 Nov 2026, 14:05", "ร่างโดยเอเจนต์ 28 พ.ย. 2569 14:05", cite(3)),
        row("draft", "D", "Dissolution profile", "โปรไฟล์การละลาย", "Claim 7", "ข้อถือสิทธิ 7",
            "“…wherein at least 80% of the compound dissolves within 30 minutes…”", "Patent P-1042, claim 7, page 4 (English original)", "สิทธิบัตร P-1042 ข้อถือสิทธิ 7 หน้า 4 (ต้นฉบับภาษาอังกฤษ)",
            "Not stated in the product file", "แฟ้มผลิตภัณฑ์ไม่ได้ระบุ", "Not reviewed", "ยังไม่ได้ตรวจ", "Needs a test report", "ต้องมีรายงานการทดสอบ",
            "Drafted by agent, 28 Nov 2026, 14:05", "ร่างโดยเอเจนต์ 28 พ.ย. 2569 14:05", cite(3)),
        row("flagged", "E", "Formulation named in the cited order", "รูปแบบยาที่ระบุในคำสั่งศาล", "Court order D-77, page 1", "คำสั่งศาล D-77 หน้า 1",
            "“…the <mark>ophthalmic solution 0.5%</mark> sold under the trade name…”", "Court order D-77, page 1 (English original)", "คำสั่งศาล D-77 หน้า 1 (ต้นฉบับภาษาอังกฤษ)",
            "Oral tablet, 400 mg", "ยาเม็ดรับประทาน 400 มก.", "Formulation differs", "รูปแบบยาต่างกัน", "The order concerns eye drops. It is not used as support for the tablet.", "คำสั่งนี้เกี่ยวกับยาหยอดตา จึงไม่ใช้เป็นหลักฐานสนับสนุนยาเม็ด",
            "Flagged by Reviewer A, 29 Nov 2026", "ติดธงโดยผู้ตรวจ A 29 พ.ย. 2569", cite(4)),
        row("counsel", "F", "Thai national-phase record", "บันทึกระยะแห่งชาติของไทย", "Patent family P-1042", "ตระกูลสิทธิบัตร P-1042",
            "No document found in the sources searched.", "Searched: US Orange Book, family data (English)", "ค้นแล้ว: US Orange Book และข้อมูลตระกูลสิทธิบัตร (ภาษาอังกฤษ)",
            "Thai status is unknown", "ไม่ทราบสถานะในไทย", "No match found", "ไม่พบรายการที่ตรงกัน", "This is not a finding about any Thai right. Ask the DIP.", "ไม่ใช่ข้อสรุปเกี่ยวกับสิทธิใดในไทย ให้สอบถาม DIP",
            "Next check: DIP lookup, unassigned", "การตรวจถัดไป: ค้น DIP ยังไม่มอบหมาย", ""),
    ])

    body = f"""
<nav class="crumb" aria-label="Breadcrumb"><a href="dossier-overview.html">{T('Dossiers', 'แฟ้มข้อมูลยา')}</a><span aria-hidden="true">/</span><a href="dossier-overview.html">Daravexin 400 mg</a><span aria-hidden="true">/</span><span>{T('Counsel referral', 'เอกสารส่งที่ปรึกษากฎหมาย')}</span></nav>
<div class="pagehead">
  <h1>{T('Counsel referral: evidence review', 'เอกสารส่งที่ปรึกษากฎหมาย: ตรวจหลักฐาน')}</h1>
  <div class="actions"><button type="button" class="btn btn-2">{ic('counsel')}{T('Assign next check', 'มอบหมายการตรวจถัดไป')}</button><button type="button" class="btn">{ic('down')}{T('Export referral', 'ส่งออกเอกสาร')}</button></div>
</div>
<p class="progress" aria-live="polite"><span>{T('Verified or locked', 'ตรวจแล้วหรือล็อกแล้ว')} <b id="n-done">2</b> {T('of 6', 'จาก 6')}</span><span>{T('Flagged', 'ติดธง')} <b id="n-flag">1</b></span><span>{T('Agent drafts', 'ร่างโดยเอเจนต์')} <b id="n-draft">2</b></span><span>{T('For counsel', 'ส่งที่ปรึกษากฎหมาย')} <b id="n-counsel">1</b></span></p>
<div class="notice" style="margin-top:16px" role="note">{ic('warn')}<p><b>{T('Decision support only. Qualified counsel determines freedom to operate.', 'ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)')}</b> {T('This table reads documents. It does not say whether any claim is infringed or valid.', 'ตารางนี้อ่านเอกสาร ไม่ได้ระบุว่าข้อถือสิทธิใดถูกละเมิดหรือใช้ได้')}</p></div>

<section class="panel" style="margin-top:16px" aria-labelledby="r-h">
  <div class="panel-head"><h2 id="r-h">Daravexin tablets 400 mg, US</h2><span class="panel-meta">{T('Sample data, fictional patent and order', 'ข้อมูลตัวอย่าง สิทธิบัตรและคำสั่งศาลสมมติ')}</span></div>
  <div class="tablewrap"><table>
    <thead><tr><th style="width:19%">{T('Claim element', 'องค์ประกอบข้อถือสิทธิ')}</th><th style="width:27%">{T('Original text, source language', 'ข้อความต้นฉบับ ภาษาต้นทาง')}</th><th style="width:16%">{T('Our product', 'ผลิตภัณฑ์ของเรา')}</th><th style="width:15%">{T('Reading', 'ผลการอ่าน')}</th><th style="width:12%">{T('State', 'สถานะ')}</th><th style="width:11%">{T('Review', 'ตรวจสอบ')}</th></tr></thead>
    <tbody>{rows}</tbody></table></div>
</section>

<section class="panel draft-box" aria-labelledby="h-h">
  <div class="panel-head"><h2 id="h-h">{T('Hand-off draft: Thai evidence request', 'ฉบับร่างส่งต่อ: คำขอหลักฐานภาษาไทย')}</h2><span class="tag tag-draft">{ic('draft')}{T('Agent draft, edit before sending', 'ร่างโดยเอเจนต์ แก้ไขก่อนส่ง')}</span></div>
  <div class="panel-body">
    <p lang="th">ขอความอนุเคราะห์ตรวจสอบเลขที่คำขอเข้าสู่ระยะแห่งชาติของไทย และสถานะสิทธิบัตร ณ วันที่ปัจจุบัน สำหรับตระกูลสิทธิบัตร P-1042 ที่เกี่ยวข้องกับยาเม็ด Daravexin 400 มก.</p>
    <p class="small">{T('Attached: source P-1042, page 3 (tablet). Excluded as support: court order D-77, which concerns an ophthalmic solution. The person who sends this request is the named reviewer.', 'แนบ: แหล่งข้อมูล P-1042 หน้า 3 (ยาเม็ด) ไม่ใช้เป็นหลักฐานสนับสนุน: คำสั่งศาล D-77 ซึ่งเกี่ยวกับยาหยอดตา ผู้ส่งคำขอนี้คือผู้ตรวจที่ระบุชื่อไว้')}</p>
  </div>
</section>
"""
    return page("Market Window: FTO review", "Market Window: ตรวจ FTO", "fto-review.html", body, solo=True)


if __name__ == "__main__":
    (OUT / "dossier-overview.html").write_text(dossier(), encoding="utf-8")
    (OUT / "portfolio-scout.html").write_text(portfolio(), encoding="utf-8")
    (OUT / "fto-review.html").write_text(fto(), encoding="utf-8")
    print("wrote 3 prototypes to", OUT.name)
