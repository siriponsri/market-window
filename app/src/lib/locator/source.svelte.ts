// Which pack the evidence locator shows. The real FiNE-Patents sample is the default. The synthetic
// example is the one bound to the synthetic dossier edition, so the forecast panel link selects it.
export const locSource = $state<{ which: "real" | "synthetic"; index: number }>({ which: "real", index: 0 });
