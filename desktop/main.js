const {app, BrowserWindow, ipcMain} = require('electron')
const path = require('node:path')
const {execFile} = require('node:child_process')
const fs = require('node:fs')

if (process.platform === 'linux') app.commandLine.appendSwitch('enable-features', 'WebBluetooth')

app.whenReady().then(() => {
  const win = new BrowserWindow({
    width: 1350, height: 860, minWidth: 960, minHeight: 690,
    backgroundColor: '#121315', autoHideMenuBar: true,
    webPreferences: {preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false}
  })
  const page = win.webContents
  let inspectorBusy = false
  ipcMain.handle('inspect-ble', async (event, action, address) => {
    if (event.sender !== page || !['scan','inspect'].includes(action) ||
        (action === 'inspect' && (typeof address !== 'string' || address.length > 100))) {
      throw new Error('Invalid inspection request')
    }
    if (inspectorBusy) throw new Error('Bluetooth inspector is busy')
    inspectorBusy = true
    const exe = path.join(__dirname, 'bin', process.platform === 'win32' ? 'ble-inspector.exe' : 'ble-inspector')
    const python = process.platform === 'win32' ? path.join(__dirname, '..', '.venv', 'Scripts', 'python.exe') : path.join(__dirname, '..', '.venv', 'bin', 'python')
    const command = fs.existsSync(exe) ? exe : python
    const args = fs.existsSync(exe) ? [] : [path.join(__dirname, 'inspect_ble.py')]
    try {
      return await new Promise((resolve, reject) => {
        execFile(command, [...args, action, ...(action === 'inspect' ? [address] : [])],
          {timeout: 60000, maxBuffer: 4 * 1024 * 1024, windowsHide: true}, (error, stdout) => {
            try {
              const result = JSON.parse(stdout)
              if (result.error) reject(new Error(result.error))
              else if (error) reject(error)
              else resolve(result.data)
            } catch (parseError) { reject(error || parseError) }
          })
      })
    } finally { inspectorBusy = false }
  })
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
