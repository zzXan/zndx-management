import { spawn } from 'node:child_process';
import { mkdtemp, open, realpath, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { dialog, type BrowserWindow } from 'electron';
import { cameraSource, validateCameraSettings, videoExtensions, type CameraSettings, type CameraSettingsView } from './camera-settings.mjs';
import type { CameraVault } from './camera-vault.js';
import { buildPeopleCounterSnapshot } from './peoplecounter-import.mjs';
import { maxReplayLine, parseReplayFrame } from './peoplecounter-frame.mjs';

import { readCountSettings, saveCountSettings, stageDirection } from './direction-settings.mjs';

type Snapshot = ReturnType<typeof parseReplayFrame>['snapshot'];
type Mode = 'camera' | 'replay';
type Phase = 'idle' | 'starting' | 'running' | 'reconnecting' | 'stopping' | 'complete' | 'stopped' | 'error';
type VideoError = 'environment' | 'cameraConfig' | 'file' | 'analysis' | 'timeout' | 'cleanup';
type JobView = { phase: Phase; mode?: Mode; error?: VideoError; preview?: string; snapshot?: Snapshot; replayName?: string; position?: number; crossings?: number; paused?: boolean; rate?: number };
export type VideoAnalysisView = JobView & {
  revision: number; cameraConfigured: boolean; replayAvailable: boolean; cameraSnapshot?: Snapshot;
};

const startTimeout = 55_000;
const replayFrameTimeout = 30_000;
const liveFrameTimeout = 10_000;
const reconnectTimeout = 40_000;
const stopGrace = 5_000;
const maxCameraConfigBytes = 16 * 1024;
const disconnectedSignal = '{"signal":"disconnected"}';

function isLocalAbsolute(file: string) {
  return process.platform === 'win32' ? /^[a-z]:[\\/]/i.test(file) : path.isAbsolute(file) && !file.startsWith('//');
}

async function readCameraSource(configPath: string) {
  if (!isLocalAbsolute(configPath)) throw new Error('Invalid camera configuration');
  const resolved = await realpath(configPath);
  if (!isLocalAbsolute(resolved) || !(await stat(resolved)).isFile()) throw new Error('Invalid camera configuration');
  const file = await open(resolved, 'r');
  try {
    const metadata = await file.stat();
    if (!metadata.isFile() || metadata.size > maxCameraConfigBytes) throw new Error('Invalid camera configuration');
    const buffer = Buffer.alloc(maxCameraConfigBytes + 1);
    let size = 0;
    while (size < buffer.length) {
      const { bytesRead } = await file.read(buffer, size, buffer.length - size, size);
      if (!bytesRead) break;
      size += bytesRead;
    }
    if (size > maxCameraConfigBytes) throw new Error('Camera configuration too long');
    const source = new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size)).replace(/\r?\n$/, '');
    if (!/^rtsps?:\/\//i.test(source) || source.length > 4096 || /[\s\u0000-\u001f\u007f\\#]/.test(source) || !new URL(source).hostname) {
      throw new Error('Invalid camera source');
    }
    return source;
  } finally { await file.close(); }
}

export class PeopleCounterVideo {
  private view: JobView = { phase: 'idle' };
  private revision = 0;
  private cameraSnapshot?: Snapshot;
  private returnToCamera?: JobView;
  private preflight?: { mode: Mode; cancelled: boolean };
  private closing = false;
  private job?: { stop: () => void; done: Promise<void>; configure: (paused: boolean, rate: number) => void };
  private replayFile?: string;
  private replayRate = 1;

  constructor(private readonly bridge: string, private readonly root?: string, private readonly executable?: string,
    private readonly cameraConfigPath?: string, private readonly directionFolder?: string,
    private readonly vault?: CameraVault, private readonly replayFolder?: string) {}

  private cameraOverride?: CameraSettings;
  private savingCamera = false;

  get cameraConfigured() { return Boolean(this.cameraOverride || this.vault?.configured || this.cameraConfigPath); }

  cameraSettings(): CameraSettingsView {
    const settings = this.cameraOverride ?? this.vault?.settings;
    return { address: settings?.address ?? '', username: settings?.username ?? '', hasPassword: Boolean(settings?.password), legacy: !settings && Boolean(this.cameraConfigPath) };
  }

  async saveCameraSettings(value: unknown) {
    if (this.preflight || this.job || this.savingCamera || this.closing || this.view.mode === 'replay') throw new Error('Camera settings are busy');
    this.savingCamera = true;
    try {
      const settings = validateCameraSettings(value);
      const old = this.cameraOverride ?? this.vault?.settings;
      if (!settings.password && old?.address === settings.address && old.username === settings.username) settings.password = old.password;
      const persistent = await this.vault?.save(settings) ?? false;
      this.cameraOverride = settings;
      this.cameraSnapshot = this.emptyCameraSnapshot();
      this.update({ mode: 'camera', phase: 'idle' });
      return { persistent, view: this.read() };
    } catch { throw new Error('Cannot save camera settings'); }
    finally { this.savingCamera = false; }
  }

  private emptyCameraSnapshot() {
    const now = new Date();
    const date = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    return buildPeopleCounterSnapshot(date, null, Array(24).fill(null), 'camera');
  }

  private async cameraSource() {
    const settings = this.cameraOverride ?? this.vault?.settings;
    if (settings) return cameraSource(settings);
    if (this.vault?.configured || !this.cameraConfigPath) throw new Error('Invalid camera configuration');
    return readCameraSource(this.cameraConfigPath);
  }

  async countSettings(update?: { settings: unknown }) {
    if (!this.cameraConfigured || !this.directionFolder) throw new Error('Camera not configured');
    try {
      const source = await this.cameraSource();
      if (update) await saveCountSettings(this.directionFolder, source, update.settings);
      else return await readCountSettings(this.directionFolder, source);
    } catch { throw new Error('Count settings unavailable'); }
  }
  async replaySettings(update?: { settings: unknown }) {
    const file = this.replayFile;
    if (!file || !this.replayFolder || this.view.mode !== 'replay') throw new Error('No selected recording');
    if (update) return saveCountSettings(this.replayFolder, file, update.settings);
    return readCountSettings(this.replayFolder, file);
  }

  playback(paused: unknown, rate: unknown) {
    if (typeof paused !== 'boolean' || typeof rate !== 'number' || ![.5, 1, 1.5, 2].includes(rate) ||
        this.view.mode !== 'replay' || this.view.phase !== 'running' || !this.job) throw new Error('Invalid playback request');
    this.job.configure(paused, rate);
    return this.read();
  }

  restartReplay(owner: BrowserWindow) {
    if (!this.replayFile || this.view.mode !== 'replay') return this.read();
    return this.start(owner, 'replay', this.replayFile);
  }

  read(): VideoAnalysisView {
    return { ...this.view, revision: this.revision, cameraConfigured: this.cameraConfigured,
      replayAvailable: Boolean(this.root), cameraSnapshot: this.cameraSnapshot };
  }

  private update(view: JobView) { this.view = view; this.revision++; }
  choose(owner: BrowserWindow) { return this.start(owner, 'replay'); }
  startCamera(owner: BrowserWindow) { return this.start(owner, 'camera'); }

  private async start(owner: BrowserWindow, mode: Mode, selected?: string) {
    if (this.closing || this.preflight || this.job || this.savingCamera || owner.isDestroyed() || (this.view.mode === 'replay' && mode !== 'replay') ||
        (mode === 'camera' && !this.cameraConfigured)) return this.read();
    const request = this.preflight = { mode, cancelled: false };
    const cancelled = () => this.closing || request.cancelled || owner.isDestroyed();
    const previous = this.view;
    if (mode === 'camera') this.update({ mode, phase: 'starting' });
    let directory: string | undefined;
    let failure: VideoError = 'environment';
    try {
      let video = '';
      let camera: string | undefined;
      if (mode === 'camera') {
        failure = 'cameraConfig';
        camera = await this.cameraSource();
      } else {
        failure = 'file';
        const selection = selected ? { canceled: false, filePaths: [selected] } : await dialog.showOpenDialog(owner, { properties: ['openFile'], filters: [{ name: '录像文件', extensions: videoExtensions }] });
        if (selection.canceled || cancelled()) return this.read();
        const file = selection.filePaths[0];
        if (!file || !isLocalAbsolute(file)) throw new Error('Invalid replay file');
        video = await realpath(file);
        const input = await stat(video);
        if (!isLocalAbsolute(video) || !input.isFile() || input.size === 0 || !videoExtensions.includes(path.extname(video).slice(1).toLowerCase())) {
          throw new Error('Invalid replay file');
        }
      }
      if (cancelled()) return this.read();
      if (mode === 'replay') {
        if (previous.mode !== 'replay') this.returnToCamera = previous;
        this.replayFile = video;
        if (!selected) this.replayRate = 1;
        this.update({ mode, phase: 'starting', replayName: path.basename(video) });
      }
      failure = 'environment';
      if (!this.root || !isLocalAbsolute(this.root)) throw new Error('Invalid analyst root');
      const root = await realpath(this.root);
      const python = this.executable || path.join(root, '.venv', ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python']));
      if (!isLocalAbsolute(root) || !isLocalAbsolute(python) || !isLocalAbsolute(await realpath(python))) throw new Error('Invalid analyst path');
      const inputFiles = [python, this.bridge, path.join(root, 'peoplecounter', 'worker.py'), path.join(root, 'models', 'manifest.json')];
      if (!(await Promise.all(inputFiles.map(file => stat(file)))).every(file => file.isFile())) throw new Error('Missing analyst resources');
      if (cancelled()) return this.read();
      failure = 'analysis';
      directory = await mkdtemp(path.join(tmpdir(), 'zhongnan-analysis-'));
      if (camera && this.directionFolder) await stageDirection(this.directionFolder, directory, camera);
      if (!cancelled()) {
        if (video && this.replayFolder) await stageDirection(this.replayFolder, directory, video);
        if (cancelled()) return this.read();
        this.launch(python, root, video, directory, mode, camera);
        directory = undefined;
      }
    } catch {
      if (!cancelled()) {
        if (mode === 'replay' && previous.mode !== 'replay') this.returnToCamera = previous;
        this.update({ mode, phase: 'error', error: failure, replayName: this.replayFile ? path.basename(this.replayFile) : undefined });
      }
    } finally {
      if (directory) {
        try { await this.remove(directory); }
        catch { this.update({ mode, phase: 'error', error: 'cleanup' }); }
      }
      if (request.cancelled && this.view.phase === 'stopping') this.update({ mode, phase: 'stopped' });
      this.preflight = undefined;
    }
    return this.read();
  }

  stop() {
    if (this.job) this.job.stop();
    else if (this.preflight && !this.preflight.cancelled) {
      this.preflight.cancelled = true;
      if (this.preflight.mode === 'camera') this.update({ mode: 'camera', phase: 'stopping' });
    }
    return this.read();
  }

  async reset() {
    if (this.view.mode === 'replay' && this.job) {
      this.job.stop();
      await this.job.done;
    }
    if (!this.job && !this.preflight && !this.closing && this.view.mode === 'replay') {
      this.update(this.returnToCamera ?? { phase: 'idle' });
      this.returnToCamera = undefined;
      this.replayFile = undefined;
    }
    return this.read();
  }

  shutdown() { this.closing = true; this.stop(); return this.job?.done; }

  private remove(directory: string) {
    return rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  }

  private launch(python: string, root: string, video: string, directory: string, mode: Mode, camera?: string) {
    const child = spawn(python, ['-I', '-B', '-u', this.bridge, root, video, directory], {
      cwd: directory, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'], shell: false,
    });
    let failure: VideoError | undefined;
    let terminating = false;
    let forceStop: NodeJS.Timeout | undefined;
    let pending = '';
    let timer: NodeJS.Timeout;
    const withoutLiveFrame = (): JobView => mode === 'camera' ? { ...this.view, preview: undefined } : this.view;
    const stop = (error?: VideoError) => {
      if (terminating) return;
      terminating = true;
      failure = error;
      this.update({ ...withoutLiveFrame(), phase: 'stopping' });
      clearTimeout(timer);
      child.stdin.end();
      forceStop = setTimeout(() => child.kill('SIGKILL'), stopGrace);
    };
    const reconnecting = () => {
      if (terminating || this.view.phase === 'reconnecting') return;
      this.update({ ...withoutLiveFrame(), phase: 'reconnecting' });
      clearTimeout(timer);
      timer = setTimeout(() => stop('timeout'), reconnectTimeout);
    };
    const done = new Promise<void>(resolve => {
      child.once('close', async (code) => {
        clearTimeout(timer);
        clearTimeout(forceStop);
        if (mode === 'camera' && this.view.preview) this.update({ ...withoutLiveFrame(), phase: 'stopping' });
        try { await this.remove(directory); }
        catch { failure = 'cleanup'; }
        this.job = undefined;
        const last = withoutLiveFrame();
        if (failure) this.update({ ...last, phase: 'error', error: failure });
        else if (terminating) this.update({ ...last, phase: 'stopped' });
        else if (mode === 'replay' && code === 0 && last.preview) this.update({ ...last, phase: 'complete' });
        else this.update({ ...last, phase: 'error', error: 'analysis' });
        resolve();
      });
    });
    this.job = { stop, done, configure: (paused, rate) => {
      if (!terminating && mode === 'replay') child.stdin.write(JSON.stringify({ paused, rate }) + '\n');
    } };
    if (mode === 'camera') this.cameraSnapshot = this.emptyCameraSnapshot();
    this.update({ phase: 'starting', mode, ...(mode === 'replay' ? { replayName: path.basename(video), paused: false, rate: this.replayRate } : {}) });
    timer = setTimeout(() => stop('timeout'), startTimeout);
    child.on('error', () => { if (!terminating) failure = 'analysis'; });
    child.stdin.on('error', () => { /* The process can close before a message reaches it. */ });
    // An RTSP URL can contain credentials; it must not appear in process arguments or IPC.
    if (camera) child.stdin.write(`${camera}\n`, 'utf8');
    else this.job.configure(false, this.replayRate);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      if (terminating) return;
      pending += chunk;
      try {
        let newline;
        while ((newline = pending.indexOf('\n')) !== -1) {
          const line = pending.slice(0, newline).replace(/\r$/, '');
          pending = pending.slice(newline + 1);
          if (mode === 'camera' && line === disconnectedSignal) { reconnecting(); continue; }
          if (mode === 'replay' && line.startsWith('{"playback":')) {
            const { playback } = JSON.parse(line);
            if (typeof playback?.paused !== 'boolean' || ![.5, 1, 1.5, 2].includes(playback.rate)) throw new Error('Invalid playback acknowledgement');
            this.replayRate = playback.rate;
            this.update({ ...this.view, paused: playback.paused, rate: playback.rate });
            clearTimeout(timer);
            if (!playback.paused) timer = setTimeout(() => stop('timeout'), replayFrameTimeout);
            continue;
          }
          const { snapshot, preview, position, crossings } = parseReplayFrame(line, mode);
          if (mode === 'camera') this.cameraSnapshot = snapshot;
          this.update({ ...this.view, mode, phase: 'running', preview, ...(mode === 'replay' ? { snapshot, position, crossings } : {}) });
          clearTimeout(timer);
          timer = mode === 'camera' ? setTimeout(reconnecting, liveFrameTimeout) : setTimeout(() => stop('timeout'), replayFrameTimeout);
        }
        if (pending.length > maxReplayLine) stop('analysis');
      } catch { stop('analysis'); }
    });
  }
}
