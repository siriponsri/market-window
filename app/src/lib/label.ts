// A drug's display label. Pack 1.1.0 supplies `display_name` (FDA preferred term, or the released
// roster name for the 28 identities without a UNII). Without it, fall back to the roster key
// components: names first, UNII otherwise.
export function drugLabel(names: string[], uniis: string[]): string {
  return names.length ? names.join(" + ") : `UNII ${uniis.join(" + ")}`;
}

export function nameOf(drug: { display_name?: string; normalized_names: string[]; active_moiety_unii: string[] }): string {
  return drug.display_name && drug.display_name.trim() !== "" ? drug.display_name : drugLabel(drug.normalized_names, drug.active_moiety_unii);
}
