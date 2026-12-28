const { contextBridge, ipcRenderer } = require('electron');
const c = (k) => (...a) => ipcRenderer.invoke(k, ...a);
contextBridge.exposeInMainWorld('api', { optStatus: c('opt:status'), optApply: c('opt:apply'), optRestore: c('opt:restore'), optExe: c('opt:exe'), sys: c('sys'), open: c('open'), copy: c('copy'), full: c('full'), musicOpen: c('music:open'), musicKey: c('music:key'), musicVolume: c('music:volume'), musicPlay: c('music:play'), musicPause: c('music:pause') });
