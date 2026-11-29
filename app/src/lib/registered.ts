// Registered LOE-Bench values, quoted exactly (claim register in docs/prd/PRD-v2.md section 1).
// Shown only with their context: cohort result, one review in five, 24 months.
export const REGISTERED = {
  recall: "66.85%",
  precision: "26.62%",
  gain: "+20.37",
  gainCi: "+14.37 to +26.16",
} as const;

export const LINKS = {
  card: "https://github.com/siriponsri/loe-bench-readout/blob/b78c774/docs/loe-bench/BENCHMARK-CARD.md",
  release: "https://doi.org/10.5281/zenodo.24629100",
  registration: "https://api.osf.io/v2/schema_responses/6b0abacc9917f6722859f5ec/",
} as const;
