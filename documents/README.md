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
