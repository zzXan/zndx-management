import fs from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
const [referenceFile, actualFile, outputDirectory = 'artifacts/comparison'] = process.argv.slice(2);
if (!referenceFile || !actualFile) throw new Error('Usage: node scripts/compare.mjs reference.png actual.png [output-dir]');
const reference = PNG.sync.read(fs.readFileSync(referenceFile));
const actual = PNG.sync.read(fs.readFileSync(actualFile));
const normalized = new PNG({ width: actual.width, height: actual.height });
for (let y = 0; y < actual.height; y++) for (let x = 0; x < actual.width; x++) {
  const source = (Math.min(reference.height - 1, Math.floor(y * reference.height / actual.height)) * reference.width + Math.min(reference.width - 1, Math.floor(x * reference.width / actual.width))) * 4;
  reference.data.copy(normalized.data, (y * actual.width + x) * 4, source, source + 4);
}
const diff = new PNG({ width: actual.width, height: actual.height });
const changed = pixelmatch(normalized.data, actual.data, diff.data, actual.width, actual.height, { threshold: 0.1, includeAA: false });
fs.mkdirSync(outputDirectory, { recursive: true });
fs.writeFileSync(path.join(outputDirectory, 'reference-normalized.png'), PNG.sync.write(normalized));
fs.writeFileSync(path.join(outputDirectory, 'diff.png'), PNG.sync.write(diff));
const regions = [];
for (let top = 0; top < actual.height; top += 128) for (let left = 0; left < actual.width; left += 128) {
  const width = Math.min(128, actual.width - left), height = Math.min(128, actual.height - top);
  const first = new Uint8Array(width * height * 4), second = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    first.set(normalized.data.subarray(((top + row) * actual.width + left) * 4, ((top + row) * actual.width + left + width) * 4), row * width * 4);
    second.set(actual.data.subarray(((top + row) * actual.width + left) * 4, ((top + row) * actual.width + left + width) * 4), row * width * 4);
  }
  regions.push({ left, top, width, height, changed: pixelmatch(first, second, null, width, height, { threshold: 0.1 }) });
}
const report = { referenceFile, actualFile, referenceSize: [reference.width, reference.height], actualSize: [actual.width, actual.height], normalization: 'nearest-neighbor scale to actual dimensions; original unchanged', threshold: 0.1, changedPixels: changed, changedRatio: changed / (actual.width * actual.height), worstRegions: regions.sort((a, b) => b.changed - a.changed).slice(0, 12), accepted: false, note: 'Visual difference measurement only; not automatic acceptance' };
fs.writeFileSync(path.join(outputDirectory, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
