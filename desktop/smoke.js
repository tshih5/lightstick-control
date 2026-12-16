const {_electron} = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

async function run() {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),'lumastage-test-'))
  const app = await _electron.launch({args:[__dirname,'--user-data-dir='+profile]})
  try {
    const page = await app.firstWindow()
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror',e=>errors.push(e.message))
    await page.waitForSelector('.stick')
    assert.equal(await page.locator('.stick').count(),5)
    const first = page.locator('.stick').first()
    const pos = await first.boundingBox()
    await page.mouse.move(pos.x+35,pos.y+30)
    await page.mouse.down()
    await page.mouse.move(pos.x+70,pos.y+65)
    await page.mouse.up()
    assert.ok((await first.boundingBox()).x > pos.x)
    await page.click('.swatch')
    await page.waitForFunction(()=>document.querySelector('.stick').style.getPropertyValue('--c')==='rgb(255,82,92)')
    await page.click('#blackout')
    await page.waitForFunction(()=>[...document.querySelectorAll('.stick')].every(n=>n.style.getPropertyValue('--c')==='rgb(0,0,0)'))
    await page.click('#clear')
    await page.click('#add')
    await page.click('#demo')
    assert.equal(await page.locator('.stick').count(),1)
    assert.deepEqual(errors,[])
    console.log('Electron smoke test passed')
  } finally {
    await app.close()
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:3})
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
