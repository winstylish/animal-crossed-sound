const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('chatterkeys', {
  getState: () => ipcRenderer.invoke('get-state'),
  update: (change) => ipcRenderer.send('update', change),
  setStartAtLogin: (on) => ipcRenderer.send('start-at-login', on),
  openPermission: () => ipcRenderer.send('open-permission'),
  onKey: (fn) => ipcRenderer.on('key', (_e, key) => fn(key)),
  onState: (fn) => ipcRenderer.on('state', (_e, state) => fn(state)),
});
