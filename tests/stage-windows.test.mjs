import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stageWindowsApp } from '../scripts/stage-windows.mjs';

test('Windows 暂存只复制运行所需文件，不携带测试和开发依赖', async () => {
  const root = await mkdtemp(join(tmpdir(), 'zhongnan-stage-'));
  try {
    const replayFiles = ['dist-electron/peoplecounter-replay.js', 'dist-electron/peoplecounter-frame.mjs', 'dist-electron/direction-settings.mjs', 'dist-electron/camera-settings.mjs', 'dist-electron/camera-vault.js', 'resources/peoplecounter/replay.py'];
    const omitted = ['tests/electron.spec.ts', 'node_modules/test/index.js', 'dist-electron/test-dashboard-source.js',
      'resources/peoplecounter/live.sqlite3', 'resources/peoplecounter/private.avi', 'resources/peoplecounter/.venv/pyvenv.cfg'];
    for (const file of ['dist/index.html', 'dist/assets/ui.js', 'dist-electron/main.js', 'dist-electron/preload.cjs', 'dist-electron/window-policy.mjs', 'dist-electron/demo-dashboard.mjs', 'dist-electron/peoplecounter-import.mjs', ...replayFiles, ...omitted]) {
      await mkdir(join(root, file, '..'), { recursive: true });
      await writeFile(join(root, file), 'fixture');
    }
    await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'zhongnanbuilding', version: '0.1.0', type: 'module', main: 'dist-electron/main.js', dependencies: { test: '1' } }));
    const stage = await stageWindowsApp(root);
    const app = JSON.parse(await readFile(join(stage, 'package.json'), 'utf8'));
    assert.equal(app.main, 'dist-electron/main.js');
    assert.equal(app.type, 'module');
    assert.equal(app.dependencies, undefined);
    assert.equal(await readFile(join(stage, 'dist/assets/ui.js'), 'utf8'), 'fixture');
    for (const file of replayFiles) assert.equal(await readFile(join(stage, file), 'utf8'), 'fixture');
    for (const file of omitted) {
      await assert.rejects(readFile(join(stage, file)), { code: 'ENOENT' });
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});
