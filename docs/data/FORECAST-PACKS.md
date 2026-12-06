# NHS secondary-care forecast packs

The demo packs in [the forecast pack directory](../../app/src/lib/forecast/packs/) describe monthly medicine issues for 12 public virtual medicinal products (VMPs) in England's NHS secondary care. Each pair contains a detailed `.fan.json` and a corresponding `.forecast.json` in `mw-forecast/0.2.0` format. The records use stock-control issue quantities in the named VMP unit. They do not measure supplier sales, prescriptions, patient consumption or Thai demand.

The inputs span April 2019 to March 2026. A public-source rule selects six high-volume stable products from different recorded unit groups, three intermittent tablet products and three declining tablet products. Chronos-2 produces the monthly median and the 50%, 80% and 95% ranges for months 1–12. A rolling-origin refit uses mature public revised data through March 2026. Each fan names which target months had elapsed or were underway on 6 December 2026.

The earlier sealed E1F study found pooled 80% coverage within tolerance through month 12 at the tested horizons. Its joint interval usefulness result reached month 6 and its point-skill result reached month 30. The monthly zones follow these limits. Months 13–30 display indicative points and months 31–36 display scenario points. All ranges after month 12 assume square-root horizon growth with an explicit width floor. Coverage for individual VMPs or the refit has not been established.

Persistence is the estimated probability that total recorded issues in January–December 2027 reach 80% of the origin's trailing-year total. Both models use errors of complete annual totals from the same lead time. Damped ETS had the lowest sealed Brier loss at the shorter E1F lead. This longer lead is a transfer of the method and has no sealed performance estimate.

The companion records assume a 2026-Q4 launch for illustration. Each annual market value from 2027 to 2031 is labelled as a scenario. The centre sums monthly points and repeats their last 12-month cycle beyond month 36. The displayed bounds use direct annual errors and a documented widening assumption. Entrant share, entrant units, unit price and gross value are unavailable.

## NHSBSA Finalised SCMD

Data source and attribution: NHS Business Services Authority, *Finalised Secondary Care Medicines Data (SCMD) with indicative price*, NHSBSA Open Data, accessed 6 December 2026. Contains public sector information licensed under the Open Government Licence v3.0. Reuse and adaptation, including commercial use, require attribution and the applicable licence terms. The individual public CSV resources, retrieval dates and SHA-256 digests are listed in each fan pack. [NHSBSA dataset and reuse guidance](https://opendata.nhsbsa.net/dataset/finalised-secondary-care-medicines-data-scmd-with-indicative-price). [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/)

The analysis uses the Chronos-2 machine-learning model. NHSBSA has not reviewed or approved this analysis. The pinned Chronos-2 checkpoint is licensed under Apache-2.0. The product pack distributes derived results and source references. [Chronos-2 model card and checkpoint](https://huggingface.co/amazon/chronos-2/tree/95a9710e2596287d08352589f42634fa5abdf0a7)
