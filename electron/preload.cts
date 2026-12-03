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
    readCameraSettings: () => ipcRenderer.invoke('peoplecounter:camera:read'),
    saveCameraSettings: (value: unknown) => ipcRenderer.invoke('peoplecounter:camera:save', value),
    readDirection: () => ipcRenderer.invoke('peoplecounter:direction:read'),
    saveDirection: (line: unknown) => ipcRenderer.invoke('peoplecounter:direction:save', line),
  }),
}));
