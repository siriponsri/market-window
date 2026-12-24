# Market Window document renderer

Render preparation drafts for the five PRD exports. The renderer reads a pinned public Track A pack (1.0.0 or 1.1.0) and verified synthetic seed fixtures. Each letter has one explicit recipient route. The pinned G2 default historical pack can render a dossier with the archive-only projection.

This is an offline build. Use Python 3.12 with pypdf 6.14.0, fontTools 4.67.0 and Brotli 1.2.1, and the Windows WeasyPrint 69.0 standalone build. The audit also uses PyMuPDF with MuPDF 1.27.2.3 and Java for veraPDF 1.30.4. See the [receipt](../docs/receipts/MW-G6-PREP.md) for exact pins and the [public pack instructions](../data-pack/VERIFY.md) to obtain the inputs.

From the repository root in PowerShell:

```powershell
python documents/render.py --pack $pack --weasy $weasy --out $output
python documents/audit.py --pack $pack --out $output --verapdf $vera
```

Set `$pack` to the verified named pack directory, `$weasy` to the standalone executable, `$output` to a new scratch output directory and `$vera` to the portable CLI launcher. On Windows set `JAVACMD` to the pinned Java executable before audit. Each edition has a self-contained editable HTML source beside the PDF. For a specific export use `--kind`, `--language`, `--drug`, `--horizon` or `--route`. The default case is Edoxaban, with the 24-month portfolio queue and counsel route. Historical replay requires `--kind dossier` and a valid case ID.

The production template follows the working cover, A4 grid and control footer of the [design study](../docs/design/DOCUMENT-SYSTEM.md). Preparation uses the two project font families requested by the card. Both are SIL OFL 1.1. Their existing [Source Sans 3 licence](../app/src/assets/fonts/OFL-SourceSans3.txt) and [Noto Sans Thai licence](../app/src/assets/fonts/OFL-NotoSansThai.txt) accompany the exact WOFF2 assets in the repository. Sara am is expressed as its Unicode compatibility decomposition only at the rendering boundary. The input JSON retains the original wording.

The later of the pinned release publication date and the snapshot cutoff controls UTC midnight creation and modification metadata. The manifest records the exact input member and output PDF digests. The renderer makes static 400 and 700 weight instances in memory from the pinned font assets and embeds the licence notices in the HTML. The local Fontconfig file keeps machine fonts out of the render. WeasyPrint prints a startup warning about an empty system font set before it loads the embedded faces.

The PDF finisher adds PDF/UA-1 identification and its PDF/A extension declaration. It records language on text spans using their pinned fonts. It gives table headers stable IDs in structure order, updates their cell references and recomputes the PDF trailer IDs. The audit forces both profiles on the resulting bytes. The [G6 plan](../docs/plan/G6-PLAN.md) records app integration and manual verification gates.

## Public static PDFs

Run from the checkout root. Keep the export directory separate from the prepared
fixture output. To use a new public evidence edition, supply its directory and
use the checkout whose app pins trust that edition.

```powershell
$env:MW_DOCS_PACK = '<verified public pack directory>'
$env:MW_DOCS_G3 = '<frozen app-pinned G3 directory>'
$env:MW_DOCS_JSON = 'local-data/documents/json'
$env:MW_DOCS_REPLAY = 'data-pack/fixtures/historical-replay-v1/default'
node app/node_modules/vitest/vitest.mjs run --config documents/export/vitest.config.ts
py -3.12 documents/batch.py --json $env:MW_DOCS_JSON --out local-data/documents/acceptance --weasy $weasy --acceptance --jobs 6
py -3.12 documents/check_batch.py local-data/documents/acceptance local-data/documents/review $vera
```

Omit the replay input and use a fresh JSON directory for the 651-drug public
roster. The optional pinned replay input provides the identity for the
moxifloxacin acceptance case. Its current G3 evidence comes from the same app
reader as the roster cases. Track A has no forecast or queue position for it.
Omit `--acceptance` to render all exported identities, or repeat `--drug` to
render selected identities. Every run also builds the two portfolio horizons
in both languages. Output paths carry a readable ASCII name and an identity
digest, and the renderer refuses colliding output paths. A resume checkpoint
reuses a PDF only if both its inputs and its bytes match. Use a dedicated
output directory for each selection.

Dossiers show at most eight rows for each kind of record, twelve for reference
prices, and the eight newest quarters for US Medicaid. Each table states the
displayed and available counts, and keeps the order of the app reader. Every
PDF opens with the decision-support notice in its own language. An empty cell
in a shown column reads "not reported"; a column that is empty in every shown
row is left out. An amount without its number is never printed as a unit alone.
Citation numbers link to the source register, which groups entries by
publisher, edition and licence. FTO packs retain all patent and FTO rows. The portfolio uses
the frozen public queue membership and order for each horizon from the app
reader. The public pipeline rejects synthetic projections.

For legacy preparation tests in this checkout, point `MW_G6_SEED_G3` to a
frozen copy of `data-pack/g3` from commit `0b3c47ee58a6`. The preparation reader
verifies that manifest and its members independently of the live app pins.
