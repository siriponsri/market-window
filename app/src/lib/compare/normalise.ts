// Normalisation rules shared by the answer checker and its tests.
// The holder rule matches the frozen H2H declaration (D122): lower case, punctuation
// removed, trailing legal suffix tokens removed. Patent numbers keep digits only with
// leading zeros stripped. Ingredient containment is whole-token after punctuation cleanup.

export const LEGAL_SUFFIXES: ReadonlySet<string> = new Set([
  "inc", "incorporated", "llc", "l", "c", "ltd", "limited", "pvt", "private",
  "co", "company", "corp", "corporation", "plc", "lp", "llp", "gmbh", "ag",
  "sa", "s", "a", "nv", "n", "v", "bv", "b", "v", "ab", "as", "oy", "srl",
  "spa", "kg", "kgaa", "pte", "sdn", "bhd",
]);

export function normaliseIngredientName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Patent number comparison key: digits only, leading zeros removed (US/kind codes ignored). */
export function normalisePatentNumber(value: string): string {
  // Drop a trailing kind code (B1, B2, A1, E) first so its digit is not kept.
  const withoutKind = value.trim().replace(/(\d)[\s-]*[A-Za-z]\d?$/, "$1");
  const digits = withoutKind.replace(/\D+/g, "").replace(/^0+/, "");
  return digits || value.replace(/\D+/g, "");
}

/** ANDA sponsor comparison key, identical to the H2H truth script. */
export function normaliseHolderName(value: string): string {
  const cleaned = value
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ");
  const tokens = cleaned.split(/\s+/).filter(Boolean);
  while (tokens.length > 0 && LEGAL_SUFFIXES.has(tokens[tokens.length - 1])) tokens.pop();
  return tokens.join(" ");
}

function ingredientTokens(text: string): string[] {
  return normaliseIngredientName(text).replace(/[^a-z0-9]+/g, " ").split(/\s+/).filter(Boolean);
}

/** Whole-token containment of an ingredient name inside free text. */
export function containsIngredient(text: string, ingredient: string): boolean {
  const hay = ingredientTokens(text).join(" ");
  const needle = ingredientTokens(ingredient).join(" ");
  if (!hay || !needle) return false;
  return ` ${hay} `.includes(` ${needle} `);
}
