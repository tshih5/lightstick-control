const inspector = document.getElementById('inspector')
const inspectList = document.getElementById('inspect-list')
const inspectDetail = document.getElementById('inspect-detail')
const inspectStatus = document.getElementById('inspect-status')
const scanButton = document.getElementById('inspect-scan')
document.getElementById('inspect-open').onclick = () => inspector.showModal()
document.getElementById('inspect-close').onclick = () => inspector.close()

async function inspectDevice(device) {
  inspectDetail.replaceChildren()
  inspectStatus.textContent = 'Connecting to ' + device.name + '...'
  scanButton.disabled = true
  for (const button of inspectList.children) button.disabled = true
  try {
    const services = await window.picker.inspect('inspect', device.address)
    inspectStatus.textContent = device.name + ': ' + services.length + ' services'
    for (const service of services) {
      const heading = document.createElement('h3')
      heading.textContent = service.description
      const uuid = document.createElement('code')
      uuid.textContent = service.uuid
      inspectDetail.append(heading, uuid)
      for (const characteristic of service.characteristics) {
        const line = document.createElement('p')
        line.textContent = characteristic.description + ' | ' + characteristic.uuid + ' | ' + characteristic.properties.join(', ')
        inspectDetail.append(line)
      }
    }
  } catch (e) {
    inspectStatus.textContent = e.message
  } finally {
    scanButton.disabled = false
    for (const button of inspectList.children) button.disabled = false
  }
}

scanButton.onclick = async () => {
  scanButton.disabled = true
  inspectList.replaceChildren()
  inspectDetail.replaceChildren()
  inspectStatus.textContent = 'Scanning for 8 seconds...'
  try {
    const devices = await window.picker.inspect('scan')
    devices.sort((a,b) => (b.rssi ?? -999) - (a.rssi ?? -999))
    inspectStatus.textContent = devices.length + ' devices found'
    for (const device of devices) {
      const button = document.createElement('button')
      button.textContent = device.name
      const info = document.createElement('small')
      info.textContent = device.address + ' | ' + (device.rssi == null ? 'RSSI unknown' : device.rssi + ' dBm') +
        (device.services.length ? ' | ' + device.services.join(', ') : '')
      button.append(info)
      button.onclick = () => inspectDevice(device)
      inspectList.append(button)
    }
  } catch (e) {
    inspectStatus.textContent = e.message
  } finally { scanButton.disabled = false }
}
