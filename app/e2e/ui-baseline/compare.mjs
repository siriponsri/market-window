import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

if (process.argv.length !== 4) throw new Error("Usage: node compare.mjs BASELINE REPEAT");
const [baseline, repeat] = process.argv.slice(2).map((path) => resolve(path));
const readManifest = async (dir) => JSON.parse(await readFile(join(dir, "manifest.json"), "utf8"));
const [a, b] = await Promise.all([readManifest(baseline), readManifest(repeat)]);
for (const key of ["baseSha", "browser", "os", "dpr", "pack", "packManifestSha256", "states"]) {
  if (JSON.stringify(a[key]) !== JSON.stringify(b[key])) throw new Error(`Manifests differ in ${key}`);
}
const entries = new Map(b.captures.map((item) => [item.key, item]));
if (entries.size !== a.captures.length) throw new Error("Capture inventory sizes differ");

const browser = await chromium.launch();
const pairs = [];
try {
  const page = await browser.newPage();
  for (const first of a.captures) {
    const { key } = first;
    const second = entries.get(key);
    if (!second || first.status !== "PASS" || second.status !== "PASS") {
      pairs.push({ key, ratio: null, error: "Missing or failed capture" });
      continue;
    }
    if (JSON.stringify(first.fonts) !== JSON.stringify(second.fonts)) {
      pairs.push({ key, ratio: null, error: "Loaded fonts differ" });
      continue;
    }
    const [left, right] = await Promise.all([readFile(join(baseline, key)), readFile(join(repeat, key))]);
    if (left.equals(right)) {
      pairs.push({ key, differentPixels: 0, totalPixels: left.readUInt32BE(16) * left.readUInt32BE(20), ratio: 0 });
      continue;
    }
    const result = await page.evaluate(async (encoded) => {
      const images = await Promise.all(encoded.map(async (source) => {
        const image = new Image();
        image.src = "data:image/png;base64," + source;
        await image.decode();
        return image;
      }));
      const [left, right] = images;
      if (left.width !== right.width || left.height !== right.height) {
        return { ratio: null, error: "Image sizes differ", left: [left.width, left.height], right: [right.width, right.height] };
      }
      const canvas = document.createElement("canvas");
      canvas.width = left.width;
      // Bound readback memory for long research pages.
      canvas.height = 256;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      let differentPixels = 0;
      for (let y = 0; y < left.height; y += canvas.height) {
        const height = Math.min(canvas.height, left.height - y);
        const [a, b] = images.map((image) => {
          ctx.clearRect(0, 0, canvas.width, height);
          ctx.drawImage(image, 0, y, canvas.width, height, 0, 0, canvas.width, height);
          return new Uint32Array(ctx.getImageData(0, 0, canvas.width, height).data.buffer);
        });
        for (let i = 0; i < a.length; i++) {
          if (a[i] !== b[i]) differentPixels++;
        }
      }
      const totalPixels = left.width * left.height;
      return { differentPixels, totalPixels, ratio: differentPixels / totalPixels };
    }, [left.toString("base64"), right.toString("base64")]);
    pairs.push({ key, ...result });
  }
} finally {
  await browser.close();
}
const compared = pairs.filter(({ ratio }) => ratio !== null);
const summary = {
  compared: compared.length,
  identical: compared.filter(({ ratio }) => ratio === 0).length,
  incomparable: pairs.length - compared.length,
  maxRatio: compared.length ? Math.max(...compared.map(({ ratio }) => ratio)) : null,
  meanRatio: compared.length ? compared.reduce((sum, { ratio }) => sum + ratio, 0) / compared.length : null,
};
await writeFile(join(repeat, "noise.json"), JSON.stringify({ summary, pairs }, null, 2) + "\n");
console.log(JSON.stringify(summary));
if (summary.incomparable) process.exitCode = 1;
