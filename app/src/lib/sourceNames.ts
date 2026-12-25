/** Readable names for the source identifiers of the evidence pack. */
interface Named { sourceId: string; issuer?: string | null }

const NAMES: [RegExp, string][] = [
  [/^fda-orange-book$/, "FDA Orange Book"],
  [/^fda-orange-book\/(.+)$/, "FDA Orange Book"],
  [/^(US(?:RE)?\d.*)$/, "Google Patents"],
  [/^(NCT\d+)$/, "ClinicalTrials.gov"],
  [/^chembl\d*$/, "ChEMBL"],
  [/^chembl\d*\/(.+)$/, "ChEMBL"],
  [/^hsa$/, "Singapore HSA register"],
  [/^hsa-catalogue-coverage$/, "Market Window coverage note"],
  [/^psg$/, "FDA product-specific guidances"],
  [/^shortage$/, "FDA drug shortages"],
  [/^cms$/, "CMS State Drug Utilization Data"],
  [/^drugs-at-fda$/, "Drugs@FDA"],
  [/^nhsbsa-pca$/, "NHSBSA Prescription Cost Analysis"],
  [/^wdi$/, "World Bank indicators"],
  [/^th-median-price$/, "Thai median price notice"],
  [/^th-essential-medicines$/, "Thai National List of Essential Medicines"],
];

function match(source: Named): { name: string; record: string } {
  for (const [pattern, name] of NAMES) {
    const found = pattern.exec(source.sourceId);
    if (found) return { name, record: found[1] ?? "" };
  }
  return { name: source.issuer || source.sourceId, record: "" };
}

/** The publisher or dataset, for a short list. */
export const sourceName = (source: Named): string => match(source).name;

/** The publisher or dataset with its record number, for an exact reference. */
export function sourceLabel(source: Named): string {
  const { name, record } = match(source);
  return record ? `${name}, ${record.replace("/", " ")}` : name;
}
