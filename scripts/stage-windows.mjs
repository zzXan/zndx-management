import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const mainFiles = ['main.js', 'preload.cjs', 'window-policy.mjs', 'demo-dashboard.mjs', 'peoplecounter-import.mjs',
  'peoplecounter-replay.js', 'peoplecounter-frame.mjs', 'direction-settings.mjs', 'camera-settings.mjs', 'camera-vault.js'];
const replayBridge = join('resources', 'peoplecounter', 'replay.py');

export async function stageWindowsApp(root = fileURLToPath(new URL('../', import.meta.url))) {
  const { name, version, description, type, main } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  if (type !== 'module' || main !== 'dist-electron/main.js') throw new Error('Unexpected application entry point');
  const output = join(root, 'release');
  await mkdir(output, { recursive: true });
  const stage = await mkdtemp(join(output, 'stage-'));
  try {
    await readFile(join(root, 'dist', 'index.html'));
    await cp(join(root, 'dist'), join(stage, 'dist'), { recursive: true });
    for (const file of mainFiles) {
      const target = join(stage, 'dist-electron', file);
      await mkdir(dirname(target), { recursive: true });
      await cp(join(root, 'dist-electron', file), target);
    }
    await mkdir(dirname(join(stage, replayBridge)), { recursive: true });
    await cp(join(root, replayBridge), join(stage, replayBridge));
    await writeFile(join(stage, 'package.json'), JSON.stringify({ name, version, description, type, main, productName: '中南大楼智能综合系统' }, null, 2) + '\n');
    return stage;
  } catch (error) {
    await rm(stage, { recursive: true, force: true });
    throw error;
  }
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  console.log(await stageWindowsApp());
}
