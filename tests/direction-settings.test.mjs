import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readDirection, saveDirection, stageDirection } from '../electron/direction-settings.mjs';

const camera = 'rtsp://user:fixture-only@127.0.0.1/a';
const line = { a: [.1,.5], b: [.9,.5], forward: true };
test('方向线按摄像头隔离，使用 Python worker 的配置协议', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'direction-settings-'));
  try {
    const settings = join(dir, 'settings');
    const job = await mkdtemp(join(dir, 'job-'));
    assert.equal(await readDirection(settings, camera), null);
    await saveDirection(settings, camera, line);
    assert.deepEqual(await readDirection(settings, camera), line);
    assert.equal(await readDirection(settings, camera + 'b'), null);
    await stageDirection(settings, job, camera);
    const json = await readFile(join(job, 'PeopleCounter', 'direction-lines.json'), 'utf8');
    assert.ok(!json.includes('fixture-only'));
    assert.match(JSON.parse(json).source_hash, /^[\da-f]{64}$/);
    assert.deepEqual(JSON.parse(json).lines, [{ id:'desktop-line', name:'方向计数', ...line }]);
    for (const invalid of [{ ...line, b: line.a }, { ...line, a:[-1, 0] }, { ...line, forward:'yes' }, { ...line, source: camera }]) {
      await assert.rejects(saveDirection(settings, camera, invalid));
    }
    assert.deepEqual(await readDirection(settings, camera), line);
    await saveDirection(settings, camera, null);
    assert.equal(await readDirection(settings, camera), null);
  } finally { await rm(dir, { recursive:true, force:true }); }
});
