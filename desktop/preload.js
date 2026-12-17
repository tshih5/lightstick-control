const {contextBridge, ipcRenderer} = require('electron')
contextBridge.exposeInMainWorld('picker', {
  onList: fn => ipcRenderer.on('devices', (_, devices) => fn(devices)),
  choose: id => ipcRenderer.send('choose', id),
  inspect: (action, address) => ipcRenderer.invoke('inspect-ble', action, address)
})
