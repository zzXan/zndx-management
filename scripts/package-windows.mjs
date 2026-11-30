import { spawnSync } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { stageWindowsApp } from './stage-windows.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const requiredBuilderVersion = '26.18.0';

export function windowsBuilderArgs(projectRoot, stage) {
  return ['--projectDir', stage, '--config', join(projectRoot, 'electron-builder.windows.json'),
    '--win', 'nsis', '--x64', '--publish', 'never',
    `--config.directories.output=${join(projectRoot, 'release', 'windows')}`];
}

async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') {
    throw new Error('Windows NSIS 构建须在 Windows x64 Node.js 环境执行。');
  }
  const require = createRequire(import.meta.url);
  let manifestPath;
  try { manifestPath = require.resolve('electron-builder/package.json'); }
  catch { throw new Error(`缺少 electron-builder ${requiredBuilderVersion}；请按 README 安装。`); }
  const builder = require(manifestPath);
  if (builder.version !== requiredBuilderVersion || typeof builder.bin?.['electron-builder'] !== 'string') {
    throw new Error(`需要 electron-builder ${requiredBuilderVersion}。`);
  }
  const electronVersion = require('electron/package.json').version;
  const stage = await stageWindowsApp(root);
  try {
    const cli = resolve(manifestPath, '..', builder.bin['electron-builder']);
    const result = spawnSync(process.execPath, [cli, ...windowsBuilderArgs(root, stage),
      `--config.electronVersion=${electronVersion}`], { cwd: root, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`NSIS 构建失败（${result.signal ?? result.status}）。`);
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try { await main(); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
