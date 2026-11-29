(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduced = function () { return mqReduce.matches; };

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
    'card.d1': 'หลักฐานสิ้นสุด', 'card.gap': 'ช่วงว่าง', 'card.d2': 'เป้าหมายเปิดตัว',
    'unit.months': 'เดือน',
    'card.cap': 'เมื่อหลักฐานสิ้นสุด การพยากรณ์ก็หยุด',
    'bud.h2': 'ทบทวนหนึ่งในห้า',
    'bud.p0': 'ผู้สมัครที่ยังไม่จัดอันดับ', 'bud.p1': 'จัดอันดับตามคะแนน', 'bud.p2': 'กำลังทบทวน 20 จาก 100',
    'bud.p3': 'ทบทวนครบ 20 จาก 100',
    'bud.l1': 'ทบทวนแล้ว', 'bud.l2': 'เกี่ยวข้อง พบ', 'bud.l3': 'เกี่ยวข้อง พลาด',
    'bud.reg': 'ผลที่ลงทะเบียนไว้', 'm.recall': 'Recall', 'm.prec': 'Precision',
    'bud.note': 'ภาพประกอบ ใช้ผู้สมัครสมมติ',
    'bud.hint': 'เลื่อนหน้าเพื่อดูการทบทวน',
    'cat.h2': 'จับสูตรตำรับที่ไม่ตรงกัน',
    'replay': 'เล่นซ้ำ',
    'cat.cand': 'ผลิตภัณฑ์ที่พิจารณา', 'cat.cand1': 'ยา A เคลือบฟิล์ม 10 มก.', 'cat.tablet': 'ยาเม็ด',
    'cat.src': 'ข้อความต้นทาง ตัวอย่างข้อถือสิทธิ', 'cat.src1': 'ตำรับยา A ที่เสถียร ในรูปแบบ', 'cat.solution': 'ยาน้ำสำหรับรับประทาน',
    'cat.src2': '',
    'cat.pill': 'สูตรตำรับต่างกัน ส่งให้ที่ปรึกษากฎหมายตรวจ',
    'ag.h2': 'ดูเอเจนต์เติมตาราง',
    'ag.sub': 'ทุกแถวเป็นร่างจนกว่าจะมีผู้ตรวจสอบ',
    'ag.working': 'เอเจนต์กำลังเติมตาราง', 'ag.pause': 'หยุดชั่วคราว', 'ag.resume': 'ทำต่อ', 'ag.done': 'ร่างเสร็จแล้ว ยังไม่ได้ตรวจสอบ',
    'ag.paused': 'หยุดชั่วคราว',
    'ag.cap': 'ผลิตภัณฑ์คู่แข่ง ข้อมูลตัวอย่างที่เอเจนต์เติม',
    'ag.c1': 'ผลิตภัณฑ์', 'ag.c2': 'สถานะ', 'ag.c3': 'หลักฐาน',
    'ag.r1': 'ยา A เม็ด 10 มก. (บริษัท ก)', 'ag.r2': 'ยา A เม็ด 20 มก. (บริษัท ข)', 'ag.r3': 'ยา A ยาน้ำสำหรับรับประทาน (บริษัท ค)',
    'ag.r4': 'ยา A เม็ดเคลือบฟิล์ม 10 มก. (บริษัท ง)', 'ag.r5': 'ยา A แคปซูล 5 มก. (บริษัท จ)',
    'ag.s1': 'ขึ้นทะเบียนแล้ว', 'ag.s2': 'ขึ้นทะเบียนแล้ว', 'ag.s3': 'อยู่ระหว่างยื่นคำขอ', 'ag.s4': 'ขึ้นทะเบียนแล้ว', 'ag.s5': 'ไม่พบรายการ',
    'ag.ev': 'ทะเบียน',
    'loop.cap': 'วิดีโอ 10 วินาที เรนเดอร์ด้วย HyperFrames ข้อมูลตัวอย่าง ข้อความในวิดีโอเป็นภาษาอังกฤษ',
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
    'foot.disc': 'เป็นเพียงเครื่องมือสนับสนุนการตัดสินใจ ที่ปรึกษากฎหมายที่มีคุณสมบัติเหมาะสมเป็นผู้กำหนดเสรีภาพในการดำเนินการ',
    'foot.note': 'ต้นแบบ ข้อมูลตัวอย่างมีป้ายกำกับ ปุ่มดาวน์โหลดชี้ไปยังที่เก็บสาธารณะก่อน'
  };
  var EN_EXTRA = {
    'bud.p1': 'Ranked by model score', 'bud.p2': 'Reviewing the top 20 of 100', 'bud.p3': 'Reviewed 20 of 100',
    'ag.resume': 'Resume', 'ag.done': 'Draft complete. Not yet verified.', 'ag.paused': 'Paused', 'ag.working': 'Agent is filling the table', 'ag.pause': 'Pause',
    'ag.r1': 'Drug A 10 mg tablet (Company A)', 'ag.r2': 'Drug A 20 mg tablet (Company B)', 'ag.r3': 'Drug A oral solution (Company C)',
    'ag.r4': 'Drug A 10 mg film-coated tablet (Company D)', 'ag.r5': 'Drug A 5 mg capsule (Company E)',
    'ag.s1': 'Registered', 'ag.s2': 'Registered', 'ag.s3': 'Application pending', 'ag.s4': 'Registered', 'ag.s5': 'No record found',
    'ag.ev': 'Register', 'bud.p0': 'Candidates, unranked'
  };
  var lang = 'en', EN = {};
  $$('[data-i18n]').forEach(function (el) { el.dataset.en = el.textContent; EN[el.dataset.i18n] = el.textContent; });
  Object.keys(EN_EXTRA).forEach(function (k) { if (!(k in EN)) EN[k] = EN_EXTRA[k]; });
  function t(k) { return lang === 'th' ? (k in TH ? TH[k] : (EN[k] || k)) : (EN[k] || k); }
  function setLang(l, silent) {
    lang = l; root.lang = l;
    $$('[data-i18n]').forEach(function (el) { el.textContent = l === 'th' && el.dataset.i18n in TH ? TH[el.dataset.i18n] : el.dataset.en; });
    $$('.lang button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === l)); });
    var tr = $('.wc-track');
    if (tr) tr.setAttribute('aria-label', l === 'th'
      ? 'เส้นเวลาปี 2026 ถึง 2032 หลักฐานรองรับการพยากรณ์ถึงมีนาคม 2029 เป้าหมายเปิดตัวคือกันยายน 2031 ช่วง 30 เดือนระหว่างสองวันที่แสดงเป็นแถบลายทแยง'
      : 'Timeline from 2026 to 2032. Evidence supports the forecast until March 2029. The target launch is September 2031. The 30 months between them are shown as a hatched gap.');
    var g = $('#grid100');
    if (g) g.setAttribute('aria-label', l === 'th' ? 'ภาพประกอบ: ผู้สมัครหนึ่งร้อยรายการจัดอันดับตามคะแนน และทบทวนยี่สิบอันดับแรก' : 'Illustration: one hundred candidates ranked by score, with the top twenty reviewed.');
    try { localStorage.setItem('mw-lang', l); } catch (e) {}
    if (!silent) { playAgent(true); updateBudget(true); }
  }

  /* ---------- OS detection for the primary download button ---------- */
  (function () {
    var ua = navigator.userAgent || '', mac = /Mac/.test(ua) && !/iPhone|iPad/.test(ua);
    var b = $('#cta-main');
    if (mac && b) { b.dataset.os = 'mac'; var s = b.querySelector('span'); s.dataset.i18n = 'cta.mac'; s.textContent = 'Download for macOS'; b.querySelector('use').setAttribute('href', '#i-apple'); }
  })();

  /* ---------- plays: hero card, catch card, ledger ---------- */
  function playOnce(el) { el.classList.add('is-play'); }
  function replay(el) {
    el.classList.remove('is-play'); void el.offsetWidth; el.classList.add('is-play');
    if (el.id === 'wcard') gapCounter();
  }
  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (ents) {
    ents.forEach(function (e) {
      var el = e.target;
      if (el.id === 'wcard') { el.classList.toggle('is-off', !e.isIntersecting); return; }
      if (e.isIntersecting && !el.classList.contains('is-play')) { playOnce(el); if (el.id === 'agent-card') playAgent(); }
    });
  }, { threshold: 0.3 }) : null;
  $$('[data-play]').forEach(function (el) {
    if (el.id === 'wcard') { playOnce(el); el.classList.add('live'); gapCounter(); }
    if (io) io.observe(el); else playOnce(el);
  });
  $$('[data-replay]').forEach(function (b) {
    b.addEventListener('click', function () {
      var el = d.getElementById(b.dataset.replay);
      replay(el); if (el.id === 'agent-card') playAgent(true);
    });
  });

  /* gap months counter, synced to the CSS wipe (starts 1.8 s, 1.0 s long) */
  function gapCounter() {
    var n = $('#gap-n'); if (!n) return;
    if (reduced()) { n.textContent = '30'; return; }
    n.textContent = '0';
    var start = performance.now() + 1800, dur = 1000;
    (function tick(now) {
      var p = Math.min(Math.max((now - start) / dur, 0), 1), v = Math.round(30 * (1 - Math.pow(1 - p, 3)));
      n.textContent = String(v);
      if (p < 1) requestAnimationFrame(tick);
    })(performance.now());
  }

  /* ---------- budget scrub (scroll-linked) ---------- */
  var grid = $('#grid100'), wrap = $('.budget-wrap'), stage = $('.budget-stage');
  var HITS = [1, 3, 6, 9, 14, 27, 51, 77];
  var cells = [];
  (function buildGrid() {
    if (!grid) return;
    var perm = [], i, seed = 7;
    for (i = 0; i < 100; i++) perm.push(i);
    function rnd() { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; }
    for (i = 99; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), tmp = perm[i]; perm[i] = perm[j]; perm[j] = tmp; }
    for (i = 0; i < 100; i++) {
      var c = d.createElement('span'); c.className = 'c' + (HITS.indexOf(i) > -1 ? ' hit' : '');
      var s = perm[i];
      c.style.setProperty('--dx', (s % 10) - (i % 10)); c.style.setProperty('--dy', Math.floor(s / 10) - Math.floor(i / 10));
      grid.appendChild(c); cells.push(c);
    }
  })();
  var lastRev = reduced() ? -1 : 0, lastPhase = -1, lastK = reduced() ? '' : '0.000';
  function ease(x) { return 1 - Math.pow(1 - x, 3); }
  function clamp(x) { return Math.min(Math.max(x, 0), 1); }
  function setBudget(k, r, p) {
    var kv = ease(k).toFixed(3);
    if (kv !== lastK) { grid.style.setProperty('--k', kv); lastK = kv; }
    var rev = Math.round(r * 20);
    if (rev !== lastRev) {
      cells.forEach(function (c, i) {
        c.classList.toggle('rev', i < rev);
        c.classList.toggle('miss', r >= 1 && c.classList.contains('hit') && i >= 20);
      });
      lastRev = rev;
    }
    var ph = r >= 1 ? 3 : r > 0 ? 2 : k > 0.02 ? 1 : 0;
    if (ph !== lastPhase) { $('#bud-phase').textContent = t('bud.p' + ph); $('#bud-phase').dataset.i18n = 'bud.p' + ph; lastPhase = ph; }
    $('#bud-reg').classList.toggle('on', r >= 1);
    $('#bud-hint').classList.toggle('gone', p > 0.05);
  }
  function updateBudget(force) {
    if (!grid) return;
    if (force) lastPhase = -1;
    if (reduced()) { setBudget(1, 1, 1); return; }
    var r = wrap.getBoundingClientRect(), total = r.height - stage.offsetHeight;
    var p = total > 0 ? clamp(-(r.top - stageTop) / total) : 1;
    setBudget(clamp((p - 0.08) / 0.40), clamp((p - 0.55) / 0.35), p);
  }
  var stageTop = 0;
  function readStageTop() { stageTop = parseFloat(getComputedStyle(stage).top) || 0; }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return; ticking = true;
    requestAnimationFrame(function () { ticking = false; updateBudget(); });
  }, { passive: true });
  window.addEventListener('resize', function () { readStageTop(); updateBudget(); });

  /* ---------- agent fills a table ---------- */
  var pauseLbl = $('#ag-pause span'), body = $('#ag-body'), card = $('#agent-card'), nEl = $('#ag-n'), pauseBtn = $('#ag-pause'), statusEl = $('#ag-status');
  var ROWS = 5, timers = [], paused = false, step = 0, runId = 0;
  function rowHtml(i, state) {
    var k = i + 1;
    var prod = '<td>' + (state === 'skel' ? '<span class="sk w3"></span>' : '<span data-ag="r' + k + '">' + t('ag.r' + k) + '</span>') + '</td>';
    var status = '<td>' + (state === 'skel' ? '<span class="sk w2"></span>' : state === 'type' ? '<span class="typed" aria-hidden="true"></span><span class="caret"></span>' : t('ag.s' + k)) + '</td>';
    var ev = '<td>' + (state === 'skel' ? '<span class="sk w1"></span><span class="sk w2"></span>' : state === 'type' ? '<span class="sk w1"></span>' : '<span class="ev">' + t('ag.ev') + ', 2026-11-20</span>') + '</td>';
    return prod + status + ev;
  }
  function buildAgentRows() {
    body.innerHTML = '';
    for (var i = 0; i < ROWS; i++) { var tr = d.createElement('tr'); tr.innerHTML = rowHtml(i, 'done'); body.appendChild(tr); }
    nEl.textContent = String(ROWS);
  }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function later(fn, ms, id) { timers.push(setTimeout(function () { if (id === runId) fn(); }, ms)); }
  function finish() {
    card.classList.remove('run', 'paused'); card.classList.add('finished');
    statusEl.textContent = t('ag.done'); statusEl.dataset.i18n = 'ag.done';
    pauseBtn.disabled = true; nEl.textContent = String(ROWS);
  }
  function playAgent(force) {
    runId++; var id = runId; clearTimers(); paused = false; step = 0;
    card.classList.remove('paused', 'finished'); pauseBtn.disabled = false;
    pauseBtn.setAttribute('aria-pressed', 'false'); pauseLbl.textContent = t('ag.pause'); pauseLbl.dataset.i18n = 'ag.pause';
    statusEl.textContent = t('ag.working'); statusEl.dataset.i18n = 'ag.working';
    if (reduced()) { buildAgentRows(); finish(); return; }
    card.classList.add('run');
    body.innerHTML = ''; nEl.textContent = '0';
    for (var i = 0; i < ROWS; i++) { var tr = d.createElement('tr'); tr.innerHTML = rowHtml(i, 'skel'); body.appendChild(tr); }
    var seq = []; // each entry: row index and action
    for (i = 0; i < ROWS; i++) seq.push(i);
    var at = 700;
    seq.forEach(function (ri) {
      later(function () { typeRow(ri, id); }, at, id);
      at += (ri === 2 ? 3200 : 1500);
    });
  }
  function typeRow(ri, id) {
    if (paused) { later(function () { typeRow(ri, id); }, 300, id); return; }
    var tr = body.children[ri]; if (!tr) return;
    var full = t('ag.s' + (ri + 1));
    tr.children[0].innerHTML = '<span data-ag="r' + (ri + 1) + '">' + t('ag.r' + (ri + 1)) + '</span>';
    tr.children[0].classList.add('row-in');
    tr.children[1].innerHTML = '<span class="typed" aria-hidden="true"></span><span class="caret" aria-hidden="true"></span><span class="sr">' + full + '</span>';
    tr.children[2].innerHTML = '<span class="sk w1"></span>';
    var typed = $('.typed', tr), i = 0;
    (function nextChar() {
      if (id !== runId) return;
      if (paused) { later(nextChar, 200, id); return; }
      i++; typed.textContent = Array.from(full).slice(0, i).join('');
      if (i < Array.from(full).length) { later(nextChar, 55, id); return; }
      tr.children[1].innerHTML = full;
      tr.children[2].innerHTML = '<span class="ev row-in">' + t('ag.ev') + ', 2026-11-20</span>';
      nEl.textContent = String(ri + 1);
      if (ri === ROWS - 1) finish();
    })();
  }
  pauseBtn.addEventListener('click', function () {
    paused = !paused;
    card.classList.toggle('paused', paused);
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseLbl.dataset.i18n = paused ? 'ag.resume' : 'ag.pause'; pauseLbl.textContent = t(pauseLbl.dataset.i18n);
    statusEl.dataset.i18n = paused ? 'ag.paused' : 'ag.working'; statusEl.textContent = t(statusEl.dataset.i18n);
  });
  function skeletonRows() { body.innerHTML = ''; for (var i = 0; i < ROWS; i++) { var tr = d.createElement('tr'); tr.innerHTML = rowHtml(i, 'skel'); body.appendChild(tr); } nEl.textContent = '0'; }
  skeletonRows();

  /* ---------- rendered loop: loads late, plays only while visible ---------- */
  (function () {
    var v = $('#loopvid'); if (!v) return;
    var save = navigator.connection && navigator.connection.saveData;
    new IntersectionObserver(function (e, o) { if (e[0].isIntersecting) { v.poster = v.dataset.poster; o.disconnect(); } }, { rootMargin: '800px 0px' }).observe(v);
    if (reduced() || save) { v.controls = true; return; }
    if (!('IntersectionObserver' in window)) { v.controls = true; return; }
    new IntersectionObserver(function (ents) {
      ents.forEach(function (e) {
        if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () { v.controls = true; }); }
        else v.pause();
      });
    }, { threshold: 0.25, rootMargin: '0px 0px 200px 0px' }).observe(v);
  })();

  /* ---------- the warning link opens its disclosure ---------- */
  function openUnsigned() { var u = $('#unsigned'); if (u) u.open = true; }
  $$('a[href="#unsigned"]').forEach(function (a) { a.addEventListener('click', openUnsigned); });
  if (location.hash === '#unsigned') openUnsigned();

  /* ---------- language buttons and init ---------- */
  $$('.lang button').forEach(function (b) { b.addEventListener('click', function () { if (b.dataset.lang !== lang) setLang(b.dataset.lang); }); });
  var q = /[?&]lang=(th|en)/.exec(location.search), stored = null;
  try { stored = localStorage.getItem('mw-lang'); } catch (e) {}
  var want = q ? q[1] : (stored === 'th' ? 'th' : 'en');
  if (want === 'th') setLang('th', true);
  /* Thai: reveal once its fonts are in (or after 1.5 s), so the headline does not reflow */
  if (want === 'th' && d.fonts && d.fonts.load) {
    var revealed = false, reveal = function () { if (!revealed) { revealed = true; root.classList.remove('th-pending'); } };
    setTimeout(reveal, 1500);
    Promise.all([d.fonts.load('600 1em "Noto Serif Thai"', 'ก'), d.fonts.load('400 1em Sarabun', 'ก'), d.fonts.load('600 1em Sarabun', 'ก'), d.fonts.load('600 1em Sarabun', 'A')]).then(reveal, reveal);
  } else root.classList.remove('th-pending');
  requestAnimationFrame(function () { requestAnimationFrame(function () { readStageTop(); updateBudget(true); }); });
  if (reduced()) { $$('[data-play]').forEach(playOnce); buildAgentRows(); finish(); }
  window.__mw = { ready: true };
})();
