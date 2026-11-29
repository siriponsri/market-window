// A drug's display label comes from the released roster key components: names first, UNII otherwise.
export function drugLabel(names: string[], uniis: string[]): string {
  return names.length ? names.join(" + ") : `UNII ${uniis.join(" + ")}`;
}
