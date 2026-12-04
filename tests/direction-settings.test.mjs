import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readCountSettings, saveCountSettings, stageDirection } from '../electron/direction-settings.mjs';

const camera = 'rtsp://user:***@127.0.0.1/a';
const line = { a: [.1,.5], b: [.9,.5], forward: true };
test('方向线按摄像头隔离，使用 Python worker 的配置协议', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'direction-settings-'));
  try {
    const settings = join(dir, 'settings');
    const job = await mkdtemp(join(dir, 'job-'));
    assert.equal((await readCountSettings(settings, camera)).line, null);
    await saveCountSettings(settings, camera, { line, region: null });
    assert.deepEqual((await readCountSettings(settings, camera)).line, line);
    assert.equal((await readCountSettings(settings, camera + 'b')).line, null);
    await stageDirection(settings, job, camera);
    const json = await readFile(join(job, 'PeopleCounter', 'direction-lines.json'), 'utf8');
    assert.ok(!json.includes('fixture-only'));
    assert.match(JSON.parse(json).source_hash, /^[\da-f]{64}$/);
    assert.deepEqual(JSON.parse(json).lines, [{ id:'desktop-line', name:'方向计数', ...line }]);
    for (const invalid of [{ ...line, b: line.a }, { ...line, a:[-1, 0] }, { ...line, forward:'yes' }, { ...line, source: camera }]) {
      await assert.rejects(saveCountSettings(settings, camera, { line: invalid, region: null }));
    }
    assert.deepEqual((await readCountSettings(settings, camera)).line, line);
    await saveCountSettings(settings, camera, { line: null, region: null });
    assert.equal((await readCountSettings(settings, camera)).line, null);
  } finally { await rm(dir, { recursive:true, force:true }); }
});
