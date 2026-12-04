import { app, BrowserWindow, ipcMain } from 'electron';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { open } from 'node:fs/promises';
import { buildPeopleCounterSnapshot, parsePeopleCounterCsv } from './peoplecounter-import.mjs';
import { demoDashboard } from './demo-dashboard.mjs';
import { createWindowOptions, isTrustedSender } from './window-policy.mjs';
import { PeopleCounterVideo } from './peoplecounter-replay.js';
import { CameraVault } from './camera-vault.js';

const directory = path.dirname(fileURLToPath(import.meta.url));
const pageUrl = pathToFileURL(path.join(directory, '../dist/index.html')).href;
const testPort = !app.isPackaged && process.env.ELECTRON_TEST === '1'
  ? process.env.ZHONGNAN_TEST_PORT : undefined;
const vault = new CameraVault(path.join(app.getPath('userData'), 'camera-settings.enc'));
const video = new PeopleCounterVideo(
  path.join(app.isPackaged ? process.resourcesPath : path.join(directory, '../resources'), 'peoplecounter', 'replay.py'),
  process.env.ZHONGNAN_PEOPLECOUNTER_ROOT,
  process.env.ZHONGNAN_PEOPLECOUNTER_PYTHON,
  process.env.ZHONGNAN_PEOPLECOUNTER_RTSP_FILE,
  path.join(app.getPath('userData'), 'direction-settings'),
  vault,
  path.join(app.getPath('userData'), 'recording-count-settings'),
);
let window: BrowserWindow | null = null;

function createWindow(): void {
  window = new BrowserWindow(createWindowOptions(path.join(directory, 'preload.cjs')));
  window.removeMenu();
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (url !== pageUrl) event.preventDefault();
  });
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  window.once('ready-to-show', () => window?.show());
  void window.loadURL(pageUrl);
  if (video.cameraConfigured) void video.startCamera(window);
}
function assertTrustedSender(event: Electron.IpcMainInvokeEvent): BrowserWindow {
  if (!window || event.sender !== window.webContents || !isTrustedSender(event.senderFrame?.url ?? '', pageUrl, event.senderFrame === window.webContents.mainFrame)) {
    throw new Error('Untrusted IPC sender');
  }
  return window;
}
ipcMain.handle('dashboard:read', async (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length !== 0) throw new Error('Unexpected dashboard arguments');
  if (video.cameraConfigured) {
    // The camera session publishes actual statistics separately. Never fill its gaps with a demo or CSV.
    const now = new Date();
    const localDate = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    return buildPeopleCounterSnapshot(localDate, null, Array(24).fill(null), 'camera');
  }
  if (testPort !== undefined) {
    try {
      const { readTestDashboard } = await import('./test-dashboard-source.js');
      return await readTestDashboard(testPort);
    } catch {
      throw new Error('Test data source unavailable');
    }
  }
  const csvPath = process.env.ZHONGNAN_PEOPLECOUNTER_CSV;
  if (!csvPath) return demoDashboard;
  const file = await open(csvPath, 'r');
  try {
    const maxBytes = 256 * 1024;
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > maxBytes) throw new Error('Invalid aggregate file');
    const bytes = Buffer.alloc(maxBytes + 1);
    let size = 0;
    while (size < bytes.length) {
      const { bytesRead } = await file.read(bytes, size, bytes.length - size, size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > maxBytes) throw new Error('Aggregate file too large');
    return parsePeopleCounterCsv(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)));
  } finally { await file.close(); }
});
ipcMain.handle('app:info', (event) => {
  assertTrustedSender(event);
  return { name: '中南大楼智能综合系统', version: app.getVersion(), platform: process.platform, stage: 1 };
});
const videoHandlers = {
  read: () => video.read(), choose: (owner: BrowserWindow) => video.choose(owner),
  startCamera: (owner: BrowserWindow) => video.startCamera(owner),
  stop: () => video.stop(), reset: () => video.reset(),
  restartReplay: (owner: BrowserWindow) => video.restartReplay(owner),
  readReplaySettings: () => video.replaySettings(),
};
ipcMain.handle('peoplecounter:camera:read', (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length) throw new Error('Unexpected camera arguments');
  return video.cameraSettings();
});
ipcMain.handle('peoplecounter:camera:save', (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length !== 1) throw new Error('Unexpected camera arguments');
  return video.saveCameraSettings(args[0]);
});
ipcMain.handle('peoplecounter:count:read', (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length) throw new Error('Unexpected count settings arguments');
  return video.countSettings();
});
ipcMain.handle('peoplecounter:count:save', (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length !== 1) throw new Error('Unexpected count settings arguments');
  return video.countSettings({ settings: args[0] });
});
ipcMain.handle('peoplecounter:saveReplaySettings', (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length !== 1) throw new Error('Unexpected recording settings arguments');
  return video.replaySettings({ settings: args[0] });
});
ipcMain.handle('peoplecounter:playback', (event, ...args: unknown[]) => {
  assertTrustedSender(event);
  if (args.length !== 2) throw new Error('Unexpected playback arguments');
  return video.playback(args[0], args[1]);
});
for (const [action, handle] of Object.entries(videoHandlers)) {
  ipcMain.handle(`peoplecounter:${action}`, (event, ...args: unknown[]) => {
    const owner = assertTrustedSender(event);
    if (args.length !== 0) throw new Error('Unexpected PeopleCounter arguments');
    return handle(owner);
  });
}
app.on('before-quit', event => {
  const pending = video.shutdown();
  if (pending) {
    event.preventDefault();
    void pending.then(() => app.quit());
  }
});
void app.whenReady().then(async () => { await vault.load(); createWindow(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });