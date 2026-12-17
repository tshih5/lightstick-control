"""Read-only BLE discovery helper used by the desktop inspector."""
import asyncio
import json
import sys

from bleak import BleakClient, BleakScanner


async def main():
    if sys.argv[1] == "scan":
        devices = await BleakScanner.discover(timeout=8, return_adv=True)
        return [
            {"address": device.address, "name": device.name or adv.local_name or "(unknown)",
             "rssi": adv.rssi, "services": adv.service_uuids}
            for device, adv in devices.values()
        ]
    address = sys.argv[2]
    device = await BleakScanner.find_device_by_address(address, timeout=10)
    if device is None:
        raise RuntimeError("Device not found. Scan again and make sure it is advertising.")
    async with BleakClient(device, timeout=30) as client:
        return [
            {"uuid": service.uuid, "description": service.description,
             "characteristics": [
                 {"uuid": char.uuid, "description": char.description, "properties": char.properties}
                 for char in service.characteristics
             ]}
            for service in client.services
        ]


try:
    print(json.dumps({"data": asyncio.run(main())}))
except Exception as exc:
    print(json.dumps({"error": str(exc)}))
    sys.exit(1)
