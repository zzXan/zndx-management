import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { windowsBuilderArgs } from '../scripts/package-windows.mjs';

const configUrl = new URL('../electron-builder.windows.json', import.meta.url);

test('安装包命令以应用暂存目录为输入，指定 x64 NSIS 并禁止发布', async () => {
  const root = join(process.cwd(), 'fixture project');
  const stage = join(root, 'release', 'stage-abc');
  const args = windowsBuilderArgs(root, stage);
  assert.deepEqual(args, ['--projectDir', stage, '--config', join(root, 'electron-builder.windows.json'), '--win', 'nsis', '--x64', '--publish', 'never', `--config.directories.output=${join(root, 'release', 'windows')}`]);
  const config = JSON.parse(await readFile(configUrl, 'utf8'));
  assert.deepEqual(config.files, ['dist/**/*', 'dist-electron/**/*', 'package.json']);
  assert.equal(config.nsis.perMachine, false);
  assert.equal(config.nsis.allowElevation, false);
  assert.equal(config.nsis.oneClick, false);
  assert.equal(config.win.artifactName, 'ZhongnanBuilding-${version}-win-${arch}-setup.${ext}');
});
