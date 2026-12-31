# Prepared PDF audit

`check_values.py` compares every printed table cell with its source row. It builds the expected tables from the exported JSON with its own code, never from the renderer, and reads the printed tables through the PDF structure tree.

```powershell
py -3.12 tools/doc-audit/check_values.py <pdf folder> <json folder> <report.json> [--jobs N]
py -3.12 -m unittest tools.doc-audit.test_check_values
```

The exit status is 0 only if no table is skipped and nothing differs. White space is ignored, because PDF text adds or drops spaces at line wraps. A citation number in the body that is missing from the source register is an error. The unit tests change a copy of the data in five ways and require a report for each; they need the acceptance PDFs in `local-data`.

A PASS means that the PDF repeats the export. It does not prove that a source is right.
