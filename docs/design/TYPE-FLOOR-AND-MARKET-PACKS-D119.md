# 16 px type floor with a mobile first-view redesign, and Market packs one at a time (D119)

Owner decisions, 17 December 2026:
1. Approve rearranging the layout so that secondary text also meets the 16 px floor.
2. The Main chooses the best design for the long Market page.

The owner design rules bind both batches (`OWNER-DESIGN-RULES.md`). The earlier attempt to raise `--t-sm` globally pushed the Overview date input 161.72 px under the fixed footer at 390 x 844 in Thai. These batches therefore pair the type change with layout changes.

## T2: type floor and mobile first view

### Type

- `--t-sm` becomes `1rem` (16 px in English, 17 px in Thai). `.small`, `.tag`, `.chip`, `.loc-meta`, `.facts` and the decision-panel secondary lines use it.
- `--t-xs` stays for identifiers only: hashes, digests, record and source IDs, edition codes and audit code cells.
- Chart tick labels stay at 14 px.
- Print keeps its own point sizes.

### Mobile first view (below 600 px)

The decision, main finding, material uncertainty and next action must still appear together above the fixed footer.

1. **Footer.** Below 600 px the fixed footer shows only the counsel notice, on one line where it fits. The data line ("5 drugs, frozen ..., open data, no key") leaves the fixed footer. The same fact already appears as the page-level data status under the case title, and it stays in the Start page and in print.
2. **Decision panel.** Merge "Rank 1 of 5" and "1 of 5 entries fit the budget" into one line ("Rank 1 of 5, inside the budget of 5"). Use the existing wording keys where possible and add one bilingual key if needed. "Cohort result, not validated for a single drug" is the material uncertainty, so it stays visible. The sources row stays.
3. **Next action.** If the native date input cannot fit above the footer at 390 x 844, place a "Set launch target date" / "ตั้งวันเป้าหมายเปิดตลาด" button inside the decision panel, after the uncertainty line. It moves focus to the date input and scrolls it into view (an in-page action, not navigation). The acceptance check becomes "the next action control ends above the footer". The input itself may sit below the fold. When the input does fit, the button is not rendered.
4. Desktop layouts from 900 px up keep their current arrangement with the larger type.

### Acceptance

- No visible non-identifier text under 16 px (Thai root 17 px), screen only.
- At 390 x 844, Thai and English, light and dark, the next action control ends above the footer.
- At 1366 and 1920 px the date input still sits beside the finding.
- The Thai wrap spec, overflow, a11y, full Chromium and MW-PW01 suites all pass.

## M2: Market packs one at a time

The Market page is 8,136 px tall by default at 1366 px because every pack section, with its chart and tables, is stacked. The best design for executives and analysts is an overview first, then one pack in detail.

1. **Packs at a glance.** Right after the observed evidence summary, a compact ruled table has one row per pack: pack name, measure and unit, latest observed value, direction in words (rising, falling, flat; derived from the existing observed series only, no new metric), the 12-month forecast median where one exists, and data status in words. Numbers are right-aligned. Each pack name is a button that selects that pack.
2. **One pack in detail.** Below the table sits a WAI-ARIA tablist of the packs (`role="tablist"`, arrow keys move focus, Enter or Space selects, the selected tab has `aria-selected="true"`). It shows only the selected pack's section: chart, its table disclosure and its forecast panel. The default is the first pack, or the pack that matches the dossier when one is defined.
3. **State.** The selected pack is kept in the URL query (`?pack=<id>`) with `history.replaceState`, so reload, deep links and Back keep it. O3's history state must be preserved.
4. **Print.** Print shows every pack in full, one after another.
5. **No new data.** Use the existing series and forecast values. Any "direction" word comes from comparing the first and last observed values in the displayed window, with "flat" when the change is under 1 percent. Record the rule in a code comment and in the receipt.

### Acceptance

- Default Market page height at 1366 px drops substantially (report before and after; the target is under 3,500 px).
- Keyboard tablist behaviour follows the WAI-ARIA pattern.
- Deep link and reload keep the pack.
- Print shows all packs.
- The Market, forecast, overflow, a11y, Thai wrap, print, full Chromium and MW-PW01 suites all pass.

## Executors

From D119, OpenCode Go uses GLM-5.3-Flash (`opencode-go/glm-5.3-flash`, variant low) as the front-end author in place of DeepSeek. Codex integrates and tests in a separate thread, and the Main reviews the screenshots.
