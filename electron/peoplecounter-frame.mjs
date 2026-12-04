import { buildPeopleCounterSnapshot } from './peoplecounter-import.mjs';

export const maxReplayLine = 720 * 1024;
const maxJpegBytes = 512 * 1024;

/** Validate worker output before sharing any part with the renderer. @param {string} line @param {'replay'|'camera'} kind */
export function parseReplayFrame(line, kind = 'replay') {
  const fail = () => { throw new Error('Invalid PeopleCounter replay frame'); };
  if (line.length > maxReplayLine) return fail();
  const { date, total, hours, jpeg, position, crossings } = JSON.parse(line);
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) return fail();
  if (!Array.isArray(hours) || hours.length !== 24 || !Number.isSafeInteger(total) ||
      !hours.some(value => value !== null) ||
      hours.some(value => value !== null && (!Number.isSafeInteger(value) || value < 0)) ||
      hours.reduce((sum, value) => sum + (value ?? 0), 0) !== total) return fail();
  if (typeof jpeg !== 'string' || jpeg.length > Math.ceil(maxJpegBytes / 3) * 4) return fail();
  const bytes = Buffer.from(jpeg, 'base64');
  if (bytes.length < 4 || bytes.length > maxJpegBytes || bytes.toString('base64') !== jpeg ||
      bytes.readUInt16BE(0) !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return fail();
  if (position !== undefined && (typeof position !== 'number' || !Number.isFinite(position) || position < 0)) return fail();
  if (crossings !== undefined && (!Number.isSafeInteger(crossings) || crossings < 0)) return fail();
  return { position: /** @type {number | undefined} */ (position), crossings: /** @type {number | undefined} */ (crossings), snapshot: buildPeopleCounterSnapshot(date, total, hours, kind), preview: `data:image/jpeg;base64,${jpeg}` };
}