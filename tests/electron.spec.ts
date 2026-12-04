/// <reference path="../src/types/desktop.d.ts" />
import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { demoDashboard } from '../electron/demo-dashboard.mjs';
import { stageWindowsApp } from '../scripts/stage-windows.mjs';
import { openRtspFixture } from './fixtures/rtsp';

function appArgs(entry = path.resolve('dist-electron/main.js')) {
  return [
    ...(process.env.ELECTRON_TEST_NO_SANDBOX === '1' ? ['--no-sandbox'] : []),
    ...(process.env.ELECTRON_TEST_DISABLE_GPU === '1' ? ['--disable-gpu'] : []),
    entry,
  ];
}

test('PeopleCounter 实时：主页自动出画面，断流后清屏并恢复', async () => {
  const { PEOPLECOUNTER_REPLAY_ROOT: root, PEOPLECOUNTER_REPLAY_PYTHON: python,
    PEOPLECOUNTER_REPLAY_SAMPLE: sample, PEOPLECOUNTER_TEST_FFMPEG: ffmpeg } = process.env;
  test.skip(!root || !python || !sample || !ffmpeg, '需要现有模型环境、样例与 FFmpeg');
  // Independent limits below make startup, first frame and recovery failures distinguishable.
  test.setTimeout(160000);
  const directory = await mkdtemp(path.join(tmpdir(), 'zhongnan-rtsp-test-'));
  try {
    const stream = await openRtspFixture(sample!, ffmpeg!);
    try {
      const config = path.join(directory, 'camera.url');
      await writeFile(config, stream.url + '\n', { mode: 0o600 });
      const app = await test.step('启动实际 Electron 应用', () => electron.launch({ args: appArgs(), timeout: 45000,
        env: { ...process.env, ELECTRON_TEST: '0', ZHONGNAN_PEOPLECOUNTER_CSV: '',
          ZHONGNAN_PEOPLECOUNTER_ROOT: root!, ZHONGNAN_PEOPLECOUNTER_PYTHON: python!,
          ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: config },
      }));
      try {
        const page = await app.firstWindow({ timeout: 15000 });
        const monitor = page.getByTestId('panel-monitor');
        const image = monitor.getByRole('img', { name: '实时分析预览' });
        const total = page.getByTestId('panel-total').locator('strong');
        await test.step('首页自动显示连续视频帧与实际统计', async () => {
          await expect(total).not.toHaveText('48,732');
          await expect(image).toBeVisible({ timeout: 55000 });
          await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
          const first = await image.getAttribute('src');
          await expect.poll(() => image.getAttribute('src'), { timeout: 10000 }).not.toBe(first);
          await expect(total).toHaveText('2', { timeout: 35000 });
          await expect(monitor.getByText('实时分析中', { exact: true })).toBeVisible();
          await expect(monitor.getByRole('button', { name: '选择录像', exact: true })).toBeDisabled();
          await expect(page.getByTestId('panel-online').locator('strong')).toHaveText('—');
          await expect(page.getByTestId('panel-entries').locator('strong')).toHaveText('—');
          expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getContentSize())).toEqual([1648, 928]);
          await page.evaluate(() => document.fonts.ready.then(() => true));
          await page.screenshot({ path: 'artifacts/peoplecounter-live.png', animations: 'disabled' });
        });

        await test.step('断流时清掉旧帧并标记上次统计', async () => {
          stream.disconnect();
          await expect(monitor.getByText('连接中断，正在重连…', { exact: true })).toBeVisible({ timeout: 18000 });
          await expect(image).toHaveCount(0);
          await expect(total).toHaveText('2');
          await expect(page.getByText('● 监控统计 · 上次数据', { exact: true })).toBeVisible();
        });
        await test.step('恢复信号后自动出画', async () => {
          stream.resume();
          await expect(image).toBeVisible({ timeout: 35000 });
          expect(stream.connections).toBeGreaterThanOrEqual(2);
        });
        await test.step('停止监控后清屏并允许选择录像', async () => {
          await monitor.getByRole('button', { name: '停止监控', exact: true }).click();
          await expect(monitor.getByText('监控已停止', { exact: true })).toBeVisible({ timeout: 15000 });
          await expect(image).toHaveCount(0);
          await expect(monitor.getByRole('button', { name: '选择录像', exact: true })).toBeEnabled();
        });
      } finally { await app.close(); }
    } finally { await stream.close(); }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('实际 RTSP 检测：划定计数区域后只累计区域内的人', async ({}, info) => {
  const { PEOPLECOUNTER_REPLAY_ROOT: root, PEOPLECOUNTER_REPLAY_PYTHON: python,
    PEOPLECOUNTER_REGION_SAMPLE: sample, PEOPLECOUNTER_TEST_FFMPEG: ffmpeg } = process.env;
  test.skip(!root || !python || !sample || !ffmpeg, '需要现有模型环境与专用双人区域测试样例');
  test.setTimeout(150000);
  const directory = await mkdtemp(path.join(tmpdir(), 'zhongnan-rtsp-region-'));
  try {
    const stream = await openRtspFixture(sample!, ffmpeg!);
    try {
      const config = path.join(directory, 'camera.url');
      await writeFile(config, stream.url + '\n', { mode: 0o600 });
      const app = await electron.launch({ args: [`--user-data-dir=${path.join(directory, 'profile')}`, ...appArgs()],
        env: { ...process.env, ELECTRON_TEST: '0', ZHONGNAN_PEOPLECOUNTER_CSV: '',
          ZHONGNAN_PEOPLECOUNTER_ROOT: root!, ZHONGNAN_PEOPLECOUNTER_PYTHON: python!,
          ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: config } });
      try {
        const page = await app.firstWindow();
        const monitor = page.getByTestId('panel-monitor');
        const total = page.getByTestId('panel-total').locator('strong');
        await expect(total).toHaveText('2', { timeout: 55000 });
        await monitor.getByRole('button', { name: '计数设置' }).click();
        const dialog = page.getByRole('dialog', { name: '计数设置' });
        await expect(dialog.getByRole('button', { name: '保存', exact: true })).toBeEnabled();
        await dialog.getByRole('button', { name: '计数区域', exact: true }).click();
        const canvas = dialog.getByTestId('direction-canvas');
        await expect(canvas).toBeVisible();
        const box = (await canvas.boundingBox())!;
        await page.mouse.click(box.x + box.width * .62, box.y + box.height * .48);
        await page.mouse.click(box.x + box.width * .96, box.y + box.height * .998);
        await dialog.getByRole('button', { name: '保存', exact: true }).click();
        await expect(dialog.getByRole('status')).toContainText('已保存');
        await expect(canvas.locator('rect.count-region')).toBeVisible();
        await page.evaluate(() => document.fonts.ready.then(() => true));
        await page.screenshot({ path: info.outputPath('count-region-settings.png'), animations: 'disabled' });
        await dialog.getByRole('button', { name: '关闭' }).click();
        await monitor.getByRole('button', { name: '停止监控' }).click();
        await monitor.getByRole('button', { name: '连接监控' }).click();
        await expect(total).toHaveText('1', { timeout: 55000 });
        const preview = monitor.getByRole('img', { name: '实时分析预览' });
        const first = await preview.getAttribute('src');
        await expect.poll(() => preview.getAttribute('src'), { timeout: 15000 }).not.toBe(first);
        await expect(total).toHaveText('1');
        await page.screenshot({ path: info.outputPath('count-region-dashboard.png'), animations: 'disabled' });
      } finally { await app.close(); }
    } finally { await stream.close(); }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('计数设置通过真实 IPC 保存、读取并分别清除方向与区域', async () => {
  const directory = await mkdtemp(path.join(tmpdir(), 'zhongnan-direction-ui-'));
  try {
    const config = path.join(directory, 'camera.url');
    await writeFile(config, 'rtsp://127.0.0.1:65534/test\n');
    const app = await electron.launch({
      args: [`--user-data-dir=${path.join(directory, 'profile')}`, ...appArgs()],
      env: { ...process.env, ZHONGNAN_PEOPLECOUNTER_ROOT: '', ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: config },
    });
    try {
      const page = await app.firstWindow();
      const entry = page.getByTestId('panel-monitor').getByRole('button', { name: '计数设置', exact: true });
      await entry.click();
      const settings = page.getByRole('dialog', { name: '计数设置' });
      await expect(settings).toBeVisible();
      await expect(settings.getByRole('button', { name: '保存', exact: true })).toBeEnabled();
      await settings.getByRole('button', { name: '关闭' }).click();
      await page.evaluate(() => window.buildingDesktop!.peopleCounter.saveCountSettings({ line: { a:[.1,.5], b:[.9,.5], forward:true }, region: { left:.2, top:.3, right:.8, bottom:.9 } }));
      await entry.click();
      await settings.getByRole('button', { name: '反转方向' }).click();
      await settings.getByRole('button', { name: '保存', exact: true }).click();
      await expect(settings.getByRole('status')).toContainText('已保存');
      expect(await page.evaluate(() => window.buildingDesktop!.peopleCounter.readCountSettings())).toEqual({ line: { a:[.1,.5], b:[.9,.5], forward:false }, region: { left:.2, top:.3, right:.8, bottom:.9 } });
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.screenshot({ path: 'artifacts/direction-settings-electron.png', animations: 'disabled' });
      await settings.getByRole('button', { name: '清除计数线' }).click();
      await settings.getByRole('button', { name: '保存', exact: true }).click();
      await expect(settings.getByRole('status')).toContainText('已保存');
      expect(await page.evaluate(() => window.buildingDesktop!.peopleCounter.readCountSettings())).toEqual({ line: null, region: { left:.2, top:.3, right:.8, bottom:.9 } });
      await settings.getByRole('button', { name: '计数区域', exact: true }).click();
      await expect(settings.getByText('已划定区域。', { exact: false })).toBeVisible();
      await settings.getByRole('button', { name: '清除计数区域' }).click();
      await settings.getByRole('button', { name: '保存', exact: true }).click();
      await expect(settings.getByRole('status')).toContainText('已保存');
      expect(await page.evaluate(() => window.buildingDesktop!.peopleCounter.readCountSettings())).toEqual({ line: null, region: null });
      await page.keyboard.press('Escape');
      await expect(entry).toBeFocused();
      await page.screenshot({ path: 'artifacts/direction-dashboard-electron.png', animations: 'disabled' });
    } finally { await app.close(); }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('监控卡片底部操作、连接设置和录像选择', async ({}, info) => {
  const profile = await mkdtemp(path.join(tmpdir(), 'zhongnan-camera-ui-'));
  try {
    const app = await electron.launch({ args: [`--user-data-dir=${profile}`, ...appArgs()],
      env: { ...process.env, ELECTRON_TEST: '0', ZHONGNAN_PEOPLECOUNTER_ROOT: '', ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: '', ZHONGNAN_PEOPLECOUNTER_CSV: '' } });
    try {
      const page = await app.firstWindow();
      const monitor = page.getByTestId('panel-monitor');
      const toolbar = monitor.getByRole('group', { name: '实时画面操作' });
      const badge = monitor.getByRole('status', { name: '监控连接状态' });
      const entry = toolbar.getByRole('button', { name: '监控设置' });
      const pick = toolbar.getByRole('button', { name: '选择录像' });
      await expect(badge).toHaveText('未配置');
      await expect(toolbar.getByRole('button', { name: '计数设置' })).toBeVisible();
      await expect(monitor.locator('.panel-heading button')).toHaveCount(0);
      const cardBox = (await monitor.boundingBox())!;
      const barBox = (await toolbar.boundingBox())!;
      expect(cardBox.x + cardBox.width - barBox.x - barBox.width).toBeLessThan(35);
      expect(cardBox.y + cardBox.height - barBox.y - barBox.height).toBeLessThan(30);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.screenshot({ path: info.outputPath('monitor-home.png'), animations: 'disabled' });
      await entry.click();
      const settings = page.getByRole('dialog', { name: '监控连接设置' });
      await expect(settings.getByLabel('监控地址')).toBeEnabled();
      await page.screenshot({ path: info.outputPath('camera-settings.png'), animations: 'disabled' });
      await settings.getByLabel('监控地址').fill('http://localhost/live');
      await settings.getByRole('button', { name: '保存设置' }).click();
      await expect(settings.getByRole('alert')).toContainText('保存失败');
      await settings.getByLabel('监控地址').fill('rtsp://127.0.0.1:65534/test');
      await settings.getByLabel('账号').fill('fixture-user');
      await settings.getByLabel('密码').fill('fixture-password');
      await settings.getByRole('button', { name: '保存设置' }).click();
      await expect(settings.getByRole('status')).toContainText('点击「连接监控」生效');
      await expect(settings.getByLabel('密码')).toHaveValue('');
      await settings.getByRole('button', { name: '关闭' }).click();
      await expect(badge).toHaveText('已断开');
      await expect(page.getByTestId('panel-total').locator('strong')).toHaveText('—');
      const meta = await page.evaluate(() => window.buildingDesktop!.peopleCounter.readCameraSettings());
      expect(meta).toEqual({address:'rtsp://127.0.0.1:65534/test',username:'fixture-user',hasPassword:true,legacy:false});
      await toolbar.getByRole('button', { name: '连接监控' }).click();
      await expect(badge).toHaveText('连接异常');
      await expect(monitor.locator('.monitor-replay-controls').getByRole('status')).toHaveText('请检查分析环境');
      await expect(monitor.locator('.monitor-replay-controls').getByRole('status')).toHaveAttribute('title', '请检查 PeopleCounter 环境与模型');
      const buttons = await toolbar.getByRole('button').all();
      expect(buttons).toHaveLength(4);
      const boxes = await Promise.all(buttons.map(button => button.boundingBox()));
      expect(boxes.every(box => box && box.y === boxes[0]?.y && box.x + box.width < cardBox.x + cardBox.width)).toBe(true);
      const footer = monitor.locator('.monitor-replay-controls');
      expect((await footer.boundingBox())!.height).toBeLessThanOrEqual(38);
      const footerStatus = footer.getByRole('status');
      const textFit = await footerStatus.evaluate(node => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const box = node.getBoundingClientRect();
        const lines = [...range.getClientRects()];
        return { lineCount: lines.length, fitsWidth: lines.every(line => line.left >= box.left - 1 && line.right <= box.right + 1) };
      });
      expect(textFit.fitsWidth).toBe(true);
      expect(textFit.lineCount).toBeGreaterThanOrEqual(1);
      expect(textFit.lineCount).toBeLessThanOrEqual(2);
      const statusBox = (await footerStatus.boundingBox())!;
      expect(statusBox.x + statusBox.width).toBeLessThan(boxes[0]!.x);
      expect(statusBox.y).toBeLessThan(boxes[0]!.y + boxes[0]!.height);
      expect(statusBox.y + statusBox.height).toBeGreaterThan(boxes[0]!.y);
      await page.screenshot({ path: info.outputPath('camera-connection-error.png'), animations: 'disabled' });
      await app.evaluate(({ dialog }) => {
        const target = globalThis as typeof globalThis & { fixtureExtensions?: string[] };
        dialog.showOpenDialog = async (_window, options?: Electron.OpenDialogOptions) => {
          target.fixtureExtensions = options?.filters?.[0]?.extensions;
          return { canceled: true, filePaths: [] };
        };
      });
      await pick.click();
      await expect(pick).toBeEnabled();
      const extensions = await app.evaluate(() => (globalThis as typeof globalThis & { fixtureExtensions?: string[] }).fixtureExtensions);
      expect(extensions).toEqual(expect.arrayContaining(['mp4','avi','mkv','mov','wmv','flv','webm','m4v','mpg','mpeg','ts','m2ts','3gp']));
      await expect(badge).toHaveText('连接异常');
    } finally { await app.close(); }
  } finally { await rm(profile, { recursive: true, force: true }); }
});

test('PeopleCounter 录像：原分析模块驱动预览与统计', async ({}, info) => {
  test.setTimeout(300_000);
  const { PEOPLECOUNTER_REPLAY_ROOT: root, PEOPLECOUNTER_REPLAY_PYTHON: python, PEOPLECOUNTER_REPLAY_SAMPLE: sample } = process.env;
  test.skip(!root || !python || !sample, '需要 PeopleCounter 运行环境与公开样例录像');
  const app = await electron.launch({
    args: appArgs(), timeout: 90000,
    env: { ...process.env, ELECTRON_TEST: '0', ZHONGNAN_PEOPLECOUNTER_CSV: '', ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: '',
      ZHONGNAN_PEOPLECOUNTER_ROOT: root!, ZHONGNAN_PEOPLECOUNTER_PYTHON: python! },
  });
  try {
    const page = await app.firstWindow({ timeout: 90000 });
    const monitor = page.getByTestId('panel-monitor');
    await expect(page.getByTestId('panel-total')).toContainText('48,732');
    await app.evaluate(({ dialog }) => {
      dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
    });
    const choose = monitor.getByRole('button', { name: '选择录像', exact: true });
    await choose.click();
    await expect(choose).toBeEnabled();
    await expect(monitor.getByRole('img', { name: '录像分析预览' })).toHaveCount(0);
    await expect(page.getByTestId('panel-total')).toContainText('48,732');
    await app.evaluate(({ dialog }, video) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [video] });
    }, sample!);
    await choose.click();
    const replay = page.getByRole('region', { name: '录像分析' });
    await expect(replay).toBeVisible({ timeout: 10000 });
    const image = replay.getByRole('img', { name: '录像分析预览' });
    await expect(image).toBeVisible({ timeout: 95000 });
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
    await expect(replay.getByTestId('recording-total')).toHaveText('2', { timeout: 95000 });
    await expect(monitor).toHaveCount(0);
    await replay.getByRole('button', { name: '暂停', exact: true }).click();
    await expect(replay.getByRole('status')).toHaveText('已暂停');
    const frozen = await image.getAttribute('src');
    const position = await replay.getByTestId('recording-position').textContent();
    const rate = replay.getByRole('combobox', { name: '播放倍率' });
    await rate.selectOption('2');
    await expect(rate).toHaveValue('2');
    await expect(replay.getByRole('status')).toHaveText('已暂停');
    await page.waitForTimeout(1200);
    expect(await image.getAttribute('src')).toBe(frozen);
    await expect(replay.getByTestId('recording-position')).toHaveText(position!);
    await expect(replay.getByTestId('recording-total')).toHaveText('2');
    await replay.getByRole('button', { name: '计数设置', exact: true }).click();
    const settings = page.getByRole('dialog', { name: '录像计数设置' });
    await settings.getByRole('button', { name: '计数区域', exact: true }).click();
    const canvas = settings.getByTestId('direction-canvas');
    await expect(canvas).toBeVisible();
    await expect(settings.getByRole('button', { name: '保存', exact: true })).toBeEnabled();
    const rect = (await canvas.boundingBox())!;
    await page.mouse.click(rect.x + rect.width * .62, rect.y + rect.height * .48);
    await page.mouse.click(rect.x + rect.width * .96, rect.y + rect.height * .998);
    await settings.getByRole('button', { name: '保存', exact: true }).click();
    await expect(settings.getByRole('status')).toContainText('已保存');
    await settings.getByRole('button', { name: '关闭', exact: true }).click();
    await replay.getByRole('button', { name: '播放', exact: true }).click();
    await expect(replay.getByRole('status')).toHaveText('分析完成', { timeout: 95000 });
    await expect(replay.getByTestId('recording-total')).toHaveText('2');
    await replay.getByRole('button', { name: '从头分析', exact: true }).click();
    await expect(replay.getByTestId('recording-total')).toHaveText('1', { timeout: 95000 });
    await expect(replay.getByRole('status')).toHaveText('分析完成', { timeout: 95000 });
    await expect(replay.getByTestId('recording-total')).toHaveText('1');
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.screenshot({ path: info.outputPath('recording-workspace.png'), animations: 'disabled' });
    await replay.getByRole('button', { name: '返回看板', exact: true }).click();
    await expect(page.getByTestId('panel-total')).toContainText('48,732');
    await expect(image).toHaveCount(0);
  } finally { await app.close(); }
});

test('PeopleCounter 离线实拍：11 月 26 日数据', async () => {
  const csv = process.env.PEOPLECOUNTER_SCREENSHOT_CSV;
  test.skip(!csv, '需要提供已核对的聚合 CSV');
  const app = await electron.launch({
    args: appArgs(),
    env: { ...process.env, ELECTRON_TEST: '0', ZHONGNAN_TEST_PORT: '', ZHONGNAN_PEOPLECOUNTER_CSV: csv!, ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: '' },
  });
  try {
    const page = await app.firstWindow();
    await expect(page.getByText('● 离线快照 · 2026-11-26', { exact: true })).toBeVisible();
    await expect(page.getByTestId('panel-total')).toContainText('733');
    await expect(page.getByTestId('panel-peak')).toContainText('08:00 - 09:00');
    for (const [id, label] of Object.entries({online:'当前在楼人数',total:'今日总人流',peak:'今日高峰时段',entries:'今日进出人次'})) {
      await expect(page.getByTestId(`panel-${id}`).getByText(label, { exact: true })).toBeVisible();
    }
    await expect(page.getByTestId('panel-online')).toContainText('—');
    await expect(page.getByTestId('panel-trend').getByRole('button', { name: '今日', exact: true })).toBeVisible();
    await expect(page.locator('.echart canvas')).toHaveCount(2);
    await expect(page.locator('.offline-chart-note')).toHaveCount(0);
    await expect(page.locator('.metric-card .sparkline')).toHaveCount(4);
    await expect(page.getByTestId('panel-total').locator('.sparkline path')).toHaveCount(1);
    await expect(page.getByTestId('panel-peak').locator('.sparkline rect')).toHaveCount(13);
    for (const id of ['online', 'entries']) {
      await expect(page.getByTestId(`panel-${id}`).locator('.sparkline line')).toHaveCount(1);
      await expect(page.getByTestId(`panel-${id}`).locator('.sparkline path')).toHaveCount(0);
    }
    for (const chart of await page.locator('.metric-card .sparkline').all()) {
      await expect(chart).toHaveCSS('width', '145px');
      await expect(chart).toHaveCSS('height', '28px');
    }
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getContentSize())).toEqual([1648, 928]);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    await page.screenshot({ path: 'artifacts/peoplecounter-mini-charts.png', animations: 'disabled' });
  } finally { await app.close(); }
});

test('Windows 安装包暂存内容可独立启动并显示演示看板', async () => {
  const stage = await stageWindowsApp();
  try {
    const app = await electron.launch({
      args: appArgs(stage),
      env: { ...process.env, ZHONGNAN_TEST_PORT: '', ELECTRON_TEST: '0', ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: '', ZHONGNAN_PEOPLECOUNTER_CSV: '' },
    });
    try {
      const page = await app.firstWindow();
      await expect(page.getByTestId('panel-online')).toContainText('2,486');
      await expect(page.getByText('● 演示数据 · 视频未接入', { exact: true })).toBeVisible();
      await expect(page.locator('.echart canvas')).toHaveCount(2);
      await expect(page.getByTestId('panel-trend')).toContainText('3,892');
      expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getContentSize())).toEqual([1648, 928]);
      await page.screenshot({ path: 'artifacts/windows-staging-linux.png' });
    } finally { await app.close(); }
  } finally { await rm(stage, { recursive: true, force: true }); }
});

test('本机 HTTP 联调：失败与无效数据不回退，重试后展示接口值', async () => {
  let calls = 0;
  let response: 'unavailable' | 'invalid' | 'ready' = 'unavailable';
  const payload = structuredClone(demoDashboard);
  payload.metrics[0].value = '2,601';
  const server = createServer((req, res) => {
    if (req.method !== 'GET' || req.url !== '/dashboard') { res.writeHead(404).end(); return; }
    calls++;
    if (response === 'unavailable') { res.writeHead(503).end(); return; }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(response === 'invalid' ? { source: 'demo', metrics: [] } : payload));
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing test server port');
    const app = await electron.launch({ args: appArgs(), env: { ...process.env, ELECTRON_TEST: '1', ZHONGNAN_TEST_PORT: String(address.port), ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: '' } });
    try {
      const page = await app.firstWindow();
      await expect(page.getByText('数据源读取失败', { exact: true })).toBeVisible();
      await expect(page.getByTestId('panel-online')).toHaveCount(0);
      const retry = page.getByRole('button', { name: '重试', exact: true });
      response = 'invalid';
      await retry.click();
      await expect(page.getByText('数据不符合 DashboardSnapshot v1', { exact: true })).toBeVisible();
      await expect(page.getByTestId('panel-online')).toHaveCount(0);
      response = 'ready';
      await retry.click();
      await expect(page.getByTestId('panel-online')).toContainText('2,601');
      await expect(page.getByText('● 演示数据 · 视频未接入', { exact: true })).toBeVisible();
      expect(calls).toBeGreaterThanOrEqual(3);

      const refresh = page.getByRole('button', { name: '刷新看板数据', exact: true });
      response = 'unavailable';
      await refresh.click();
      await expect(page.getByRole('status').filter({ hasText: '刷新失败，显示上次数据' })).toBeVisible();
      await expect(page.getByTestId('panel-online')).toContainText('2,601');

      payload.metrics[0].value = '2,703';
      response = 'ready';
      await refresh.click();
      await expect(page.getByTestId('panel-online')).toContainText('2,703');
      await expect(page.getByText('刷新失败，显示上次数据：数据源读取失败', { exact: true })).toHaveCount(0);
      await expect(refresh).toBeFocused();
    } finally { await app.close(); }
  } finally {
    await new Promise<void>(resolve => { server.close(() => resolve()); server.closeAllConnections(); });
  }
});
test('真实 Electron 窗口、规则交互、隔离和下载', async ({}, testInfo) => {
  const app = await electron.launch({ args: appArgs(), env: { ...process.env, ELECTRON_TEST: '0', ELECTRON_DISABLE_SECURITY_WARNINGS: 'false', ZHONGNAN_PEOPLECOUNTER_RTSP_FILE: '', ZHONGNAN_PEOPLECOUNTER_CSV: '' } });
  try {
    const page = await app.firstWindow();
    page.on('console', message => console.log('[renderer]', message.text()));
    page.on('requestfailed', request => console.log('[requestfailed]', request.url(), request.failure()));
    await expect(page.getByRole('heading', { name: '中南大楼智能综合系统' })).toBeVisible();
    expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getContentSize())).toEqual([1648, 928]);
    expect(await page.evaluate(() => typeof (window as unknown as { require?: unknown }).require)).toBe('undefined');
    expect(await page.evaluate(() => window.buildingDesktop?.getAppInfo())).toMatchObject({ name: '中南大楼智能综合系统', stage: 1 });
    expect(await page.evaluate(() => Object.keys(window.buildingDesktop ?? {}).sort())).toEqual(['getAppInfo', 'peopleCounter', 'readDashboard']);
    expect(await page.evaluate(() => Object.keys(window.buildingDesktop?.peopleCounter ?? {}).sort())).toEqual(['choose', 'playback', 'read', 'readCameraSettings', 'readCountSettings', 'readReplaySettings', 'reset', 'restartReplay', 'saveCameraSettings', 'saveCountSettings', 'saveReplaySettings', 'startCamera', 'stop']);
    expect(await page.evaluate(() => window.buildingDesktop?.readDashboard())).toMatchObject({ source: 'demo', regions: [{ name: '大堂', count: 892 }, {}, {}, {}] });
    await expect.poll(() => page.evaluate(async () => {
      const faces = await document.fonts.load('26px "Noto Sans SC"', '中南大楼智能综合系统');
      return faces.length;
    })).toBeGreaterThan(0);
    await expect(page.locator('.echart canvas')).toHaveCount(2);
    await expect(page.locator('[data-testid="panel-trend"]')).toContainText('3,892');
    await expect(page.getByText('未接入视频源', { exact: true })).toBeVisible();
    const panels = page.locator('.design-panel');
    await expect(panels).toHaveCount(11);
    expect(await panels.evaluateAll(elements => elements.filter(element => getComputedStyle(element, '::after').content !== 'none').length)).toBe(0);
    const legendInset = await page.getByTestId('panel-heatmap').locator('.heat-legend').evaluate(legend =>
      legend.closest('section')!.getBoundingClientRect().right - legend.getBoundingClientRect().right);
    expect(legendInset).toBeGreaterThanOrEqual(16);
    const typography = await page.evaluate(() => {
      const values = [...document.querySelectorAll('.metric-text strong')];
      return values.map(element => ({ size: getComputedStyle(element).fontSize, width: element.getBoundingClientRect().right, parent: element.closest('section')!.getBoundingClientRect().right }));
    });
    expect(new Set(typography.map(value=>value.size)).size).toBe(1);
    expect(typography.every(value=>value.width<=value.parent-10)).toBe(true);
    const peakSpacing = await page.evaluate(() => {
      const peak = document.querySelector('[data-testid="panel-peak"]')!;
      return peak.querySelector('.sparkline')!.getBoundingClientRect().top - peak.querySelector('.metric-text')!.getBoundingClientRect().bottom;
    });
    expect(peakSpacing).toBeGreaterThanOrEqual(12);
    const chartSizes = await page.locator('.metric-card .sparkline').evaluateAll(elements => elements.map(element => [getComputedStyle(element).width, getComputedStyle(element).height].join('x')));
    expect(new Set(chartSizes).size).toBe(1);
    const tops = await page.locator('.metric-text strong').evaluateAll(elements => elements.map(element => element.getBoundingClientRect().top));
    expect(Math.max(...tops)-Math.min(...tops)).toBeLessThanOrEqual(1);
    const rulesButton=page.getByRole('button',{name:'设置规则',exact:true});
    await rulesButton.click();
    const dialog=page.getByRole('dialog');
    await dialog.getByRole('spinbutton').fill('910');
    await dialog.getByRole('button',{name:'保存规则'}).click();
    await expect(dialog.getByRole('status')).toContainText('已保存');
    await page.keyboard.press('Escape');
    await expect(rulesButton).toBeFocused();
    await rulesButton.click();
    await expect(dialog.getByRole('spinbutton')).toHaveValue('910');
    await page.keyboard.press('Escape');
    await page.evaluate(()=>localStorage.setItem('zhongnan.local-rules.v1','{bad'));
    await rulesButton.click();
    await expect(dialog.getByRole('status')).toContainText('配置损坏');
    await expect(dialog.getByRole('spinbutton')).toHaveValue('800');
    await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('blocked','SecurityError');};});
    await dialog.getByRole('button',{name:'保存规则'}).click();
    await expect(dialog.getByRole('status')).toContainText('本地保存失败');
    await page.keyboard.press('Escape');
    await page.screenshot({ path: 'artifacts/stage-1-electron.png' });
    for (const [label, filename, fragment] of [
      ['数据报表', 'zhongnan-demo-report.json', 'zhongnan-dashboard-report/v1'],
      ['导出数据', 'zhongnan-demo-regions.csv', '演示数据'],
    ]) {
      const destination = testInfo.outputPath(filename);
      await app.evaluate(({ BrowserWindow }, destination) => {
        BrowserWindow.getAllWindows()[0].webContents.session.once('will-download', (_event, item) => item.setSavePath(destination));
      }, destination);
      await page.getByRole('button', { name: label, exact: true }).click();
      await expect.poll(() => readFile(destination, 'utf8').catch(() => ''), { timeout: 15000 }).toContain(fragment);
    }
    await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1024, 600));
    await expect.poll(() => page.evaluate(() => [innerWidth, innerHeight])).toEqual([1024, 600]);
    const sidebarRules = page.getByRole('button', { name: '告警设置', exact: true });
    await sidebarRules.focus();
    await page.keyboard.press('Enter');
    await expect(dialog.getByRole('spinbutton')).toBeFocused();
    await expect(dialog.getByRole('button', { name: '关闭', exact: true })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: 'artifacts/stage5-electron-small-rules.png' });
    await page.keyboard.press('Escape');
    await expect(sidebarRules).toBeFocused();
  } finally { await app.close(); }
});