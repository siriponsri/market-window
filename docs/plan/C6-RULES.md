# Rules for the two new sources (C6)

Written on 25 December 2026, before any total was computed. Only names, codes, table headings and counts of rows had been looked at. A later change to a rule is added at the end with its reason.

## Source 1: Drugs@FDA, for the Regulatory page

- File: the public Drugs@FDA data files (`https://www.fda.gov/media/89850/download?attachment`), data of 22 December 2026. US Government work; the same FDA website policy applies as for the Orange Book rows.
- **Which applications belong to a drug:** the application numbers that `us-products.json` already gives to the drug (Orange Book, exact single ingredient). Only new drug applications (`NDA`) are used. Generic applications (`ANDA`) are left out, because the page is about the reference approval.
- **Approval:** submissions of type `ORIG` with status `AP`. The approval date is the earliest of them. An application with no such record is left out and counted. Tentative approvals are not approvals.
- **Shown:** application number, applicant as FDA writes it, approval date, submission class and review priority of that first approval, number of approved supplements with the date of the latest one, dosage forms and routes, and the marketing status.
- **Marketing status of an application:** "prescription" if any product has that status, else "over the counter", else "discontinued", else not stated. One product's status is never given to another application.
- **Link:** the FDA overview page of the application. The approval letter is linked only when FDA lists one for that same submission.
- **What it does not say:** nothing about patents, exclusivity, Thailand, or the reason a product was discontinued.

## Source 2: Prescription Cost Analysis for England, for the Market page

- Tables: the monthly PCA tables of the NHS Business Services Authority, January 2021 to September 2026 (69 months, 23 full quarters). October 2026 is left out because its quarter is not complete. Open Government Licence 3.0.
- **What it counts:** prescription items dispensed in the community in England and their net ingredient cost in pounds. It leaves out medicines given in hospitals. NHSBSA calls the monthly tables management information, not an official statistic.
- **Which BNF substances belong to a drug:** the rule of the Thai price list (`thai.py`). A BNF chemical substance counts when its name, without remarks in round brackets and without counter-ion and hydrate words at the end, equals one of the drug's own names, and no other drug has that name. A name that joins ingredients (with `/`, `+` or "and") never counts. Esters keep their name, so fluticasone propionate and fluticasone furoate stay apart. There is no hand-made list of extra names.
- **Several codes for one drug** (such as an inhaled and a nasal form) are added together, and the number of codes is shown.
- **Quarter:** the sum of its three months. A quarter where the drug has no row in all three months has no value and is shown as a gap, never as zero. A quarter with a row in one or two months counts the rows that exist, because PCA lists only what was dispensed.
- **Start:** the first quarter in which the drug has a row. Later quarters without a row are gaps.
- **Rounding:** items are whole numbers. Cost is rounded half up to whole pounds after adding.
- **Checks:** every month must return all its rows; the sum over all substances in a month must equal the total that the same table gives in a separate query, to the penny.
- **What it does not say:** nothing about demand in Thailand, hospital use, prices paid after discounts, or a forecast.

## For both

- A drug without a match stays without the row. Nothing is estimated.
- The Rust core and the TypeScript reader must return the same rows.
- The counts in this section are filled in after the build: see [the data README](../../data-pack/g3/b/README.md).

## Added during the build

- **Supplements without a date.** Two approved supplements have no date in FDA's file (NDA214012 supplement 20 and NDA215866 supplement 52). They count as supplements and give no "latest" date. An approved original without a date would stop the build; there is none.
- **Letter addresses.** Some addresses in FDA's file are two addresses pasted together. A row with such an address gets no letter link. Nothing is repaired.
