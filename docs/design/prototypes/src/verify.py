"""Headless verification of the MW-VISUAL2 prototypes: screenshots, text overflow and overlap by
bounding box with the bundled fonts, and WCAG 2.2 text contrast on the rendered page.

Usage: python docs/design/prototypes/src/verify.py   (needs `pip install playwright` and Chromium)
Serves the prototypes folder on 127.0.0.1 in a background thread. Nothing opens on screen.
Writes PNGs to docs/design/shots/ (quantised to stay under 600 KB) and prints a JSON report.
"""
import functools, http.server, io, json, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image

PROTO = Path(__file__).resolve().parents[1]
SHOTS = PROTO.parent / "shots"
SHOTS.mkdir(exist_ok=True)
PAGES = ["dossier-overview", "portfolio-scout", "fto-review"]
RUNS = [(1440, "en", "light"), (1440, "th", "light"), (1280, "en", "light"), (1280, "th", "light"),
        (1440, "en", "dark"), (1440, "th", "dark"), (1280, "th", "dark")]

JS = r"""
() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', {willReadFrequently:true});
  const rgba = (c) => { cx.clearRect(0,0,1,1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0,0,1,1); const d = cx.getImageData(0,0,1,1).data; return [d[0],d[1],d[2],d[3]/255]; };
  const lin = (v) => { v/=255; return v<=0.03928 ? v/12.92 : Math.pow((v+0.055)/1.055,2.4); };
  const L = (c) => 0.2126*lin(c[0])+0.7152*lin(c[1])+0.0722*lin(c[2]);
  const ratio = (a,b) => { const x=L(a), y=L(b); return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05); };
  const over = (f,b) => [f[0]*f[3]+b[0]*(1-f[3]), f[1]*f[3]+b[1]*(1-f[3]), f[2]*f[3]+b[2]*(1-f[3]), 1];
  const bgOf = (el) => { let stack=[]; for (let e=el; e; e=e.parentElement) { const cs=getComputedStyle(e); if (cs.backgroundImage!=='none' && !cs.backgroundImage.includes('url')) return {grad:true}; const c=rgba(cs.backgroundColor); if (c[3]>0) { stack.push(c); if (c[3]>=1) break; } } let base=[255,255,255,1]; for (let i=stack.length-1;i>=0;i--) base=over(stack[i],base); return {c:base}; };
  const out = {overflow:[], overlap:[], contrast:[], small:[], pageOverflow: document.documentElement.scrollWidth > innerWidth + 1, fonts: {sans: document.fonts.check('16px "Source Sans 3"'), thai: document.fonts.check('16px "Noto Sans Thai"')}};
  const vis = (el) => { const cs = getComputedStyle(el); if (cs.display==='none'||cs.visibility==='hidden') return false; if (el.closest('#drawer:not(.open)')) return false; if (el.closest('.sr-only')) return false; if (el.closest('details:not([open])') && !el.closest('summary')) return false; return true; };
  const items = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) {
    const t = n.textContent.trim(); if (!t) continue; const el = n.parentElement; if (!el || !vis(el) || el.closest('script,style,svg')) continue;
    const r = document.createRange(); r.selectNodeContents(n); const rects = [...r.getClientRects()].filter(x => x.width>0 && x.height>0); if (!rects.length) continue;
    const cs = getComputedStyle(el); const box = el.getBoundingClientRect();
    // text must stay inside the nearest block box, and inside any clipping ancestor
    let blk = el; while (blk && getComputedStyle(blk).display.startsWith('inline')) blk = blk.parentElement;
    const bb = blk.getBoundingClientRect();
    for (const x of rects) { if (x.right > bb.right + 1.5 || x.left < bb.left - 1.5) { out.overflow.push({text:t.slice(0,40), el: blk.className||blk.tagName, x:Math.round(x.right-bb.right)}); break; } }
    for (let a=el; a && a!==document.body; a=a.parentElement) { const o=getComputedStyle(a).overflowX; if (o==='hidden'||o==='clip') { if (a.scrollWidth > a.clientWidth + 1) out.overflow.push({text:t.slice(0,40), clip:a.className||a.tagName}); break; } }
    const fs = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight) >= 700; const large = fs >= 24 || (fs >= 18.66 && bold);
    const fg = rgba(cs.color); const bg = bgOf(el);
    if (bg.c) { const f = fg[3] < 1 ? over(fg, bg.c) : fg; const cr = ratio(f, bg.c); if (cr < (large?3:4.5)) out.contrast.push({text:t.slice(0,40), cr:+cr.toFixed(2), fs}); }
    items.push({t:t.slice(0,30), rects, el});
  }
  // pairwise overlap of text rects from different elements (inline wrappers of one block excluded)
  for (let i=0;i<items.length;i++) for (let j=i+1;j<items.length;j++) {
    const A=items[i], B=items[j]; if (A.el.contains(B.el)||B.el.contains(A.el)) continue;
    let hit=false; for (const a of A.rects) { for (const b of B.rects) { const w=Math.min(a.right,b.right)-Math.max(a.left,b.left), h=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top); if (w>2 && h>2) { hit=true; break; } } if (hit) break; }
    if (hit) out.overlap.push([A.t, B.t]);
  }
  document.querySelectorAll('button,a.btn,.cite,select,input').forEach(b => { if (!vis(b)) return; const r=b.getBoundingClientRect(); if (r.width && (r.height < 24 || r.width < 24)) out.small.push({el: b.className||b.tagName, w:Math.round(r.width), h:Math.round(r.height)}); });
  // non-text: control boundary colour against its surface
  const ctl = []; const cs0 = getComputedStyle(document.documentElement); const tok = (n) => rgba(cs0.getPropertyValue(n).trim());
  ctl.push({what:'--ctl on surface', cr:+ratio(tok('--ctl'), tok('--surface')).toFixed(2)}, {what:'--ctl on page', cr:+ratio(tok('--ctl'), tok('--page')).toFixed(2)});
  out.ctl = ctl; out.overlap = out.overlap.slice(0,12); out.overflow = out.overflow.slice(0,12); out.contrast = out.contrast.slice(0,12);
  return out;
}
"""


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(PROTO))
    handler.log_message = lambda *a, **k: None
    handler.func.log_message = lambda *a, **k: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    report = {}
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        for page_name in PAGES:
            for (w, lang, theme) in RUNS:
                pg = b.new_page(viewport={"width": w, "height": 900})
                pg.goto(f"http://127.0.0.1:{port}/{page_name}.html?lang={lang}&theme={theme}")
                pg.add_style_tag(content=".legal{position:static!important}")  # full-page capture: sticky bar would overlay mid-page
                pg.evaluate("document.fonts.ready")
                pg.wait_for_timeout(500)
                res = pg.evaluate(JS)
                tag = f"{page_name}-{w}-{lang}" + ("-dark" if theme == "dark" else "")
                png = pg.screenshot(full_page=True, animations="disabled")
                im = Image.open(io.BytesIO(png)).convert("RGB").quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
                out = SHOTS / f"{tag}.png"
                im.save(out, optimize=True)
                res["png_kb"] = round(out.stat().st_size / 1024)
                report[tag] = res
                pg.close()
        b.close()
    bad = 0
    for tag, r in report.items():
        issues = {k: r[k] for k in ("overflow", "overlap", "contrast", "small") if r[k]}
        if r["pageOverflow"]: issues["pageOverflow"] = True
        if not (r["fonts"]["sans"] and r["fonts"]["thai"]): issues["fonts"] = r["fonts"]
        if r["png_kb"] > 600: issues["png_kb"] = r["png_kb"]
        bad += bool(issues)
        print(tag, "OK" if not issues else json.dumps(issues, ensure_ascii=False)[:900], f"[{r['png_kb']} KB]", [c["cr"] for c in r["ctl"]])
    print("RUNS", len(report), "WITH ISSUES", bad)
    srv.shutdown()


if __name__ == "__main__":
    main()
