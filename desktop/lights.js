const service = '00010203-0405-0607-0809-0a0b0c0d1911'
const characteristic = '00010203-0405-0607-0809-0a0b0c0d2b19'

function packet(version, rgb) {
  const body = version === 'v2' ? [1,255,0,...rgb,0,0] : [1,1,11,0,0,...rgb,0,0]
  return Uint8Array.from([...body, body.slice(2).reduce((a,b) => a+b, 0) & 255])
}

function model(name) {
  return /ols\s*2|v(?:er\.?)?\s*2/i.test(name) ? 'v2' : 'v1'
}

function automaticIcon(version) {
  if (version === 'v1') return 'IVE-V1'
  if (version === 'v2') return 'IVE-V2'
  return 'default'
}

// Keep only the most recent pending frame per peripheral.
function writer(char, version, onError) {
  let pending, busy = false, last
  return async rgb => {
    pending = rgb
    if (busy) return
    busy = true
    try {
      while (pending) {
        const frame = pending
        pending = null
        if (String(frame) === last) continue
        const data = packet(version, frame)
        if (char.properties.writeWithoutResponse) await char.writeValueWithoutResponse(data)
        else await char.writeValueWithResponse(data)
        last = String(frame)
      }
    } catch (error) {
      onError(error)
    } finally {
      busy = false
    }
  }
}

if (typeof module !== 'undefined') module.exports = {packet, model, writer, automaticIcon}
