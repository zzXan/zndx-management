import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/** @typedef {[number, number]} Point */
/** @typedef {{ a: Point, b: Point, forward: boolean }} DirectionLine */
/** @typedef {{ left: number, top: number, right: number, bottom: number }} CountRegion */
/** @typedef {{ line: DirectionLine | null, region: CountRegion | null }} CountSettings */

/** @param {string} source */
const sourceHash = source => createHash('sha256').update(source.trim(), 'utf8').digest('hex');
/** @param {string} folder @param {string} source */
const settingsPath = (folder, source) => join(folder, `${sourceHash(source)}.json`);

/** @param {unknown} p @returns {p is Point} */
const validPoint = p => Array.isArray(p) && p.length === 2 && Array.from(p).every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 1);

/** @param {unknown} value @returns {DirectionLine | null} */
function validate(value) {
  if (value === null) return null;
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid direction line');
  const { a, b, forward, ...extra } = /** @type {Record<string, unknown>} */ (value);
  if (Object.keys(extra).length || !validPoint(a) || !validPoint(b) || typeof forward !== 'boolean' || Math.hypot(a[0]-b[0], a[1]-b[1]) < .01) {
    throw new Error('Invalid direction line');
  }
  return { a, b, forward };
}

/** @param {unknown} value @returns {CountSettings} */
function validateSettings(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid count settings');
  const { line, region, ...extra } = /** @type {Record<string, unknown>} */ (value);
  if (Object.keys(extra).length) throw new Error('Invalid count settings');
  if (region === null) return { line: validate(line), region };
  if (!region || typeof region !== 'object' || Array.isArray(region)) throw new Error('Invalid count region');
  const { left, top, right, bottom, ...rest } = /** @type {Record<string, unknown>} */ (region);
  const a = [left, top], b = [right, bottom];
  if (Object.keys(rest).length || !validPoint(a) || !validPoint(b) || b[0]-a[0] < .01 || b[1]-a[1] < .01) {
    throw new Error('Invalid count region');
  }
  return { line: validate(line), region: { left: a[0], top: a[1], right: b[0], bottom: b[1] } };
}

/** @param {string} folder @param {string} source @returns {Promise<CountSettings>} */
export async function readCountSettings(folder, source) {
  const file = await open(settingsPath(folder, source), 'r').catch(error => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (!file) return { line: null, region: null };
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > 2048) throw new Error('Invalid direction settings file');
    const buffer = Buffer.alloc(2049);
    let size = 0;
    while (size < buffer.length) {
      const { bytesRead } = await file.read(buffer, size, buffer.length - size, size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > 2048) throw new Error('Invalid direction settings size');
    const saved = JSON.parse(buffer.toString('utf8', 0, size));
    return saved && Object.hasOwn(saved, 'region') ? validateSettings(saved) : { line: validate(saved), region: null };
  } finally { await file.close(); }
}

/** @param {string} folder @param {string} source @param {unknown} value */
export async function saveCountSettings(folder, source, value) {
  const settings = validateSettings(value);
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const temp = join(folder, `${randomUUID()}.tmp`);
  try {
    await writeFile(temp, JSON.stringify(settings) + '\n', { flag: 'wx', mode: 0o600 });
    await rename(temp, settingsPath(folder, source));
  } finally { await rm(temp, { force: true }); }
}

/** @param {string} folder @param {string} job @param {string} source */
export async function stageDirection(folder, job, source) {
  // Fail rather than silently counting the entire frame if a saved region is damaged.
  const { line, region } = await readCountSettings(folder, source);
  if (!line && !region) return;
  const folderInJob = join(job, 'PeopleCounter');
  await mkdir(folderInJob, { mode: 0o700 });
  if (line) await writeFile(join(folderInJob, 'direction-lines.json'), JSON.stringify({
    source_hash: sourceHash(source), lines: [{ id: 'desktop-line', name: '方向计数', ...line }],
  }), { flag: 'wx', mode: 0o600 });
  if (region) await writeFile(join(folderInJob, 'count-region.json'), JSON.stringify(region), { flag: 'wx', mode: 0o600 });
}
