"""Control an IVE (Fanlight) official lightstick over Bluetooth LE.

Protocol reverse-engineered from the `kr.co.fanlight.ive` Android app
(see PROTOCOL.md). The stick exposes a single writable characteristic that
accepts an 11-byte "set solid color" command. There is no pairing, auth, or
handshake -- connect, discover services, and write.

Requires: bleak  (pip install bleak)
Works on Windows, macOS, and Linux (BlueZ). On WSL2 run it from Windows Python,
since WSL2 has no Bluetooth radio by default.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

from bleak import BleakClient, BleakScanner
from bleak.backends.device import BLEDevice

# --- Reverse-engineered GATT identifiers --------------------------------------
SERVICE_UUID = "00010203-0405-0607-0809-0a0b0c0d1911"
WRITE_CHAR_UUID = "00010203-0405-0607-0809-0a0b0c0d2b19"

# Names the official app scans for. The stick typically advertises as "MultiM"
# (the module default) or an IVE-specific model name.
NAME_HINTS = ("multim", "ive")


def build_color_packet(r: int, g: int, b: int) -> bytes:
    """Build the 11-byte set-color command.

    Layout: 01 01 0B 00 00 RR GG BB 00 00 CK
    where CK = sum(bytes[2:10]) & 0xFF  ==  (0x0B + R + G + B) & 0xFF
    (mirrors BleStick.setColor in the decompiled app).
    """
    for name, v in (("r", r), ("g", g), ("b", b)):
        if not 0 <= v <= 255:
            raise ValueError(f"{name} must be 0-255, got {v}")
    body = bytes([0x01, 0x01, 0x0B, 0x00, 0x00, r, g, b, 0x00, 0x00])
    checksum = sum(body[2:]) & 0xFF
    return body + bytes([checksum])


@dataclass
class ScanResult:
    device: BLEDevice
    name: str
    address: str
    rssi: int | None


async def scan(timeout: float = 8.0, only_hints: bool = True) -> list[ScanResult]:
    """Scan for nearby BLE devices, optionally filtered to likely lightsticks."""
    found = await BleakScanner.discover(timeout=timeout, return_adv=True)
    results: list[ScanResult] = []
    for device, adv in found.values():
        name = (device.name or adv.local_name or "").strip()
        is_stick = SERVICE_UUID.lower() in [u.lower() for u in (adv.service_uuids or [])]
        name_match = any(h in name.lower() for h in NAME_HINTS)
        if only_hints and not (is_stick or name_match):
            continue
        results.append(ScanResult(device, name or "(unknown)", device.address, adv.rssi))
    results.sort(key=lambda r: (r.rssi is None, -(r.rssi or 0)))
    return results


class Lightstick:
    """A connected IVE lightstick. Use as an async context manager."""

    def __init__(self, address_or_device: str | BLEDevice):
        self._client = BleakClient(address_or_device)
        self._write_uuid = WRITE_CHAR_UUID
        self._write_response = False  # Telink modules typically want no-response

    async def __aenter__(self) -> "Lightstick":
        await self.connect()
        return self

    async def __aexit__(self, *exc) -> None:
        await self.disconnect()

    async def connect(self) -> None:
        await self._client.connect()
        # Verify the control characteristic exists and pick the write mode.
        char = self._client.services.get_characteristic(WRITE_CHAR_UUID)
        if char is None:
            await self._client.disconnect()
            raise RuntimeError(
                "Control characteristic not found. Is this actually an "
                "IVE/Fanlight lightstick? Run a scan and check the address."
            )
        self._write_response = "write" in char.properties and (
            "write-without-response" not in char.properties
        )

    async def disconnect(self) -> None:
        if self._client.is_connected:
            await self._client.disconnect()

    @property
    def is_connected(self) -> bool:
        return self._client.is_connected

    async def set_color(self, r: int, g: int, b: int) -> None:
        """Set the stick to a solid RGB color."""
        packet = build_color_packet(r, g, b)
        await self._client.write_gatt_char(
            self._write_uuid, packet, response=self._write_response
        )

    async def off(self) -> None:
        await self.set_color(0, 0, 0)
