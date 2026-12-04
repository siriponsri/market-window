// The synthetic dossier edition behind the Market forecast panel and the evidence locator view. No reader
// is wired yet, so both views load these fixtures under a visible notice. One session flag lets a person
// preview a stale binding; it resets on reload and exists only for the synthetic edition.

import editionJson from "./fixture.synthetic.json";
import forecastJson from "../forecast/fixture.synthetic.json";
import locatorJson from "../locator/fixture.synthetic.json";
import { bindEdition, checkEdition, type Binding, type CaseBinding, type DossierEdition } from "./contract.ts";
import { checkForecast, type ForecastRecord } from "../forecast/contract.ts";
import { checkLocatorPack, type LocatorPack } from "../locator/contract.ts";

export const preview = $state({ stale: false });

export type Bundle =
  | { ok: false; errors: string[] }
  | { ok: true; edition: DossierEdition; forecast: ForecastRecord; pack: LocatorPack; binding: Binding };

/** Validate every record, then decide whether they belong together. `liveBinding` is the live case. */
export function resolveBundle(editionValue: unknown, forecastValue: unknown, packValue: unknown, liveBinding: (edition: DossierEdition) => CaseBinding): Bundle {
  const e = checkEdition(editionValue);
  const f = checkForecast(forecastValue);
  const p = checkLocatorPack(packValue);
  const errors = [...(e.ok ? [] : e.errors.map((x) => `edition: ${x}`)), ...(f.ok ? [] : f.errors.map((x) => `forecast: ${x}`)), ...(p.ok ? [] : p.errors.map((x) => `locator: ${x}`))];
  if (!e.ok || !f.ok || !p.ok) return { ok: false, errors };
  return { ok: true, edition: e.edition, forecast: f.record, pack: p.pack, binding: bindEdition(e.edition, { current: liveBinding(e.edition), forecast: f.record, pack: p.pack }) };
}

/** The live case is the edition's own binding, unless the stale preview is on. */
export function syntheticBundle(): Bundle {
  return resolveBundle(editionJson, forecastJson, locatorJson, (edition) =>
    preview.stale ? { ...edition.binding, packetSha256: "0".repeat(64) } : edition.binding);
}
