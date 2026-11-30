import { spawnSync } from 'node:child_process';
const result = spawnSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '--project=electron'], { stdio: 'inherit', env: { ...process.env, ELECTRON_TEST: '1' } });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
