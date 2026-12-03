import type { VideoAnalysisView } from '../../electron/peoplecounter-replay.js';
import type { DirectionLine } from '../../electron/direction-settings.mjs';
import type { CameraSettings, CameraSettingsView } from '../../electron/camera-settings.mjs';
declare global {
  interface Window {
    buildingDesktop?: {
      readDashboard: () => Promise<unknown>;
      getAppInfo: () => Promise<{ name: string; version: string; platform: string; stage: number }>;
      peopleCounter: Record<'read' | 'startCamera' | 'choose' | 'stop' | 'reset', () => Promise<VideoAnalysisView>> & {
        readDirection: () => Promise<DirectionLine | null>;
        saveDirection: (line: DirectionLine | null) => Promise<void>;
        readCameraSettings: () => Promise<CameraSettingsView>;
        saveCameraSettings: (value: CameraSettings) => Promise<{ persistent: boolean; view: VideoAnalysisView }>;
      };
    };
  }
}
