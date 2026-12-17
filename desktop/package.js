const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const out = path.join(__dirname, 'dist', 'LumaStage')
const app = path.join(out, 'resources', 'app')
const python = process.platform === 'win32' ? path.join(__dirname,'..','.venv','Scripts','python.exe') : path.join(__dirname,'..','.venv','bin','python')
const build = path.join(__dirname,'..','tools','inspector-build')
execFileSync(python, ['-m','PyInstaller','--onefile','--clean','--noconfirm',
  '--name','ble-inspector','--distpath',path.join(__dirname,'bin'),
  '--workpath',path.join(build,'work'),'--specpath',build,path.join(__dirname,'inspect_ble.py')],{stdio:'inherit'})
fs.cpSync(path.join(__dirname,'design/glass'),path.join(app,'design/glass'),{recursive:true})
fs.cpSync(path.dirname(require('electron')), out, {recursive:true})
const suffix = process.platform === 'win32' ? '.exe' : ''
fs.renameSync(path.join(out,'electron'+suffix), path.join(out,'LumaStage'+suffix))
for (const file of ['main.js','preload.js','package.json','index.html','style.css','lights.js','studio.js',
  'effects.js','inspector.js','bin','node_modules/lucide/dist/umd/lucide.min.js','node_modules/lucide/LICENSE']) {
  fs.cpSync(path.join(__dirname,file), path.join(app,file), {recursive:true})
}
console.log(out)
