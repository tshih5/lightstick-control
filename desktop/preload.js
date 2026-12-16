const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('picker', {
  onList: fn => ipcRenderer.on('devices', (_, devices) => fn(devices)),
  choose: id => ipcRenderer.send('choose', id)
})
