const fs = require('node:fs')
const path = require('node:path')
const out = path.join(__dirname, 'dist', 'LumaStage')
const app = path.join(out, 'resources', 'app')
fs.cpSync(path.dirname(require('electron')), out, {recursive:true})
const suffix = process.platform === 'win32' ? '.exe' : ''
fs.renameSync(path.join(out,'electron'+suffix), path.join(out,'LumaStage'+suffix))
for (const file of ['main.js','preload.js','package.json','index.html','style.css','lights.js','studio.js',
  'effects.js','node_modules/lucide/dist/umd/lucide.min.js','node_modules/lucide/LICENSE']) {
  fs.cpSync(path.join(__dirname,file), path.join(app,file))
}
console.log(out)
