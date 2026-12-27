# e-GP award data: licence and format check, 26 December 2026

Purpose: record what is known before e-GP facts can go into the shipped data pack. Decision D53 allows that only when the exact terms permit it.

| Question | Finding |
|---|---|
| Does the live lookup work? | Yes. `/api/egp/contracts` returned 200 projects for metformin over fiscal years 2568 and 2569. |
| What does the catalogue say about the licence? | "Creative Commons Attributions", with no version number. |
| What do the portal terms say? | DGA Open Government License v1.0, 10 June 2021. Copying and distribution are free, and the producing agency must be named. Material owned by third parties or restricted by law is excluded. Commercial use is not mentioned. |
| Limits | 1,000 API calls per day. |
| Format limits | No generic-name field. The total of a project that buys several medicines cannot be split by medicine. |

**Gap in the current site.** The page credits the Digital Government Development Agency only. The producing agency is the Comptroller General's Department (กรมบัญชีกลาง), and the terms ask for the producer to be named. Adding that credit and a link to the licence was offered to the owner on 26 December 2026. There is no answer yet, so the site is unchanged.

**What would close D53.** A written answer from the portal (contact@dga.or.th) on the licence version and on commercial use. Until then the lookup stays live only and no e-GP rows are shipped.
