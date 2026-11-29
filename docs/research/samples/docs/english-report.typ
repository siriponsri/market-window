#set document(title: "Product dossier")
#set page(paper: "a4", margin: (top: 25mm, right: 20mm, bottom: 22mm, left: 30mm), footer: [#line(length: 100%, stroke: 0.4pt + gray) #text(size: 9pt)[MW-SAMPLE-01 | v0.1 | Page #context counter(page).display("1 of 1", both: true)]])
#set text(font: "Sarabun", size: 11pt, lang: "en", fallback: false)
#set par(leading: 5pt, spacing: 9pt)
#set heading(numbering: none, outlined: false)
*Fictional sample for layout testing*
#v(-5pt)
#line(length: 100%, stroke: 0.6pt + gray)
#show heading.where(level: 1): it => text(size: 22pt, weight: "bold", it.body)
#show heading.where(level: 2): it => text(size: 13pt, weight: "bold", it.body)
= Product dossier

Candidate A for Thailand

#table(
  columns: (31%, 1fr),
  inset: (x: 6pt, y: 4pt),
  stroke: (bottom: 0.4pt + luma(195)),
  [*Document*], [MW-SAMPLE-01 | v0.1 | 29 November 2026],
  [*Prepared by / for*], [Product research team / Portfolio committee],
  [*Distribution*], [Internal review copy],
  [*Data cut-off*], [28 November 2026],
)

== Decision requested

Assign a regulatory lead to confirm the appropriate enquiry channel before the committee allocates further work.

== Evidence available

The fictional intake record identifies an oral tablet. Strength and registration status are unknown. The reviewer needs both fields before comparing registry records.

== Source and verification

S01 | Fictional intake record | v1 | row 1. Owner: Regulatory affairs. Confirm the strength against the intake record, then verify the registration status with the relevant authority.

== Scope

Illustrative planning record. Regulatory status and freedom to operate require separate review.

