const {app, BrowserWindow, ipcMain} = require('electron')
const path = require('node:path')

if (process.platform === 'linux') app.commandLine.appendSwitch('enable-features', 'WebBluetooth')

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1350, height: 860, minWidth: 960, minHeight: 690,
    backgroundColor: '#121315', autoHideMenuBar: true,
    webPreferences: {preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false}
  })
  const page = win.webContents
  page.setWindowOpenHandler(() => ({action:'deny'}))
  page.on('will-navigate', event => event.preventDefault())
  page.session.setPermissionRequestHandler((source, permission, respond, details) => {
    respond(source === page && permission === 'media' && details.mediaTypes?.includes('audio') === true)
  })
  let choose
  page.on('select-bluetooth-device', (event, devices, callback) => {
    event.preventDefault()
    choose = callback
    page.send('devices', devices)
  })
  ipcMain.on('choose', (event, id) => {
    if (event.sender !== page || !choose) return
    const finish = choose
    choose = null
    finish(id)
  })
  win.loadFile('index.html')
})
app.on('window-all-closed', () => app.quit())
