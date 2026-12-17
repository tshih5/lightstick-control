const $ = id => document.getElementById(id)
const dialog = document.querySelector('dialog')
const colors = ['#ff525c','#ff914a','#ffdc58','#adf457','#47efab','#52eaff',
  '#489bff','#616cff','#996dff','#df69ff','#ff63b1','#ffffff']
const sticks = []
let selected, scanning, serial = 0, blackout = false, errorTimer
let defaults = {color:colors[10], brightness:100}

function error(e) {
  clearTimeout(errorTimer)
  $('error').textContent = e.message || String(e)
  $('error').hidden = false
  errorTimer = setTimeout(() => $('error').hidden = true, 7000)
}

function place(s) {
  const stage = $('stage')
  s.node.style.left = Math.max(37,Math.min(stage.clientWidth-37,s.x*stage.clientWidth))+'px'
  s.node.style.top = Math.max(75,Math.min(stage.clientHeight-75,s.y*stage.clientHeight))+'px'
}
new ResizeObserver(() => sticks.forEach(place)).observe($('stage'))

function arrange() {
  sticks.forEach((s,i) => {
    const t = sticks.length === 1 ? .5 : i/(sticks.length-1)
    s.x = .12+.76*t
    s.y = .64-.32*Math.sin(Math.PI*t)
    place(s)
    save(s)
  })
}

function save(s) {
  localStorage.setItem(s.key, JSON.stringify({x:s.x,y:s.y,color:s.color,brightness:s.brightness,icon:s.icon}))
}

const artwork = new Map()
async function renderIcon(s) {
  const id = s.icon === 'auto' ? automaticIcon(s.iconProtocol) : s.icon
  const node = s.node
  node.dataset.icon = id
  const number = node.lastChild
  if (id !== 'default') {
    try {
      if (!artwork.has(id)) {
        artwork.set(id,fetch('design/glass/'+id+'-C.svg').then(async response => {
          const svg = new DOMParser().parseFromString(await response.text(),'image/svg+xml').documentElement
          if (svg.localName !== 'svg') throw new Error('Cannot load icon: '+id)
          svg.setAttribute('height','105')
          svg.setAttribute('width','70')
          return svg
        }))
      }
      const svg = await artwork.get(id)
      if (node.dataset.icon !== id) return
      // Isolate gradient and filter IDs while inheriting the live stage color.
      const host = document.createElement('div')
      host.className = 'glass'
      host.attachShadow({mode:'open'}).append(svg.cloneNode(true))
      node.replaceChildren(host,number)
      return
    } catch(e) {
      artwork.delete(id)
      if (node.dataset.icon !== id) return
      error(e)
    }
  }
  node.replaceChildren(...['bulb','handle'].map(className=>Object.assign(document.createElement('i'),{className})),number)
}

$('icon').onchange = () => {
  if (!selected) return
  selected.icon = $('icon').value
  save(selected)
  renderIcon(selected)
}

function select(s) {
  selected = s
  $('appearance').hidden = !s
  if (s) $('icon').value = s.icon
  $('all').classList.toggle('active',!s)
  for (const item of sticks) {
    item.row.firstChild.classList.toggle('active',s === item)
    item.node.classList.toggle('selected',s === item)
  }
  $('selection').textContent = s ? s.name : 'All lightsticks'
  const {color,brightness} = s || defaults
  $('custom').value = color
  $('hex').textContent = color.toUpperCase()
  $('brightness').value = brightness
  $('amount').value = brightness+'%'
  for (const swatch of $('palette').children)
    swatch.classList.toggle('chosen',swatch.title === color)
}

function update(patch) {
  if (!selected) Object.assign(defaults,patch)
  for (const s of selected ? [selected] : sticks) {
    Object.assign(s,patch)
    save(s)
  }
  select(selected)
  if (blackout) toggleBlackout()
}

function counts() {
  const real = sticks.filter(s => s.device).length
  $('status').textContent = real+' connected  /  '+(sticks.length-real)+' demo'
  $('count').textContent = sticks.length
  $('clear').hidden = sticks.length === real
  $('clear').style.display = sticks.length === real ? 'none' : ''
}

function remove(s) {
  if (!sticks.includes(s)) return
  sticks.splice(sticks.indexOf(s),1)
  s.row.remove()
  s.node.remove()
  if (selected === s) select(null)
  counts()
  s.device?.gatt.disconnect()
}

function add(name, key, color, version, device, char, iconProtocol) {
  const s = {name,key,color,device,brightness:100,x:.15+sticks.length%5*.17,y:.5,
    ...JSON.parse(localStorage.getItem(key) || '{}')}
  s.iconProtocol = iconProtocol
  if (![...$('icon').options].some(option=>option.value===s.icon)) s.icon = 'auto'
  if (char) s.write = writer(char, version, e => {error(e);remove(s)})
  sticks.push(s)
  s.row = document.createElement('div')
  s.row.className = 'row'
  s.row.innerHTML = '<button><i class="dot"></i><span></span></button><button title="Disconnect or remove"><i data-lucide="x"></i></button>'
  const label = s.row.querySelector('span')
  label.textContent = name
  label.appendChild(document.createElement('em')).textContent = device ? 'IVE '+version+' / Connected' : 'Demo'
  s.row.firstChild.onclick = () => select(s)
  s.row.lastChild.onclick = () => remove(s)
  $('list').append(s.row)
  s.node = document.createElement('button')
  s.node.className = 'stick'
  s.node.title = name
  s.node.append(document.createElement('span'))
  s.node.lastChild.textContent = String(++serial).padStart(2,'0')
  renderIcon(s)
  s.row.firstChild.title = 'Stage '+s.node.lastChild.textContent
  $('stage').append(s.node)
  s.node.onclick = () => select(s)
  s.node.onpointerdown = e => {
    select(s)
    s.node.setPointerCapture(e.pointerId)
    const {clientX,clientY} = e
    const {offsetLeft,offsetTop} = s.node
    s.node.onpointermove = ev => {
      if (!s.node.hasPointerCapture(ev.pointerId)) return
      s.x = Math.min(1,Math.max(0,(offsetLeft+ev.clientX-clientX)/$('stage').clientWidth))
      s.y = Math.min(1,Math.max(0,(offsetTop+ev.clientY-clientY)/$('stage').clientHeight))
      place(s)
    }
  }
  s.node.onlostpointercapture = () => save(s)
  place(s)
  counts()
  lucide.createIcons()
  return s
}

function demo(n) {
  return add('Lightstick '+String(n).padStart(2,'0'),'demo:'+n,colors[[10,8,6,5,4][(n-1)%5]])
}
const fresh = !localStorage.getItem('demo:1')
for(let i=1;i<=5;i++) demo(i)
if (fresh) arrange()
$('clear').onclick = () => sticks.filter(s=>!s.device).forEach(remove)
$('all').onclick = () => select(null)
$('arc').onclick = arrange
$('grid').onclick = () => $('stage').classList.toggle('grid')
for (const color of colors) {
  const b = document.createElement('button')
  b.className = 'swatch'
  b.title = color
  b.style.background = color
  b.onclick = () => update({color})
  $('palette').append(b)
}
$('custom').oninput = e => update({color:e.target.value})
$('brightness').oninput = e => update({brightness:Number(e.target.value)})
select(null)

$('add').onclick = () => dialog.showModal()
$('close').onclick = () => dialog.close()
dialog.onclose = () => {
  if (scanning) window.picker.choose('')
  $('results').replaceChildren()
}
$('demo').onclick = () => {
  let n = 1
  while (sticks.some(s=>s.key==='demo:'+n)) n++
  select(demo(n))
  dialog.close()
}
window.picker.onList(devices => {
  if (!scanning || !dialog.open) return
  for (const d of devices) {
    if ([...$('results').children].some(b=>b.dataset.id===d.deviceId)) continue
    const b = document.createElement('button')
    b.dataset.id = d.deviceId
    b.textContent = d.deviceName+' / '+d.deviceId
    b.onclick = () => window.picker.choose(d.deviceId)
    $('results').append(b)
  }
})
$('scan').onclick = async () => {
  scanning = true
  $('scan').disabled = true
  $('results').textContent = 'Looking for IVE lightsticks...'
  let device
  try {
    device = await navigator.bluetooth.requestDevice({
      filters:[{services:[service]}, ...['IVE','ive','MultiM','OLS'].map(namePrefix=>({namePrefix}))],
      optionalServices:[service]
    })
    scanning = false
    const name = device.name || ''
    const version = $('version').value || model(name)
    const iconProtocol = $('version').value || (/^(ive|ols)/i.test(name) ? version : null)
    dialog.close()
    if (sticks.some(s=>s.device?.id===device.id)) return
    $('add').disabled = true
    $('status').textContent = 'Connecting...'
    const server = await device.gatt.connect()
    const svc = await server.getPrimaryService(service)
    const char = await svc.getCharacteristic(characteristic)
    const s = add(device.name || 'IVE',device.id,defaults.color,version,device,char,iconProtocol)
    device.addEventListener('gattserverdisconnected',()=> {
      if (sticks.includes(s)) {remove(s);error(s.name+' disconnected')}
    },{once:true})
    select(s)
  } catch(e) {
    device?.gatt.disconnect()
    if (dialog.open || device) {
      dialog.close()
      error(e)
    }
  } finally {
    scanning = false
    $('scan').disabled = $('add').disabled = false
    counts()
  }
}

const fx = {
  pattern:'Solid', direction:'right', period:4, reaction:'pulse',
  stops:[colors[10],colors[8],colors[5],colors[4]],
  ...JSON.parse(localStorage.getItem('stageEffects') || '{}')
}
let paused = false, phase = 0, previous = performance.now()
const historyLevels = new Float32Array(13)
const previews = {
  Solid:'#ff63b1',
  Wave:'linear-gradient(90deg,#ff63b1,#996dff,#52eaff,#47efab)',
  Fade:'linear-gradient(90deg,#996dff,#ff63b1)',
  Steps:'linear-gradient(90deg,#ff63b1 33%,#996dff 33% 66%,#52eaff 66%)',
  Chase:'linear-gradient(90deg,transparent,#52eaff 75%,#52eaff 80%,transparent 80%)',
  Breathe:'linear-gradient(90deg,transparent,#47efab,transparent)'
}
for (const [name,background] of Object.entries(previews)) {
  const button = document.createElement('button')
  button.appendChild(document.createElement('i')).style.background = background
  button.append(name)
  button.onclick = () => {
    fx.pattern = name
    phase = 0
    paused = false
    renderEffects()
  }
  $('patterns').append(button)
}

function storeEffects() {
  localStorage.setItem('stageEffects', JSON.stringify(fx))
}

function renderEffects() {
  storeEffects()
  for (const button of $('patterns').children) {
    const active = button.textContent === fx.pattern
    button.classList.toggle('active',active)
    button.setAttribute('aria-pressed',active)
  }
  $('motion').hidden = $('pause').hidden = fx.pattern === 'Solid'
  $('pause').title = paused ? 'Resume motion' : 'Pause motion'
  $('pause').innerHTML = paused ? '<i data-lucide="play"></i>' : '<i data-lucide="pause"></i>'
  lucide.createIcons()
  $('direction').hidden = ['Fade','Breathe'].includes(fx.pattern)
  $('sequence').hidden = !['Wave','Fade','Steps'].includes(fx.pattern) && fx.reaction !== 'shift'
  $('minus').disabled = fx.stops.length <= 2
  $('plus').disabled = fx.stops.length >= 8
  $('stops').replaceChildren()
  fx.stops.forEach((color,i)=>{
    const input = document.createElement('input')
    input.type = 'color'
    input.title = 'Color '+(i+1)+(fx.reaction==='shift' && i===fx.stops.length-1 ? ' (peak)' : '')
    input.value = color
    input.oninput = () => {
      fx.stops[i] = input.value
      storeEffects()
    }
    $('stops').append(input)
  })
  $('seconds').value = fx.period+' s'
}
for (const key of ['reaction','direction','period']) {
  $(key).value = fx[key]
  $(key).oninput = () => {
    fx[key] = key === 'period' ? Number($(key).value) : $(key).value
    renderEffects()
  }
}
$('plus').onclick = () => {fx.stops.push($('custom').value);renderEffects()}
$('minus').onclick = () => {fx.stops.pop();renderEffects()}
$('pause').onclick = () => {paused = !paused;renderEffects()}
renderEffects()

let audio, stream, analyser, samples, level = 0
$('sound').onchange = async () => {
  $('sound').disabled = true
  try {
    if ($('sound').checked) {
      stream = await navigator.mediaDevices.getUserMedia({audio:true})
      audio = new AudioContext()
      analyser = audio.createAnalyser()
      samples = new Float32Array(analyser.fftSize)
      audio.createMediaStreamSource(stream).connect(analyser)
      await audio.resume()
    }
  } catch(e) {
    $('sound').checked = false
    error(e)
  } finally {
    if (!$('sound').checked) {
      stream?.getTracks().forEach(track=>track.stop())
      await audio?.close()
      audio = analyser = stream = null
      $('meter').value = level = 0
      historyLevels.fill(0)
    }
    $('sound').disabled = false
  }
}
$('sensitivity').oninput = () => $('gain').value = $('sensitivity').value+'x'
$('sensitivity').oninput()
function toggleBlackout() {
  blackout = !blackout
  $('blackout').lastChild.textContent = blackout ? 'Restore' : 'Blackout'
}
$('blackout').onclick = toggleBlackout

setInterval(() => {
  const now = performance.now()
  if (!paused) phase = wrap(phase+(now-previous)/(1000*fx.period))
  previous = now
  if (analyser) {
    analyser.getFloatTimeDomainData(samples)
    const rms = Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length)
    level = Math.max(level*.74,Math.min(1,rms*$('sensitivity').value))
    $('meter').value = level
    historyLevels.copyWithin(1,0)
    historyLevels[0] = level
  }
  for (const s of sticks) {
    const rgb = blackout ? [0,0,0] : frame(s,fx,phase,analyser ? historyLevels : null)
    if (s.last === String(rgb)) continue
    s.last = String(rgb)
    for (const el of [s.node,s.row]) el.style.setProperty('--c','rgb('+rgb+')')
    s.write?.(rgb)
  }
},80)
