"""Render the ten design specimens offline with headless Chromium."""
import argparse
import hashlib
import json
from html import escape
from pathlib import Path
from string import Template

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", type=Path, help="Use a specific Chromium executable")
    parser.add_argument("--scratch", type=Path, required=True, help="Path for render observations")
    args = parser.parse_args()
    args.scratch.mkdir(parents=True, exist_ok=True)
    wrapper = Template((ROOT / "templates/document.html").read_text(encoding="utf-8"))
    digest = hashlib.sha256((ROOT / "data/sample.json").read_bytes()).hexdigest()
    templates = json.loads((ROOT / "templates/index.json").read_text(encoding="utf-8"))
    observations = {}
    with sync_playwright() as playwright:
        launch_options = {"executable_path": str(args.chrome)} if args.chrome else {}
        browser = playwright.chromium.launch(headless=True, **launch_options)
        page = browser.new_page()
        page.route("**/*", lambda route: route.abort() if route.request.url.startswith(
            ("http:", "https:")) else route.continue_())
        page.emulate_media(media="print")
        for stem, template in templates.items():
            kind, lang = stem.split(".")
            source = ROOT / "templates" / f"{stem}.html"
            body = source.read_text(encoding="utf-8").replace("@@SHA@@", digest)
            html = wrapper.substitute(
                lang=lang, title=escape(template["title"]),
                footer=f'{template["id"]} / 0.1',
                page_prefix="หน้า" if lang == "th" else "Page",
                page_between="จาก" if lang == "th" else "of",
                body=body,
            )
            entry = ROOT / "html" / f"{stem}.html"
            entry.write_text(html, encoding="utf-8")
            page.goto(entry.as_uri(), wait_until="load")
            page.evaluate("""async () => {
                await Promise.all([document.fonts.load('400 11pt Sarabun'),
                                   document.fonts.load('700 11pt Sarabun')]);
                await document.fonts.ready;
                if ([...document.fonts].some(face => face.status !== 'loaded')) {
                    throw new Error('Failed to load the pinned Sarabun files');
                }
            }""")
            observations[stem] = page.locator("main > .sheet").evaluate_all(
                "(sheets) => sheets.map(sheet => sheet.innerText)"
            )
            page.pdf(
                path=ROOT / "pdf" / f"{stem}.pdf",
                prefer_css_page_size=True, print_background=True,
                tagged=True, outline=kind != "letter",
            )
        version = browser.version
        browser.close()
    output = {"chromium": version, "pages": observations}
    (args.scratch / "render.json").write_text(
        json.dumps(output, ensure_ascii=False, indent=2), encoding="utf-8"
    )


if __name__ == "__main__":
    main()

