import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('buildingDesktop', Object.freeze({
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  readDashboard: () => ipcRenderer.invoke('dashboard:read'),
  peopleCounter: Object.freeze({
    read: () => ipcRenderer.invoke('peoplecounter:read'),
    startCamera: () => ipcRenderer.invoke('peoplecounter:startCamera'),
    choose: () => ipcRenderer.invoke('peoplecounter:choose'),
    stop: () => ipcRenderer.invoke('peoplecounter:stop'),
    reset: () => ipcRenderer.invoke('peoplecounter:reset'),
    restartReplay: () => ipcRenderer.invoke('peoplecounter:restartReplay'),
    readReplaySettings: () => ipcRenderer.invoke('peoplecounter:readReplaySettings'),
    saveReplaySettings: (settings: unknown) => ipcRenderer.invoke('peoplecounter:saveReplaySettings', settings),
    playback: (paused: boolean, rate: number) => ipcRenderer.invoke('peoplecounter:playback', paused, rate),
    readCameraSettings: () => ipcRenderer.invoke('peoplecounter:camera:read'),
    saveCameraSettings: (value: unknown) => ipcRenderer.invoke('peoplecounter:camera:save', value),
    readCountSettings: () => ipcRenderer.invoke('peoplecounter:count:read'),
    saveCountSettings: (settings: unknown) => ipcRenderer.invoke('peoplecounter:count:save', settings),
  }),
}));