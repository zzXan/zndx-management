import type { VideoAnalysisView } from '../../electron/peoplecounter-replay.js';
import type { CountSettings } from '../../electron/direction-settings.mjs';
import type { CameraSettings, CameraSettingsView } from '../../electron/camera-settings.mjs';
declare global {
  interface Window {
    buildingDesktop?: {
      readDashboard: () => Promise<unknown>;
      getAppInfo: () => Promise<{ name: string; version: string; platform: string; stage: number }>;
      peopleCounter: Record<'read' | 'startCamera' | 'choose' | 'stop' | 'reset' | 'restartReplay', () => Promise<VideoAnalysisView>> & {
        playback: (paused: boolean, rate: number) => Promise<VideoAnalysisView>;
        readReplaySettings: () => Promise<CountSettings>;
        saveReplaySettings: (settings: CountSettings) => Promise<void>;
        readCountSettings: () => Promise<CountSettings>;
        saveCountSettings: (settings: CountSettings) => Promise<void>;
        readCameraSettings: () => Promise<CameraSettingsView>;
        saveCameraSettings: (value: CameraSettings) => Promise<{ persistent: boolean; view: VideoAnalysisView }>;
      };
    };
  }
}