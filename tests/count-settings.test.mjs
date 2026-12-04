import { createHash } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readCountSettings, saveCountSettings, stageDirection } from '../electron/direction-settings.mjs';

const source = 'rtsp://127.0.0.1/test';
const line = { a: [.1,.5], b: [.9,.5], forward: false };
const region = { left: .2, top: .3, right: .8, bottom: .9 };
test('计数区域与方向按摄像头保存，兼容旧配置并在启动时暂存', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'zn-count-'));
  try {
    const settings = join(folder, 'settings');
    await mkdir(settings);
    const key = createHash('sha256').update(source).digest('hex');
    await writeFile(join(settings, `${key}.json`), JSON.stringify(line));
    assert.deepEqual(await readCountSettings(settings, source), { line, region: null });
    await saveCountSettings(settings, source, { line, region });
    assert.deepEqual(await readCountSettings(settings, source), { line, region });
    assert.deepEqual(await readCountSettings(settings, source + '2'), { line: null, region: null });
    const job = await mkdtemp(join(folder, 'job-'));
    await stageDirection(settings, job, source);
    assert.deepEqual(JSON.parse(await readFile(join(job, 'PeopleCounter', 'count-region.json'), 'utf8')), region);
    for (const invalid of [{ ...region, right: region.left }, { ...region, left: -1 }, { ...region, top: NaN }, { ...region, bottom: .301 }, { ...region, extra: 0 }]) {
      await assert.rejects(saveCountSettings(settings, source, { line, region: invalid }));
    }
    assert.deepEqual(await readCountSettings(settings, source), { line, region });
    await saveCountSettings(settings, source, { line: null, region });
    const regionOnlyJob = await mkdtemp(join(folder, 'job-'));
    await stageDirection(settings, regionOnlyJob, source);
    await assert.rejects(readFile(join(regionOnlyJob, 'PeopleCounter', 'direction-lines.json')), { code: 'ENOENT' });
    assert.deepEqual(JSON.parse(await readFile(join(regionOnlyJob, 'PeopleCounter', 'count-region.json'), 'utf8')), region);
    await saveCountSettings(settings, source, { line, region: null });
    const unfiltered = await mkdtemp(join(folder, 'job-'));
    await stageDirection(settings, unfiltered, source);
    await assert.rejects(readFile(join(unfiltered, 'PeopleCounter', 'count-region.json')), { code: 'ENOENT' });
  } finally { await rm(folder, { recursive: true, force: true }); }
});