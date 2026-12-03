import { safeStorage } from 'electron';
import { randomUUID } from 'node:crypto';
import { open, rename, rm, writeFile } from 'node:fs/promises';
import { validateCameraSettings, type CameraSettings } from './camera-settings.mjs';

const maxBytes = 32 * 1024;

function secureStorageAvailable() {
  return safeStorage.isEncryptionAvailable() &&
    (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text');
}

export class CameraVault {
  private current?: CameraSettings;
  private unreadable = false;
  constructor(private readonly file: string) {}
  get configured() { return this.current !== undefined || this.unreadable; }
  get settings() { return this.current; }

  async load() {
    try {
      const file = await open(this.file, 'r');
      try {
        const data = Buffer.alloc(maxBytes + 1);
        const stat = await file.stat();
        if (!stat.isFile() || stat.size > maxBytes || !secureStorageAvailable()) throw new Error('Unavailable');
        let size = 0;
        while (size < data.length) {
          const { bytesRead } = await file.read(data, size, data.length - size, size);
          if (!bytesRead) break;
          size += bytesRead;
        }
        if (size > maxBytes) throw new Error('Invalid size');
        this.current = validateCameraSettings(JSON.parse(safeStorage.decryptString(data.subarray(0, size))));
      } finally { await file.close(); }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') this.unreadable = true;
    }
  }

  async save(settings: CameraSettings) {
    if (!secureStorageAvailable()) return false;
    const encrypted = safeStorage.encryptString(JSON.stringify(settings));
    if (encrypted.length > maxBytes) throw new Error('Invalid size');
    const temp = `${this.file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temp, encrypted, { mode: 0o600, flag: 'wx' });
      await rename(temp, this.file);
      this.current = settings;
      this.unreadable = false;
      return true;
    } finally { await rm(temp, { force: true }); }
  }
}
