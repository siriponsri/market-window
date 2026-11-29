(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = function () { return mqReduce.matches; };
  var clamp = function (x, a, b) { return Math.min(Math.max(x, a == null ? 0 : a), b == null ? 1 : b); };
  var NS = 'http://www.w3.org/2000/svg';

  /* ---------- i18n: English is read from the DOM, Thai from this table ---------- */
  var TH = {
    'skip': 'ข้ามไปยังเนื้อหา',
    'nav.evidence': 'หลักฐาน', 'nav.download': 'ดาวน์โหลด',
    'hero.h1': 'จากสัญญาณตลาดสู่การตัดสินใจด้านผลิตภัณฑ์อย่างมั่นใจ',
    'hero.lead': 'ข่าวกรองโอกาสทางเภสัชกรรม',
    'cta.win': 'ดาวน์โหลดสำหรับ Windows', 'cta.mac': 'ดาวน์โหลดสำหรับ macOS', 'cta.web': 'เปิดเว็บแอป',
    'cta.note': 'ตัวติดตั้งยังไม่ลงนามดิจิทัล ระบบจะแสดงคำเตือน', 'cta.why': 'เหตุผล',
    'tag.sample': 'ข้อมูลตัวอย่าง',
    'card.title': 'ยา A เม็ด 10 มก.',
    'card.d1': 'วันสุดท้ายที่พยากรณ์สหรัฐฯ รองรับ', 'card.v1': '15 มี.ค. 2572', 'card.gap': 'ที่ไม่มีการพยากรณ์', 'card.d2': 'เป้าหมายเปิดตลาดของทีม', 'card.v2': '15 ก.ย. 2574',
    'unit.months': 'เดือน',
    'card.cap': 'ไม่มีการพยากรณ์สำหรับช่วงที่แรเงา ความต้องการยาในไทยไม่ทราบ',
    'bud.h2': 'ทบทวนหนึ่งในห้า',
    'bud.p0': 'ผู้สมัครที่ยังไม่จัดอันดับ', 'bud.p1': 'จัดอันดับตามคะแนน', 'bud.p2': 'กำลังทบทวน 130 จาก 651',
    'bud.p3': 'ทบทวนครบ 130 จาก 651',
    'bud.l1': 'ทบทวนแล้ว', 'bud.l2': 'เกี่ยวข้อง พบ', 'bud.l3': 'เกี่ยวข้อง พลาด',
    'bud.reg': 'ผลที่ลงทะเบียนไว้', 'm.recall': 'Recall', 'm.prec': 'Precision',
    'bud.note': 'ภาพประกอบ ใช้ผู้สมัครสมมติ',
    'bud.hint': 'เลื่อนหน้าเพื่อดูการทบทวน',
    'cat.h2': 'จับสูตรตำรับที่ไม่ตรงกัน',
    'replay': 'เล่นซ้ำ',
    'cat.cand': 'ผลิตภัณฑ์ที่พิจารณา', 'cat.cand1': 'ยา A เคลือบฟิล์ม 10 มก.', 'cat.tablet': 'ยาเม็ด',
    'cat.src': 'ข้อความต้นทาง ตัวอย่างข้อถือสิทธิ', 'cat.src1': 'ตำรับยา A ที่เสถียร ในรูปแบบ', 'cat.solution': 'ยาน้ำสำหรับรับประทาน',
    'cat.src2': '',
    'cat.pill1': 'รูปแบบยาต่างกัน', 'cat.pill2': 'ส่งที่ปรึกษากฎหมาย',
    'ag.h2': 'ดูเอเจนต์เติมตาราง',
    'ag.sub': 'ทุกแถวเป็นร่างจนกว่าจะมีผู้ตรวจสอบ',
    'ag.working': 'เอเจนต์กำลังเติมตาราง', 'ag.pause': 'หยุดชั่วคราว', 'ag.resume': 'ทำต่อ', 'ag.done': 'ร่างเสร็จแล้ว ยังไม่ได้ตรวจสอบ',
    'ag.paused': 'หยุดชั่วคราว',
    'ag.cap': 'ผลิตภัณฑ์คู่แข่ง ข้อมูลตัวอย่างที่เอเจนต์เติม', 'ag.title': 'ผลิตภัณฑ์คู่แข่ง',
    'mod.overview': 'ภาพรวม', 'mod.market': 'ตลาด', 'mod.scout': 'คัดเลือกผลิตภัณฑ์', 'mod.competitor': 'คู่แข่ง', 'mod.scientific': 'วิทยาศาสตร์', 'mod.regulatory': 'กำกับดูแล', 'mod.patent': 'สิทธิบัตร', 'mod.fto': 'พื้นที่ทำงาน FTO', 'mod.studio': 'สตูดิโอตัดสินใจ',
    'ag.c1': 'ผลิตภัณฑ์', 'ag.c2': 'สถานะ', 'ag.c3': 'หลักฐาน',
    'ag.r1': 'ยา A เม็ด 10 มก. (บริษัท ก)', 'ag.r2': 'ยา A เม็ด 20 มก. (บริษัท ข)', 'ag.r3': 'ยา A ยาน้ำสำหรับรับประทาน (บริษัท ค)',
    'ag.r4': 'ยา A เม็ดเคลือบฟิล์ม 10 มก. (บริษัท ง)', 'ag.r5': 'ยา A แคปซูล 5 มก. (บริษัท จ)',
    'ag.s1': 'ขึ้นทะเบียนแล้ว', 'ag.s2': 'ขึ้นทะเบียนแล้ว', 'ag.s3': 'อยู่ระหว่างยื่นคำขอ', 'ag.s4': 'ขึ้นทะเบียนแล้ว', 'ag.s5': 'ไม่พบรายการ',
    'ag.ev': 'ทะเบียน 20 พ.ย. 2569',
    'get.h2': 'เริ่มใช้ Market Window',
    'get.sub': 'ใช้ได้สาธารณะ นำกุญแจของคุณมาเอง บนข้อมูลเปิด ทั้งไทยและอังกฤษ',
    'un.h': 'เหตุใดระบบจึงแสดงคำเตือน',
    'un.p': 'ตัวติดตั้งรุ่นแรกยังไม่ได้ลงนามรหัส คำเตือนหมายความว่าระบบระบุผู้เผยแพร่ไม่ได้ ไม่ได้หมายความว่าไฟล์ไม่ปลอดภัย ก่อนเปิดใช้ ให้เทียบค่า SHA-256 ในหน้ารุ่นที่เผยแพร่',
    'un.mac': 'macOS', 'un.macs': 'Privacy & Security แล้วเลือก Open Anyway',
    'un.win': 'Windows', 'un.wins': 'More info แล้วเลือก Run anyway',
    'ev.h2': 'สิ่งที่วัดได้แล้ว',
    'ev.s2': 'ผ่าน', 'ev.s3': 'ไม่ผ่าน', 'ev.s4': 'รอผล',
    'ev.t2': 'H1: +20.37 จุดเปอร์เซ็นต์ เทียบกับฐานที่ใช้เฉพาะป้ายกำกับ',
    'ev.t3': 'H2 ไม่ผ่าน',
    'ev.t4': 'Track A ล็อกผลเมื่อ 27 พ.ย. 2026 ยังรอผลลัพธ์',
    'ev.fine': 'ยังไม่ได้ศึกษากับผู้ใช้',
    'ev.more': 'นิยามและข้อจำกัด',
    'ev.d1': 'ลงทะเบียนไว้เมื่อทบทวนหนึ่งในห้า: recall 66.85% precision 26.62% Recall คือสัดส่วนรายการเกี่ยวข้องที่พบ Precision คือสัดส่วนรายการที่ทบทวนแล้วเกี่ยวข้องจริง',
    'ev.d2': 'ไม่อ้างว่าช่วยประหยัดเวลาหรือเกิดประโยชน์ต่อผู้ใช้',
    'foot.disc': 'ใช้สนับสนุนการตัดสินใจเท่านั้น ที่ปรึกษากฎหมายที่มีคุณสมบัติเป็นผู้ตัดสินเรื่องเสรีภาพในการดำเนินการ (FTO)',
    'foot.note': 'ต้นแบบ ข้อมูลตัวอย่างมีป้ายกำกับ ปุ่มดาวน์โหลดชี้ไปยังที่เก็บสาธารณะก่อน'
  };
  var EN_EXTRA = {
    'bud.p1': 'Ranked by model score', 'bud.p2': 'Reviewing the top 130 of 651', 'bud.p3': 'Reviewed 130 of 651',
    'ag.resume': 'Resume', 'ag.done': 'Draft complete. Not yet verified.', 'ag.paused': 'Paused', 'ag.working': 'Agent is filling the table', 'ag.pause': 'Pause',
    'ag.r1': 'Drug A 10 mg tablet (Company A)', 'ag.r2': 'Drug A 20 mg tablet (Company B)', 'ag.r3': 'Drug A oral solution (Company C)',
    'ag.r4': 'Drug A 10 mg film-coated tablet (Company D)', 'ag.r5': 'Drug A 5 mg capsule (Company E)',
    'ag.s1': 'Registered', 'ag.s2': 'Registered', 'ag.s3': 'Application pending', 'ag.s4': 'Registered', 'ag.s5': 'No record found',
    'ag.ev': 'Register, 20 Nov 2026', 'bud.p0': 'Candidates, unranked'
  };
  var TH_UI = { theme: 'ธีม', light: 'ธีมสว่าง', dark: 'ธีมมืด', language: 'ภาษา', main: 'เมนูหลัก', shotAlt: 'แอป Market Window บนแฟ้มข้อมูลตัวอย่าง การ์ดช่วงเวลาเปิดตลาดแสดงวันสุดท้ายที่พยากรณ์รองรับ 30 เดือนที่ไม่มีการพยากรณ์ และเป้าหมายเปิดตลาดของทีม' };
  var EN_UI = { theme: 'Theme', light: 'Light theme', dark: 'Dark theme', language: 'Language', main: 'Main', shotAlt: 'The Market Window app on a sample dossier. The launch window card shows the last supported forecast date, 30 months with no forecast, and the team launch target.' };
  var lang = 'en', EN = {};
  $$('[data-i18n]').forEach(function (el) { el.dataset.en = el.textContent; EN[el.dataset.i18n] = el.textContent; });
  Object.keys(EN_EXTRA).forEach(function (k) { if (!(k in EN)) EN[k] = EN_EXTRA[k]; });
  function t(k) { return lang === 'th' ? (k in TH ? TH[k] : (EN[k] || k)) : (EN[k] || k); }
  function setLang(l, silent) {
    lang = l; root.lang = l;
    $$('[data-i18n]').forEach(function (el) { el.textContent = l === 'th' && el.dataset.i18n in TH ? TH[el.dataset.i18n] : el.dataset.en; });
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === l)); });
    var tr = $('#inst-svg');
    if (tr) tr.setAttribute('aria-label', l === 'th'
      ? 'เส้นเวลาปี 2026 ถึง 2032 หลักฐานรองรับการพยากรณ์ถึงมีนาคม 2029 เป้าหมายเปิดตัวคือกันยายน 2031 ช่วง 30 เดือนระหว่างสองวันที่วาดเป็นแถบลายทแยง'
      : 'Timeline from 2026 to 2032. Evidence supports the forecast until March 2029. The target launch is September 2031. The 30 months between them are drawn as a hatched gap.');
    var g = $('#field-slot');
    if (g) g.setAttribute('aria-label', l === 'th' ? 'ภาพประกอบ: ยา 651 รายการวาดเป็นรอยดินสอ จัดอันดับตามคะแนน และทบทวน 130 อันดับแรก' : 'Illustration: 651 drugs drawn as pencil marks, ranked by score, with the top 130 reviewed.');
    var ui = l === 'th' ? TH_UI : EN_UI;
    $('#theme-seg').setAttribute('aria-label', ui.theme);
    $$('#theme-seg button').forEach(function (b) { b.setAttribute('aria-label', ui[b.dataset.theme]); });
    $('.lang').setAttribute('aria-label', ui.language); $('.topnav').setAttribute('aria-label', ui.main);
    var im = $('#shot-img'); if (im) im.setAttribute('alt', ui.shotAlt);
    try { localStorage.setItem('mw-lang', l); } catch (e) {}
    shotRefresh();
    if (!silent) { playAgent(true); updateBudget(true); buildCatch(); }
  }

  /* ---------- theme: follows the system until the person picks one, as in the app ---------- */
  var mqDark = window.matchMedia('(prefers-color-scheme: dark)');
  function theme() { return root.dataset.theme === 'dark' || root.dataset.theme === 'light' ? root.dataset.theme : (mqDark.matches ? 'dark' : 'light'); }
  var PAL = {};
  function readPal() {
    var cs = getComputedStyle(root);
    ['--muted', '--ink-2', '--bar', '--green', '--amber', '--head', '--link'].forEach(function (n) {
      var v = cs.getPropertyValue(n).trim(), m = /^#([0-9a-f]{6})$/i.exec(v), x = m ? parseInt(m[1], 16) : 0;
      PAL[n] = [x >> 16, (x >> 8) & 255, x & 255];
    });
  }
  function rgba(n, a) { var c = PAL[n]; return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }
  function themeChanged() {
    $$('#theme-seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.theme === theme())); });
    var tc = $$('meta[name="theme-color"]'); if (root.dataset.theme) { tc.forEach(function (m) { m.removeAttribute('media'); m.content = theme() === 'dark' ? '#08111f' : '#0b2545'; }); }
    readPal(); F.dirty = true; if (F.vis && F.w) drawField(performance.now());
    shotRefresh();
  }
  $$('#theme-seg button').forEach(function (b) {
    b.addEventListener('click', function () {
      root.dataset.theme = b.dataset.theme;
      try { localStorage.setItem('mw-theme', b.dataset.theme); } catch (e) {}
      themeChanged();
    });
  });
  if (mqDark.addEventListener) mqDark.addEventListener('change', function () { if (!root.dataset.theme) themeChanged(); });
  readPal();

  /* ---------- OS detection for the primary download button ---------- */
  (function () {
    var ua = navigator.userAgent || '', mac = /Mac/.test(ua) && !/iPhone|iPad/.test(ua);
    var b = $('#cta-main');
    if (mac && b) { b.dataset.os = 'mac'; var s = b.querySelector('span'); s.dataset.i18n = 'cta.mac'; s.textContent = 'Download for macOS'; b.querySelector('use').setAttribute('href', '#i-apple'); }
  })();

  /* =====================================================================
     Sketch engine: wobbly pen paths as SVG path strings (own code, no library).
     Every path is drawn in with stroke-dashoffset (pathLength 1).
     ===================================================================== */
  function rng(seed) { var s = seed >>> 0; return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }
  function f(n) { return Math.round(n * 10) / 10; }
  function sm(p) {
    var s = 'M' + f(p[0][0]) + ' ' + f(p[0][1]);
    for (var i = 1; i < p.length - 1; i++) s += 'Q' + f(p[i][0]) + ' ' + f(p[i][1]) + ' ' + f((p[i][0] + p[i + 1][0]) / 2) + ' ' + f((p[i][1] + p[i + 1][1]) / 2);
    var l = p[p.length - 1]; return s + 'L' + f(l[0]) + ' ' + f(l[1]);
  }
  function line(r, x1, y1, x2, y2, j) {
    j = j == null ? 1.1 : j;
    var dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, n = Math.max(2, Math.round(L / 36)), bow = (r() - .5) * Math.min(L * .022, 3.4), p = [], i;
    for (i = 0; i <= n; i++) {
      var tt = i / n, b = Math.sin(Math.PI * tt) * bow + (i && i < n ? (r() - .5) * j * .8 : 0);
      var ex = (i === 0 || i === n) ? (r() - .5) * j * 2 : 0, ey = (i === 0 || i === n) ? (r() - .5) * j * 2 : 0;
      p.push([x1 + dx * tt + nx * b + ex, y1 + dy * tt + ny * b + ey]);
    }
    return sm(p);
  }
  function ell(r, cx, cy, rx, ry, turns) {
    turns = turns || 1.1; var n = Math.round(22 * turns), a0 = r() * 6.2832, p = [], i;
    for (i = 0; i <= n; i++) { var tt = i / n, a = a0 + tt * turns * 6.2832, k = 1 + .045 * Math.sin(a * 2 + a0) + tt * .07 - .03 + (r() - .5) * .025; p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    return sm(p);
  }
  function rect(r, x, y, w, h, j, o) {
    o = o == null ? 3 : o; j = j == null ? 1 : j;
    return line(r, x - o, y, x + w + o, y, j) + line(r, x + w, y - o, x + w, y + h + o, j) + line(r, x + w + o, y + h, x - o, y + h, j) + line(r, x, y + h + o, x, y - o, j);
  }
  function hatch(r, x, y, w, h, gap, j) {
    var out = [], k, u0, u1;
    for (k = -h; k < w; k += gap) {
      u0 = Math.max(0, -k); u1 = Math.min(h, w - k);
      if (u1 - u0 < 3) continue;
      out.push(line(r, x + k + u0, y + h - u0, x + k + u1, y + h - u1, j == null ? .8 : j));
    }
    return out;
  }
  function flipY(d, m) { return d.replace(/([ML Q])?(-?[\d.]+) (-?[\d.]+)/g, function (a, c, x, y) { return (c || '') + x + ' ' + f(m - parseFloat(y)); }); }
  function zig(r, x, y, w, h, step) {
    var p = [], i = 0, up = false, cx = x;
    p.push([x, y + h]);
    while (cx < x + w) {
      cx = Math.min(cx + step * (.7 + r() * .6), x + w);
      p.push([cx + (r() - .5) * 2, up ? y + h * (.88 + r() * .12) : y + h * (.0 + r() * .12)]); up = !up; i++;
    }
    var s = 'M' + f(p[0][0]) + ' ' + f(p[0][1]);
    for (i = 1; i < p.length; i++) s += 'L' + f(p[i][0]) + ' ' + f(p[i][1]);
    return s;
  }
  function squig(r, x, y, w, amp) {
    var p = [], cx = x, i = 0;
    while (cx < x + w) { p.push([cx, y + (r() - .5) * amp * 2 + Math.sin(i * 1.7) * amp * .5]); cx += 4 + r() * 5; i++; }
    p.push([x + w, y + (r() - .5) * amp]);
    return sm(p);
  }
  function arrowHead(r, x, y, ang, len) {
    var a1 = ang + 2.62, a2 = ang - 2.62;
    return line(r, x, y, x + Math.cos(a1) * len, y + Math.sin(a1) * len, .5) + line(r, x, y, x + Math.cos(a2) * len, y + Math.sin(a2) * len, .5);
  }
  function P(d, o) {
    o = o || {};
    return '<path class="ink ' + (o.c || '') + '" d="' + d + '" pathLength="1" stroke-width="' + (o.w || 1.6) + '"' +
      (o.so ? ' stroke-opacity="' + o.so + '"' : '') + ' style="color:' + (o.col || 'currentColor') + ';--dl:' + f((o.dl || 0)) + 's;--du:' + Math.round(o.du || 600) + 'ms"/>';
  }
  function setSvg(svg, w, h, inner) {
    svg.setAttribute('viewBox', '0 0 ' + f(w) + ' ' + f(h)); svg.setAttribute('width', f(w)); svg.setAttribute('height', f(h)); svg.innerHTML = inner;
  }

  /* ---------- plays: instrument, catch card, agent window, ledger ---------- */
  function playOnce(el) { el.classList.add('is-play'); }
  function replay(el) {
    el.classList.remove('is-play', 'nodraw'); void el.offsetWidth;
    if (el.id === 'catch-card') buildCatch();
    if (el.id === 'wcard') { buildInstrument(); gapCounter(); }
    el.classList.add('is-play');
  }
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (ents) {
    ents.forEach(function (e) {
      var el = e.target;
      if (el.id === 'wcard') { el.classList.toggle('is-off', !e.isIntersecting); return; }
      if (el.id === 'agent-card') el.classList.toggle('is-off', !e.isIntersecting);
      if (e.isIntersecting && !el.classList.contains('is-play')) { playOnce(el); if (el.id === 'agent-card') playAgent(); }
    });
  }, { threshold: 0.25 }) : null;

  /* gap months counter, synced to the pencil that hatches the gap (3.0 s, 1.2 s long) */
  function gapCounter() {
    var n = $('#gap-n'); if (!n) return;
    if (reduced()) { n.textContent = '30'; return; }
    n.textContent = '0';
    var start = performance.now() + 3000, dur = 1200;
    (function tick(now) {
      var p = clamp((now - start) / dur), v = Math.round(30 * (1 - Math.pow(1 - p, 3)));
      n.textContent = String(v);
      if (p < 1) requestAnimationFrame(tick);
    })(performance.now());
  }

  /* =====================================================================
     1. Hero instrument: the evidence line drawn across the viewport
     ===================================================================== */
  var inst = $('#wcard'), draw = $('#inst-draw'), isvg = $('#inst-svg');
  var X32 = 32 / 66, X62 = 62 / 66, lastW = 0;
  function buildInstrument() {
    if (!draw || !isvg) return;
    var W = draw.clientWidth; if (W < 50) return; lastW = W;
    var sm_ = W < 700, g = {
      leader: sm_ ? 88 : 100, barTop: sm_ ? 128 : 146, barH: sm_ ? 46 : 64
    };
    g.axis = g.barTop + g.barH + (sm_ ? 24 : 30); g.dim = g.axis + (sm_ ? 52 : 60); g.H = g.dim + (sm_ ? 92 : 168);
    draw.style.setProperty('--ih', g.H + 'px'); draw.style.setProperty('--yt', (g.axis + 12) + 'px');
    var r = rng(11), r2 = rng(97), x32 = W * X32, x62 = W * X62, o = '', i, s = 0.8;
    var sky = 'var(--pen-ev)', amb = 'var(--pen-gap)', hat = 'var(--pen-hatch)', pen = 'var(--pen)';
    // axis and month ticks
    o += P(line(r, -4, g.axis, W + 4, g.axis, 1.4), { col: pen, w: 1.8, dl: .1 * s, du: 900 });
    for (i = 0; i <= 66; i++) {
      var x = W * i / 66, yr = (i % 12 === 6), len = yr ? (sm_ ? 12 : 18) : (i % 3 === 0 ? (sm_ ? 6 : 9) : (sm_ ? 3 : 5));
      o += P(line(r, x, g.axis, x + (r() - .5) * 1.2, g.axis - len, .5), { col: pen, w: yr ? 1.6 : 1.1, so: yr ? 1 : .7, dl: (.3 + i * .014) * s, du: 220 });
    }
    // evidence: outline then pen shading, left to right
    o += P(rect(r, 0, g.barTop, x32, g.barH, 1, 3), { col: sky, w: 2, dl: .7 * s, du: 800 });
    var ev1 = hatch(r, 2, g.barTop + 2, x32 - 4, g.barH - 4, sm_ ? 5 : 7, 1), ev2 = hatch(r2, 2, g.barTop + 2, x32 - 4, g.barH - 4, sm_ ? 9 : 13, 1.2);
    ev1.forEach(function (dd, k) { o += P(flipY(dd, g.barTop * 2 + g.barH), { col: sky, w: 1.5, so: .8, dl: (1.0 + k * .014) * s, du: 420 }); });
    ev2.forEach(function (dd, k) { o += P(dd, { col: sky, w: 1, so: .4, dl: (1.6 + k * .02) * s, du: 420 }); });
    // end of evidence: leader, diamond, circled
    o += P(line(r, x32, g.leader, x32, g.barTop - 8, .8), { col: pen, w: 1.5, dl: 2.2 * s, du: 500 });
    var dm = sm_ ? 5 : 7;
    o += P(line(r, x32, g.barTop - 8 - dm, x32 + dm, g.barTop - 8, .4) + line(r, x32 + dm, g.barTop - 8, x32, g.barTop - 8 + dm, .4) + line(r, x32, g.barTop - 8 + dm, x32 - dm, g.barTop - 8, .4) + line(r, x32 - dm, g.barTop - 8, x32, g.barTop - 8 - dm, .4), { col: sky, w: 1.6, dl: 2.5 * s, du: 400 });
    o += P(ell(r, x32, g.barTop + g.barH / 2, g.barH * .5, g.barH * .78, 1.12), { col: pen, w: 1.7, dl: 2.7 * s, du: 800 });
    // the gap: paper tint (as the app's hatched span), amber outline, two drafts of hatching, dimension line
    o += '<rect class="gfill" x="' + f(x32) + '" y="' + g.barTop + '" width="' + f(x62 - x32) + '" height="' + g.barH + '"/>';
    o += P(rect(r, x32, g.barTop, x62 - x32, g.barH, 1, 3), { col: amb, w: 1.8, dl: 3.0 * s, du: 900 });
    var ha = hatch(r, x32 + 1, g.barTop + 1, x62 - x32 - 2, g.barH - 2, sm_ ? 7 : 10, .9), hb = hatch(r2, x32 + 1, g.barTop + 1, x62 - x32 - 2, g.barH - 2, sm_ ? 7 : 10, 1.2);
    ha.forEach(function (d, k) { o += P(d, { c: 'hatch-a', col: hat, w: 1.3, so: .85, dl: (3.1 + k * .03) * s, du: 360 }); });
    hb.forEach(function (d, k) { o += P(d, { c: 'hatch-b', col: hat, w: 1.3, so: .85, dl: (3.1 + k * .03) * s, du: 360 }); });
    var ty = g.dim, cap = sm_ ? 8 : 12;
    o += P(line(r, x32 + 2, ty, x62 - 2, ty, 1), { col: amb, w: 1.8, dl: 4.0 * s, du: 800 });
    o += P(line(r, x32, ty - cap, x32, ty + cap, .6) + line(r, x62, ty - cap, x62, ty + cap, .6), { col: amb, w: 1.8, dl: 4.0 * s, du: 300 });
    o += P(arrowHead(r, x32 + 1, ty, 0, sm_ ? 9 : 13) + arrowHead(r, x62 - 1, ty, Math.PI, sm_ ? 9 : 13), { col: amb, w: 1.8, dl: 4.6 * s, du: 300 });
    // launch: a flag on a pole
    var pl = sm_ ? 18 : 30, fh = sm_ ? 12 : 20;
    o += P(line(r, x62, g.leader - 4, x62, g.axis + 8, .8), { col: amb, w: 2, dl: 4.7 * s, du: 700 });
    o += P(line(r, x62 + 1, g.leader - 2, x62 + pl, g.leader + fh / 2 - 2, .5) + line(r, x62 + pl, g.leader + fh / 2 - 2, x62 + 1, g.leader + fh - 2, .5), { col: amb, w: 1.8, dl: 5.2 * s, du: 400 });
    o += P(line(r, x62 + 2, g.leader + 3, x62 + pl * .55, g.leader + fh / 2 - 1, .4) + line(r, x62 + 2, g.leader + 8, x62 + pl * .55, g.leader + fh / 2 + 2, .4), { col: amb, w: 1.2, dl: 5.5 * s, du: 300 });
    setSvg(isvg, W, g.H, o);
  }
  if (inst) {
    var rz;
    if ('ResizeObserver' in window) {
      rz = new ResizeObserver(function () {
        var w = draw.clientWidth; if (Math.abs(w - lastW) < 2) return;
        if (inst.classList.contains('is-play')) inst.classList.add('nodraw');
        buildInstrument();
      });
      rz.observe(draw);
    }
  }

  /* =====================================================================
     2. The 651-drug field, drawn as pencil marks, scrubbed by scroll
     ===================================================================== */
  var cv = $('#fx-rev'), slot = $('#field-slot'), stage = $('.budget-stage'), wrap = $('.budget-wrap');
  var N = 651, COLS = 31, FROWS = 21, QUEUE = 130;
  var F = { dots: [], variants: [], hatchV: [], k: 0, r: 0, t0: 0, bT: 0, run: false, vis: false, w: 0, h: 0, dpr: 1, mx: 0, my: 0, pitch: 20, last: 0 };
  (function seedField() {
    if (!cv) return;
    var rr = rng(2026), perm = [], i, hit = {};
    for (i = 0; i < N; i++) perm.push(i);
    for (i = N - 1; i > 0; i--) { var j = Math.floor(rr() * (i + 1)), tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp; }
    // invented outcomes: 35 relevant inside the queue, 17 outside (about 27% precision, 67% recall; illustration only)
    var ins = [], outs = [];
    for (i = 0; i < QUEUE; i++) ins.push([rr() * (1 + i / 70), i]);
    for (i = QUEUE; i < N; i++) outs.push([rr() * (1 + (i - QUEUE) / 90), i]);
    ins.sort(function (a, b) { return a[0] - b[0]; }).slice(0, 35).forEach(function (e) { hit[e[1]] = 1; });
    outs.sort(function (a, b) { return a[0] - b[0]; }).slice(0, 17).forEach(function (e) { hit[e[1]] = 1; });
    for (i = 0; i < N; i++) {
      F.dots.push({ rk: perm[i], hit: !!hit[perm[i]], hx: rr(), hy: rr(), z: .55 + rr() * .45, ph: rr() * 6.28, dl: rr(), bu: (rr() - .5) * 90, px: 0, py: 0 });
    }
    // unit-circle pencil variants (open loops) and chord hatching, redrawn in turn so the marks boil
    var vr = rng(5), v, a, p;
    for (v = 0; v < 4; v++) {
      var path = new Path2D(), a0 = vr() * 6.28, n = 17; p = [];
      for (i = 0; i <= n; i++) { a = a0 + i / n * 6.9; var k = 1 + .09 * Math.sin(a * 2 + v) + i / n * .12 - .05 + (vr() - .5) * .06; p.push([Math.cos(a) * k, Math.sin(a) * k]); }
      path.moveTo(p[0][0], p[0][1]);
      for (i = 1; i < p.length - 1; i++) path.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
      path.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
      F.variants.push(path);
      var hp = new Path2D(), m;
      for (m = -2; m <= 2; m++) { var yy = m * .36 + (vr() - .5) * .08, xx = Math.sqrt(Math.max(0, 1 - yy * yy)) * .82; hp.moveTo(-xx + (vr() - .5) * .1, yy + .32); hp.lineTo(xx + (vr() - .5) * .1, yy - .32); }
      F.hatchV.push(hp);
    }
    var bp = rng(9); F.brk = [];
    for (i = 0; i < 12; i++) F.brk.push([(bp() - .5) * 1.6, (bp() - .5) * 1.6]);
  })();
  function fieldGeom() {
    if (!cv) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    F.w = w; F.h = h; F.dpr = dpr;
    var cr = cv.getBoundingClientRect(), sr = slot.getBoundingClientRect();
    var sw = sr.width, sh = sr.height, pitch = Math.min(sw / COLS, sh / FROWS);
    var kr = $('.budget-copy').getBoundingClientRect(); F.cx0 = kr.left - cr.left - 16; F.cx1 = kr.right - cr.left + 16; F.cy0 = kr.top - cr.top - 12; F.cy1 = kr.bottom - cr.top + 12;
    F.pitch = pitch; F.mx = sr.left - cr.left + (sw - pitch * COLS) / 2; F.my = sr.top - cr.top + (sh - pitch * FROWS) / 2;
  }
  if (cv && 'ResizeObserver' in window) { var fro = new ResizeObserver(function () { if (!F.vis) return; fieldGeom(); if (F.w) drawField(performance.now()); }); fro.observe(stage); fro.observe(slot); fro.observe($('.budget-copy')); }
  var ease3 = function (x) { return 1 - Math.pow(1 - x, 3); };
  function drawField(now) {
    if (!cv || !F.w) return;
    var c = cv.getContext('2d'), dpr = F.dpr, tm = reduced() ? 0 : now / 1000, fr = Math.floor(tm * 7);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    c.lineCap = 'round'; c.lineJoin = 'round';
    var k = F.k, rev = Math.round(F.r * QUEUE), done = F.r >= 1, pitch = F.pitch, rad = pitch * .36, i, dt;
    var fin = done ? clamp(F.bT / 900) : 0;
    // streaks while dots are in flight
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.beginPath(); var streak = false;
    for (i = 0; i < N; i++) {
      dt = F.dots[i];
      var col = dt.rk % COLS, row = Math.floor(dt.rk / COLS), tx = F.mx + (col + .5) * pitch, ty = F.my + (row + .5) * pitch;
      var sx = dt.hx * F.w + Math.sin(tm * .35 + dt.ph) * 14 * dt.z, sy = dt.hy * F.h + Math.cos(tm * .28 + dt.ph * 1.3) * 12 * dt.z;
      var e = ease3(clamp(k * 1.55 - dt.dl * .55)), arc = Math.sin(Math.PI * e) * dt.bu;
      var x = sx + (tx - sx) * e, y = sy + (ty - sy) * e + arc;
      if (e > .02 && e < .985 && !reduced()) { c.moveTo(dt.px || x, dt.py || y); c.lineTo(x, y); streak = true; }
      dt.cx = x; dt.cy = y; dt.e = e; dt.px = x; dt.py = y;
    }
    if (streak) { c.strokeStyle = rgba('--muted', .3); c.lineWidth = 1; c.stroke(); }
    for (i = 0; i < N; i++) {
      dt = F.dots[i];
      var inQ = dt.rk < QUEUE, seen = dt.rk < rev, sc = rad * (dt.e < 1 ? (.55 + dt.z * .6) : 1), v = (i + fr) & 3;
      var under = dt.e < 1 && dt.cx > F.cx0 && dt.cx < F.cx1 && dt.cy > F.cy0 && dt.cy < F.cy1, fa = under ? .22 : 1;
      var sty = rgba('--muted', (.34 + .30 * dt.z) * fa), lw = 1.2;
      if (k >= .98 && !done && rev === 0) sty = rgba('--muted', .7);
      if (rev > 0 || done) sty = inQ ? rgba('--muted', .55) : rgba('--muted', .3);
      c.setTransform(dpr * sc, 0, 0, dpr * sc, dt.cx * dpr, dt.cy * dpr);
      if (seen) {
        var hitIn = dt.hit;
        c.strokeStyle = hitIn ? rgba('--green', 1) : rgba('--bar', 1); c.lineWidth = (hitIn ? 1.8 : 1.5) / sc; c.stroke(F.variants[v]);
        c.lineWidth = (hitIn ? 1.4 : 1) / sc; c.globalAlpha = hitIn ? .95 : .7; c.stroke(F.hatchV[(v + 1) & 3]); if (hitIn) c.stroke(F.hatchV[(v + 2) & 3]); c.globalAlpha = 1;
      } else {
        c.strokeStyle = sty; c.lineWidth = lw / sc; c.stroke(F.variants[v]);
      }
      if (done && !inQ && dt.hit) {
        var pulse = .55 + .45 * Math.sin(tm * 2.2 + i), a = clamp(F.bT / 500 - .3);
        c.strokeStyle = rgba('--amber', a * (.75 + .25 * pulse)); c.lineWidth = 1.9 / sc; c.stroke(F.variants[(v + 2) & 3]);
        c.setTransform(dpr * sc * 1.5, 0, 0, dpr * sc * 1.5, dt.cx * dpr, dt.cy * dpr); c.lineWidth = 1.4 / sc / 1.5; c.stroke(F.variants[(v + 1) & 3]);
      }
    }
    // the pen line that sweeps down the queue
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (rev > 0 && !done) {
      var sy2 = F.my + (rev / COLS) * pitch;
      c.strokeStyle = rgba('--link', .8); c.lineWidth = 1.5; c.beginPath(); c.moveTo(F.mx - pitch * .6, sy2);
      for (var q = 1; q <= 24; q++) c.lineTo(F.mx - pitch * .6 + (pitch * (COLS + 1.2)) * q / 24, sy2 + Math.sin(q * 1.3 + fr) * 1.1);
      c.stroke();
    }
    // the bracket round the queue, drawn once the review is complete
    if (done) {
      var full = Math.floor(QUEUE / COLS), part = QUEUE - full * COLS, m = pitch * .62, x0 = F.mx - m, x1 = F.mx + COLS * pitch + m, y0 = F.my - m, yA = F.my + full * pitch, yB = yA + pitch;
      var pts = [[x0, y0], [x1, y0], [x1, yA], [F.mx + part * pitch + m * .4, yA], [F.mx + part * pitch + m * .4, yB + m * .3], [x0, yB + m * .3], [x0, y0 - 2]];
      var tot = 0, seg = []; for (i = 1; i < pts.length; i++) { var sl = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(sl); tot += sl; }
      var upto = tot * ease3(fin), acc = 0;
      c.strokeStyle = rgba('--head', 1); c.lineWidth = 2; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
      for (i = 1; i < pts.length; i++) {
        var br = F.brk[i % 12], rem = upto - acc; if (rem <= 0) break;
        var kk = Math.min(1, rem / seg[i - 1]), px = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * kk, py = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * kk;
        c.quadraticCurveTo((pts[i - 1][0] + px) / 2 + br[0] * 2, (pts[i - 1][1] + py) / 2 + br[1] * 2, px, py); acc += seg[i - 1];
      }
      c.stroke();
    }
  }
  function frame(now) {
    F.raf = 0;
    if (!F.vis) return;
    var dtm = F.last ? Math.min(now - F.last, 100) : 16; F.last = now;
    F.bT = F.r >= 1 ? F.bT + dtm : 0;
    /* settled states only need a redraw when the pencil re-boils (7 per second) or something moves */
    var fr = Math.floor(now / 1000 * 7), need = F.dirty || F.k < .98 || fr !== F.lastFr || (F.r >= 1 && F.bT < 1400);
    if (need) { F.dirty = false; F.lastFr = fr; drawField(now); }
    if (!reduced()) F.raf = requestAnimationFrame(frame);
  }
  function kick() { if (!F.raf) { F.last = 0; F.raf = requestAnimationFrame(frame); } }
  if (cv && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { F.vis = e[0].isIntersecting; if (F.vis) { fieldGeom(); F.dirty = true; kick(); } }, { rootMargin: '0px' }).observe(stage);
  } else if (cv) { F.vis = true; }

  /* ---------- budget scrub (scroll-linked) ---------- */
  var lastPhase = -1;
  function setBudget(k, r, p) {
    F.k = ease3(k); F.r = r; F.bT = r >= 1 ? F.bT : 0; F.dirty = true;
    var rev = Math.round(r * QUEUE), ph = r >= 1 ? 3 : r > 0 ? 2 : k > 0.02 ? 1 : 0;
    if (ph !== lastPhase) { $('#bud-phase').textContent = t('bud.p' + ph); $('#bud-phase').dataset.i18n = 'bud.p' + ph; lastPhase = ph; }
    $('#bud-reg').classList.toggle('on', r >= 1);
    $('#bud-hint').classList.toggle('gone', p > 0.05);
    if ((reduced() || !F.raf) && F.vis) { if (F.w) drawField(performance.now()); }
  }
  var stageTop = 0;
  function readStageTop() { stageTop = parseFloat(getComputedStyle(stage).top) || 0; }
  function updateBudget(force) {
    if (!cv) return;
    if (force) lastPhase = -1;
    if (reduced()) { if (F.vis) fieldGeom(); setBudget(1, 1, 1); F.bT = 1e6; if (F.vis) drawField(0); return; }
    var r = wrap.getBoundingClientRect(), total = r.height - stage.offsetHeight;
    var p = total > 0 ? clamp(-(r.top - stageTop) / total) : 1;
    setBudget(clamp((p - 0.06) / 0.42), clamp((p - 0.55) / 0.35), p);
  }

  /* ---------- camera: sheets and the product window settle as they arrive ---------- */
  var camEls = [$('#cc-stage'), $('#agent-card')], camLast = [-1, -1];
  function camera() {
    if (reduced()) return;
    var vh = window.innerHeight;
    camEls.forEach(function (el, i) {
      if (!el) return;
      var top = el.getBoundingClientRect().top, tt = clamp((top - vh * .4) / (vh * .6));
      tt = Math.round(tt * 100) / 100; if (tt !== camLast[i]) { el.style.setProperty('--t', String(tt)); camLast[i] = tt; }
    });
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () { ticking = false; updateBudget(); camera(); });
  }, { passive: true });
  var rzT = 0;
  window.addEventListener('resize', function () {
    readStageTop(); if (F.vis) fieldGeom(); updateBudget(true); camera();
    clearTimeout(rzT); rzT = setTimeout(function () { buildCatch(true); buildWindow(true); }, 150);
  });

  /* =====================================================================
     3. Wrong formulation: marked up on a page of the source
     ===================================================================== */
  var ccStage = $('#cc-stage'), ccSvg = $('#cc-svg'), ccCard = $('#catch-card');
  function rects(el, sr, s) {
    return Array.prototype.slice.call(el.getClientRects()).map(function (q) { return { x: (q.left - sr.left) / s, y: (q.top - sr.top) / s, w: q.width / s, h: q.height / s }; });
  }
  var built = { cc: false, pw: false };
  function buildCatch(quiet) {
    if (!ccStage || !ccSvg || !built.cc) return;
    var W = ccStage.offsetWidth, H = ccStage.offsetHeight; if (W < 50) return;
    var sr = ccStage.getBoundingClientRect(), s = sr.width / W || 1, r = rng(31), o = '';
    var widest = function (a) { return a.reduce(function (m, q) { return !m || q.w > m.w ? q : m; }, null); }, ta = widest(rects($('#tok-a'), sr, s)), tb = widest(rects($('#tok-b'), sr, s)), chip = rects($('#cc-chip'), sr, s)[0], doc = rects($('#cc-doc'), sr, s)[0], lab = rects($('.cc-src .cc-k'), sr, s)[0], cv_ = rects($('.cc-src .cc-v'), sr, s);
    if (!ta || !tb || !chip || !doc) return;
    var ink = 'var(--pen-dim)', amb = 'var(--pen-gap)', left = doc.x + 36, right = doc.x + doc.w - 36, sm_ = W < 640;
    // unread lines of the page, pencilled in above and below the claim
    var y = chip.y + chip.h + 26, k = 0, lw = [.92, .74, .86, .6];
    while (y < lab.y - 22 && k < 4) { o += P(squig(r, left, y, (right - left) * lw[k % 4], 2.2), { col: ink, w: 1.3, so: .5, dl: (.4 + k * .2), du: 800 }); y += 26; k++; }
    var cvb = cv_[cv_.length - 1], by = cvb.y + cvb.h + 30; k = 0;
    while (by < doc.y + doc.h - 30 && k < 3) { o += P(squig(r, left, by, (right - left) * [.88, .7, .5][k], 2.2), { col: ink, w: 1.3, so: .5, dl: (.7 + k * .2), du: 800 }); by += 26; k++; }
    // marker pen under both words, then a loop round each
    var hl = function (q, dl) { return P('M' + f(q.x - 2) + ' ' + f(q.y + q.h * .55) + 'L' + f(q.x + q.w + 3) + ' ' + f(q.y + q.h * .5), { col: 'var(--pen-hatch)', w: q.h * .82, so: .5, dl: dl, du: 700 }); };
    o += hl(ta, 1.5) + hl(tb, 1.9);
    o += P(ell(r, ta.x + ta.w / 2, ta.y + ta.h / 2, ta.w / 2 + 9, ta.h / 2 + 6, 1.12), { col: amb, w: 2, dl: 1.7, du: 800 });
    o += P(ell(r, tb.x + tb.w / 2, tb.y + tb.h / 2, tb.w / 2 + 9, tb.h / 2 + 6, 1.12), { col: amb, w: 2, dl: 2.1, du: 900 });
    // arrow from the candidate to the source, and the not-equal sign
    var ax = ta.x + ta.w / 2, ay = ta.y + ta.h + 9, bx = tb.x + tb.w / 2, by2 = tb.y - 10, my = (ay + by2) / 2, pts = [], i;
    for (i = 0; i <= 14; i++) { var tt = i / 14, u = 1 - tt; pts.push([u * u * u * ax + 3 * u * u * tt * ax + 3 * u * tt * tt * bx + tt * tt * tt * bx + (r() - .5) * 1.4, u * u * u * ay + 3 * u * u * tt * my + 3 * u * tt * tt * my + tt * tt * tt * by2]); }
    o += P(sm(pts), { col: amb, w: 2, dl: 2.8, du: 900 });
    o += P(arrowHead(r, bx, by2, Math.PI / 2, 13), { col: amb, w: 2, dl: 3.6, du: 300 });
    var qx = (ax + bx) / 2, qy = my, zz = sm_ ? 11 : 16;
    o += P(line(r, qx - zz, qy - zz * .38, qx + zz, qy - zz * .38, .5) + line(r, qx - zz, qy + zz * .38, qx + zz, qy + zz * .38, .5) + line(r, qx - zz * .6, qy + zz * 1.1, qx + zz * .6, qy - zz * 1.1, .5), { col: amb, w: 2.6, dl: 3.7, du: 500 });
    o += P(line(r, tb.x - 2, tb.y + tb.h + 8, tb.x + tb.w + 2, tb.y + tb.h + 8, .7) + line(r, tb.x, tb.y + tb.h + 13, tb.x + tb.w, tb.y + tb.h + 13, .7), { col: amb, w: 1.6, dl: 3.9, du: 500 });
    setSvg(ccSvg, W, H, o);
    if (quiet && ccCard.classList.contains('is-play')) ccCard.classList.add('nodraw'); else ccCard.classList.remove('nodraw');
  }

  /* =====================================================================
     4. The app window: the app's own styles, pen annotations over it, filled by an agent
     ===================================================================== */
  var pwin = $('#agent-card'), pwSvg = $('#pw-svg'), pwLate = $('#pw-late'), body = $('#ag-body'), tw = $('.ag-tw'), pen = $('#ag-pen'), strip = $('.agent-strip');
  var SCHED = [];
  /* layout position of el inside host (immune to the tilt transform) */
  function offs(el, host) { var x = 0, y = 0, e = el; while (e && e !== host) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent; } return { x: x, y: y, w: el.offsetWidth, h: el.offsetHeight }; }
  function buildWindow(quiet, skipLate) {
    if (!pwin || !pwSvg || !built.pw) return;
    var W = pwin.offsetWidth, H = pwin.offsetHeight; if (W < 50) return;
    var r = rng(77), o = '', pen_ = 'var(--pen)', sr = offs(strip, pwin);
    // a second hand-drawn frame laid a little off the window, and the agent strip boxed by hand
    o += P(rect(r, -7, -6, W + 14, H + 12, 1.6, 6), { col: pen_, w: 1.6, so: .55, dl: 0, du: 1400 });
    o += P(rect(r, sr.x - 6, sr.y - 5, sr.w + 12, sr.h + 10, 1.1, 4), { col: pen_, w: 1.8, so: .9, dl: 1.1, du: 900 });
    setSvg(pwSvg, W, H, o);
    if (!skipLate) lateMarks(quiet);
    if (quiet && pwin.classList.contains('is-play')) pwin.classList.add('nodraw'); else pwin.classList.remove('nodraw');
  }
  /* once the draft is complete: a ring round the pending application and an underline under the status */
  function lateMarks(quiet) {
    if (!pwLate) return;
    if (!pwin.classList.contains('finished') || !built.pw) { pwLate.innerHTML = ''; return; }
    var W = pwin.offsetWidth, H = pwin.offsetHeight, r = rng(91), o = '', tg = body.children[2] && $('.tag', body.children[2]), du = quiet ? 1 : 800, dl = quiet ? 0 : .1;
    if (tg) { var q = offs(tg, pwin); o += P(ell(r, q.x + q.w / 2, q.y + q.h / 2, q.w / 2 + 12, q.h / 2 + 9, 1.12), { c: 'late', col: 'var(--pen)', w: 2, dl: dl, du: du }); }
    var rg = d.createRange(); rg.selectNodeContents(statusEl); var tr_ = rg.getBoundingClientRect(), sb = offs(statusEl, pwin), tx = Math.min(tr_.width, sb.w);
    o += P(line(r, sb.x, sb.y + sb.h + 2, sb.x + tx, sb.y + sb.h + 1, 1.2), { c: 'late', col: 'var(--pen)', w: 1.8, dl: quiet ? 0 : .5, du: quiet ? 1 : 600 });
    o += P(line(r, sb.x + 8, sb.y + sb.h + 6, sb.x + tx * .72, sb.y + sb.h + 5, 1), { c: 'late', col: 'var(--pen)', w: 1.2, so: .7, dl: quiet ? 0 : .8, du: quiet ? 1 : 450 });
    setSvg(pwLate, W, H, o);
  }

  /* ---------- agent fills a table ---------- */
  var pauseLbl = $('#ag-pause span'), nEl = $('#ag-n'), pauseBtn = $('#ag-pause'), statusEl = $('#ag-status');
  var ROWS = 5, timers = [], paused = false, runId = 0;
  var ICON = ['i-check', 'i-check', 'i-clock', 'i-check', 'i-x'], TONE = ['observed', 'observed', 'ambig', 'observed', 'none'];
  function tag(k, txt) { return '<span class="tag tag-' + TONE[k - 1] + ' tag-d"><svg class="icon" aria-hidden="true" focusable="false"><use href="#' + ICON[k - 1] + '"/></svg>' + txt + '</span>'; }
  function sk(w) { return '<span class="skel w' + w + '"></span>'; }
  function evHtml(k) { return '<span class="row-in"><span class="cite">[' + k + ']</span> <span class="ev">' + t('ag.ev') + '</span></span>'; }
  function rowHtml(i, state) {
    var k = i + 1;
    var prod = '<td>' + (state === 'skel' ? sk(3) : '<span data-ag="r' + k + '">' + t('ag.r' + k) + '</span>') + '</td>';
    var status = '<td>' + (state === 'skel' ? sk(2) : tag(k, t('ag.s' + k))) + '</td>';
    var ev = '<td>' + (state === 'skel' ? sk(1) : evHtml(k)) + '</td>';
    return prod + status + ev;
  }
  function buildAgentRows() {
    body.innerHTML = '';
    for (var i = 0; i < ROWS; i++) { var tr = d.createElement('tr'); tr.innerHTML = rowHtml(i, 'done'); body.appendChild(tr); }
    nEl.textContent = String(ROWS);
  }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function later(fn, ms, id) { timers.push(setTimeout(function () { if (id === runId) fn(); }, ms)); }
  function penTo(x, y, fast) { if (!pen) return; pen.style.transitionDuration = fast ? '.1s' : ''; pen.style.transform = 'translate(' + f(x) + 'px,' + f(y) + 'px)'; }
  function finish() {
    pwin.classList.remove('run', 'paused'); pwin.classList.add('finished');
    statusEl.textContent = t('ag.done'); statusEl.dataset.i18n = 'ag.done';
    pauseBtn.disabled = true; nEl.textContent = String(ROWS);
    buildWindow(true, true); lateMarks(reduced());
  }
  function playAgent(force) {
    runId++; var id = runId; clearTimers(); paused = false;
    pwin.classList.remove('paused', 'finished'); pauseBtn.disabled = false; if (pwLate) pwLate.innerHTML = '';
    pauseBtn.setAttribute('aria-pressed', 'false'); pauseLbl.textContent = t('ag.pause'); pauseLbl.dataset.i18n = 'ag.pause';
    statusEl.textContent = t('ag.working'); statusEl.dataset.i18n = 'ag.working';
    if (reduced()) { buildAgentRows(); finish(); buildWindow(true); return; }
    pwin.classList.add('run');
    body.innerHTML = ''; nEl.textContent = '0';
    for (var i = 0; i < ROWS; i++) { var tr = d.createElement('tr'); tr.innerHTML = rowHtml(i, 'skel'); body.appendChild(tr); }
    var at = 1000; SCHED = [];
    for (i = 0; i < ROWS; i++) { (function (ri, when) { later(function () { typeRow(ri, id); }, when, id); })(i, at); SCHED.push(at / 1000 + 1.2); at += (i === 2 ? 3200 : 1500); }
    pwin.classList.remove('nodraw'); buildWindow(false);
  }
  function typeRow(ri, id) {
    if (paused) { later(function () { typeRow(ri, id); }, 300, id); return; }
    var tr = body.children[ri]; if (!tr) return;
    var full = t('ag.s' + (ri + 1));
    tr.children[0].innerHTML = '<span data-ag="r' + (ri + 1) + '">' + t('ag.r' + (ri + 1)) + '</span>';
    tr.children[0].classList.add('row-in');
    tr.children[1].innerHTML = '<span class="typed" aria-hidden="true"></span><span class="caret" aria-hidden="true"></span><span class="sr">' + full + '</span>';
    tr.children[2].innerHTML = sk(1);
    var typed = $('.typed', tr), caret = $('.caret', tr), i = 0;
    var follow = function (fast) { var q = offs(caret, tw); penTo(q.x - 4, q.y - 22, fast); };
    follow(false);
    (function nextChar() {
      if (id !== runId) return;
      if (paused) { later(nextChar, 200, id); return; }
      i++; typed.textContent = Array.from(full).slice(0, i).join(''); follow(true);
      if (i < Array.from(full).length) { later(nextChar, 55, id); return; }
      tr.children[1].innerHTML = tag(ri + 1, full); tr.children[1].classList.add('row-in');
      tr.children[2].innerHTML = evHtml(ri + 1);
      nEl.textContent = String(ri + 1);
      if (ri === ROWS - 1) finish();
    })();
  }
  pauseBtn.addEventListener('click', function () {
    paused = !paused;
    pwin.classList.toggle('paused', paused);
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseLbl.dataset.i18n = paused ? 'ag.resume' : 'ag.pause'; pauseLbl.textContent = t(pauseLbl.dataset.i18n);
    statusEl.dataset.i18n = paused ? 'ag.paused' : 'ag.working'; statusEl.textContent = t(statusEl.dataset.i18n);
  });
  (function skeletonRows() { body.innerHTML = ''; for (var i = 0; i < ROWS; i++) { var tr = d.createElement('tr'); tr.innerHTML = rowHtml(i, 'skel'); body.appendChild(tr); } nEl.textContent = '0'; })();

  /* ---------- pen underlines under headings, and one rule ---------- */
  (function marks() {
    var q = rng(55), seen = ('IntersectionObserver' in window) ? new IntersectionObserver(function (e, ob) { e.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('is-seen'); ob.unobserve(x.target); } }); }, { threshold: .6 }) : null;
    $$('main h2').forEach(function (h) {
      if (h.closest('.hero')) return;
      var s = d.createElementNS(NS, 'svg'); s.setAttribute('class', 'h-ul'); s.setAttribute('viewBox', '0 0 260 14'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true');
      s.innerHTML = P(line(q, 2, 7, 258, 6, 1.6), { col: 'var(--pen)', w: 2, dl: .1, du: 700 }) + P(line(q, 14, 11, 214, 10, 1.4), { col: 'var(--pen)', w: 1.4, so: .7, dl: .55, du: 500 });
      h.insertAdjacentElement('afterend', s); if (seen) seen.observe(s); else s.classList.add('is-seen');
    });
    var ev = $('.evidence');
    if (ev) { var s2 = d.createElementNS(NS, 'svg'); s2.setAttribute('class', 'rule'); s2.setAttribute('viewBox', '0 0 640 8'); s2.setAttribute('preserveAspectRatio', 'none'); s2.setAttribute('aria-hidden', 'true');
      s2.innerHTML = P(line(q, 0, 4, 640, 4, 1.6), { col: 'currentColor', w: 1.4, dl: .1, du: 1100 }); ev.insertBefore(s2, ev.firstChild); if (seen) seen.observe(s2); else s2.classList.add('is-seen'); }
  })();

  /* ---------- the warning link opens its disclosure ---------- */
  function openUnsigned() { var u = $('#unsigned'); if (u) u.open = true; }
  $$('a[href="#unsigned"]').forEach(function (a) { a.addEventListener('click', openUnsigned); });
  if (location.hash === '#unsigned') openUnsigned();

  /* =====================================================================
     5. A screenshot of the built app, with pen annotations over it
     Rectangles are CSS pixels inside the screenshot, measured in the built app (fixture pack, launch target 1 Jul 2018).
     ===================================================================== */
  var shot = $('#shot'), shotImg = $('#shot-img'), shotSvg = $('#shot-svg'), mqNarrow = window.matchMedia('(max-width: 640px)'), shotKey = '', shotW = 0, shotReady = false;
  var SHOT = {
    d: { size: [1280, 780], en: { pill: [497.3, 399.2, 181.4, 28], gap: [554, 625.3, 341, 22] }, th: { pill: [496.4, 440.7, 183.2, 30], gap: [554, 676.5, 341, 22] } },
    m: { size: [390, 1100], en: { pill: [33, 539.7, 181.4, 28], gap: [177, 850, 180, 22] }, th: { pill: [33, 656.8, 183.2, 30], gap: [177, 968.3, 180, 22] } }
  };
  function buildShot() {
    if (!shotSvg) return;
    var bk = mqNarrow.matches ? 'm' : 'd', S = SHOT[bk], R = S[lang], r = rng(bk === 'm' ? 5 : 8), o = '', W = S.size[0], H = S.size[1];
    var k = W / (shot.clientWidth || W), pl = R.pill, gp = R.gap;
    o += P(ell(r, pl[0] + pl[2] / 2, pl[1] + pl[3] / 2, pl[2] / 2 + 16, pl[3] / 2 + 10, 1.12), { col: 'var(--pen)', w: 2.2 * k, dl: .2, du: 900 });
    o += P(rect(r, gp[0] - 6, gp[1] - 6, gp[2] + 12, gp[3] + 12, 1.2 * k, 5), { col: 'var(--pen)', w: 2.2 * k, dl: 1.1, du: 1000 });
    setSvg(shotSvg, W, H, o);
    if (shot.classList.contains('is-play')) shot.classList.add('nodraw');
  }
  function shotRefresh() {
    if (!shotImg) return;
    var bk = mqNarrow.matches ? 'm' : 'd', file = 'shots/app-' + (bk === 'm' ? 'mobile' : 'desktop') + '-' + lang + '-' + theme() + '.webp';
    if (shotImg.dataset.file !== file) { shotImg.dataset.file = file; shotImg.width = bk === 'm' ? 585 : 1920; shotImg.height = bk === 'm' ? 1650 : 1170; shotImg.src = file; }
    if (shotReady && shotKey !== bk + lang) { shotKey = bk + lang; buildShot(); }
  }
  if (shot && 'ResizeObserver' in window) new ResizeObserver(function () { if (!shotReady) return; var w = shot.clientWidth; if (Math.abs(w - shotW) < 2) return; shotW = w; buildShot(); }).observe(shot);
  if (shot && 'IntersectionObserver' in window) new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { shotReady = true; shotRefresh(); o.disconnect(); } }, { rootMargin: '1200px 0px' }).observe(shot);
  else shotReady = true;
  if (mqNarrow.addEventListener) mqNarrow.addEventListener('change', shotRefresh);

  /* ---------- replay buttons, language buttons and init ---------- */
  $$('[data-replay]').forEach(function (b) {
    b.addEventListener('click', function () {
      var el = d.getElementById(b.dataset.replay);
      if (el.id === 'agent-card') { el.classList.remove('is-play', 'nodraw'); void el.offsetWidth; playAgent(true); el.classList.add('is-play'); }
      else replay(el);
    });
  });
  $$('.lang button').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.lang !== lang) setLang(b.dataset.lang); }); });
  var q0 = /[?&]lang=(th|en)/.exec(location.search), stored = null;
  try { stored = localStorage.getItem('mw-lang'); } catch (e) {}
  var want = q0 ? q0[1] : (stored === 'th' ? 'th' : 'en');
  if (want === 'th') setLang('th', true);
  if (want === 'th' && d.fonts && d.fonts.load) {
    var revealed = false, reveal = function () { if (!revealed) { revealed = true; root.classList.remove('th-pending'); buildCatch(true); buildWindow(true); } };
    setTimeout(reveal, 1500);
    Promise.all([d.fonts.load('700 1em "Noto Sans Thai"', 'ก'), d.fonts.load('400 1em "Noto Sans Thai"', 'ก'), d.fonts.load('700 1em "Source Sans 3"', 'A'), d.fonts.load('400 1em "Source Sans 3"', 'A')]).then(reveal, reveal);
  } else root.classList.remove('th-pending');

  readPal(); themeChanged();
  buildInstrument();
  /* the two lower drawings are built when they come within one screen of the viewport, which keeps the first load light */
  if ('IntersectionObserver' in window && !reduced()) {
    [['cc', ccStage, buildCatch], ['pw', pwin, buildWindow]].forEach(function (a) {
      new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { built[a[0]] = true; a[2](); o.disconnect(); } }, { rootMargin: '900px 0px' }).observe(a[1]);
    });
  } else { built.cc = built.pw = true; buildCatch(); buildWindow(); }
  $$('[data-play]').forEach(function (el) {
    if (el.id === 'wcard') { playOnce(el); setTimeout(function () { el.classList.add('live'); }, reduced() ? 0 : 5800); gapCounter(); }
    if (io) io.observe(el); else playOnce(el);
  });
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { buildCatch(true); buildWindow(true); });
  requestAnimationFrame(function () { requestAnimationFrame(function () { readStageTop(); if (F.vis) fieldGeom(); updateBudget(true); camera(); }); });
  if (reduced()) { built.cc = built.pw = true; $$('[data-play]').forEach(playOnce); buildAgentRows(); finish(); buildCatch(true); buildWindow(true); }
  window.__mw = { ready: true, F: F, draw: drawField };
})();
