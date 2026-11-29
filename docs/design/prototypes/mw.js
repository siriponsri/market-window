/* Market Window prototypes: language, theme, evidence drawer, FTO row states, agent strip.
   Storage is optional; every read and write is wrapped because it can throw. */
(function () {
  var root = document.documentElement;
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  var q = new URLSearchParams(location.search);

  function setLang(l) {
    root.lang = l;
    document.querySelectorAll("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.lang === l)); });
    set("mw-lang", l);
    var t = document.querySelector("title"); if (t && t.dataset[l]) t.textContent = t.dataset[l];
  }
  function setTheme(t) {
    root.dataset.theme = t;
    document.querySelectorAll("[data-theme-set]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.themeSet === t)); });
    set("mw-theme", t);
  }
  var lang = q.get("lang") || get("mw-lang") || "en";
  var theme = q.get("theme") || get("mw-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  setLang(lang === "th" ? "th" : "en");
  setTheme(theme === "dark" ? "dark" : "light");
  document.querySelectorAll("[data-lang]").forEach(function (b) { b.addEventListener("click", function () { setLang(b.dataset.lang); }); });
  document.querySelectorAll("[data-theme-set]").forEach(function (b) { b.addEventListener("click", function () { setTheme(b.dataset.themeSet); }); });

  /* evidence drawer */
  var drawer = document.getElementById("drawer");
  if (drawer) {
    var last = null;
    function closeDrawer() { drawer.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); document.querySelectorAll(".cite[aria-expanded]").forEach(function (c) { c.setAttribute("aria-expanded", "false"); }); if (last) last.focus(); }
    document.querySelectorAll(".cite").forEach(function (c) {
      c.setAttribute("aria-expanded", "false");
      c.addEventListener("click", function () {
        last = c; drawer.classList.add("open"); drawer.setAttribute("aria-hidden", "false"); c.setAttribute("aria-expanded", "true");
        var n = drawer.querySelector("[data-cite-n]"); if (n) n.textContent = c.dataset.n || c.textContent;
        drawer.querySelector(".close").focus();
      });
    });
    drawer.querySelector(".close").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && drawer.classList.contains("open")) closeDrawer(); });
  }

  /* FTO row states: verify, flag, lock. Lock needs a verified row. */
  var rows = document.querySelectorAll("tr[data-state]");
  var pill = {
    draft: ["tag-draft", "i-draft", "Agent draft", "ร่างโดยเอเจนต์"],
    verified: ["tag-verified", "i-check", "Verified for this scope", "ตรวจแล้วในขอบเขตนี้"],
    flagged: ["tag-flag", "i-flag", "Flagged", "ติดธง"],
    locked: ["tag-locked", "i-lock", "Locked", "ล็อกแล้ว"],
    counsel: ["tag-counsel", "i-counsel", "For counsel", "ส่งที่ปรึกษากฎหมาย"]
  };
  function render(tr) {
    var s = tr.dataset.state, p = pill[s], cell = tr.querySelector(".state-cell");
    if (!cell) return;
    var tag = cell.querySelector(".tag");
    tag.className = "tag " + p[0];
    tag.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#' + p[1] + '"/></svg><span lang="en">' + p[2] + '</span><span lang="th">' + p[3] + "</span>";
    var b = tr.querySelectorAll(".rowact button");
    b[0].disabled = s === "verified" || s === "locked";
    b[1].disabled = s === "locked";
    b[2].disabled = s !== "verified";
    tr.classList.toggle("is-flag", s === "flagged");
  }
  function count() {
    var c = { verified: 0, flagged: 0, draft: 0, counsel: 0, locked: 0 };
    rows.forEach(function (r) { c[r.dataset.state]++; });
    var set_ = function (id, v) { var e = document.getElementById(id); if (e) e.textContent = v; };
    set_("n-done", c.verified + c.locked); set_("n-flag", c.flagged); set_("n-draft", c.draft); set_("n-counsel", c.counsel);
  }
  rows.forEach(function (tr) {
    render(tr);
    var b = tr.querySelectorAll(".rowact button");
    b[0].addEventListener("click", function () { tr.dataset.state = "verified"; render(tr); count(); });
    b[1].addEventListener("click", function () { tr.dataset.state = "flagged"; render(tr); count(); });
    b[2].addEventListener("click", function () { tr.dataset.state = "locked"; render(tr); count(); });
  });
  count();

  /* agent strip pause */
  var pause = document.getElementById("pause");
  if (pause) pause.addEventListener("click", function () {
    var a = pause.closest(".agent"), on = a.classList.toggle("paused");
    pause.querySelector("[lang=en]").textContent = on ? "Resume" : "Pause";
    pause.querySelector("[lang=th]").textContent = on ? "ทำต่อ" : "หยุดชั่วคราว";
    document.querySelectorAll(".caret").forEach(function (c) { c.style.setProperty("--x", on ? 1 : 0); });
  });
})();
