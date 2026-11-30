import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const repo = fileURLToPath(new URL("../../../", import.meta.url));
const scratch = resolve(repo, "../_scratch/g5");
export const sentinels = {
  portfolio: "MWG5-PRIVATE-PORTFOLIO-43Q",
  sales: "MWG5-PRIVATE-SALES-13X",
  unit_price: "MWG5-PRIVATE-UNIT-PRICE-28C",
  cost: "MWG5-PRIVATE-COST-57D",
  filename: "MWG5-PRIVATE-FILENAME-63L.json",
  scenario: "MWG5-PRIVATE-SCENARIO-83Z",
  notes: "MWG5-PRIVATE-NOTES-41K",
};

export async function stagePack(catalog = "fictional") {
  let source = join(repo, "data-pack/fixtures/replay-v1/default");
  if (catalog === "track-a") {
    assert.ok(process.env.MW_G5_NAMED_PACK, "Set MW_G5_NAMED_PACK to the pinned Track A 1.1.0 public pack");
    source = resolve(process.env.MW_G5_NAMED_PACK);
  }
  await mkdir(scratch, { recursive: true });
  const root = await mkdtemp(join(scratch, catalog + "-"));
  assert.ok(relative(scratch, root) && dirname(root) === scratch);
  await cp(source, join(root, "pack"), { recursive: true });
  await cp(join(repo, "data-pack/fixtures/historical-replay-v1"), join(root, "replay"), { recursive: true });
  await mkdir(join(root, "local-data"));
  await writeFile(join(root, "local-data", sentinels.filename), JSON.stringify(sentinels));
  return root;
}
