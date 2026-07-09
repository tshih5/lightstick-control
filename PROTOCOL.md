# IVE Lightstick BLE Protocol (reverse-engineered)

Reverse-engineered from the official Android app **`kr.co.fanlight.ive`**
(IVE OFFICIAL LIGHT STICK, v1.0.9). The app is built on Fanlight's shared
lightstick SDK, so this protocol is likely shared with other Fanlight sticks.

The relevant decompiled classes are under
`kr/co/fanlight/ive/LiveStream/ble/`:

- `base/BaseBleDevice.java` — scan / connect / disconnect
- `base/BaseBleService.java` — generic GATT read/write helpers
- `services/BleStick.java` — the lightstick service: `checkService`, `setColor`

## Transport

- Standard **Bluetooth Low Energy (GATT)**.
- Uses the `com.beepiz.bluetooth.gattcoroutines` library on Android.
- **No pairing/bonding, no authentication, no handshake.** `Fanlight.onConnected()`
  returns immediately without sending anything. You just connect, discover
  services, and write.

## GATT identifiers

| Role | UUID |
|------|------|
| Control service | `00010203-0405-0607-0809-0a0b0c0d1911` |
| TX characteristic (write commands here) | `00010203-0405-0607-0809-0a0b0c0d2b19` |
| (also present) characteristic | `00010203-0405-0607-0809-0a0b0c0d2b12` |
| Battery service / level | `0000180f-…` / `00002a19-…` (standard) |
| Device information | `0000180a-…` (standard) |

These `00010203-0405-0607-0809-0a0b0c0d….` UUIDs are the well-known Telink
BLE SDK base, so the stick almost certainly uses a Telink chip.

`BleStick.checkService` locates the service `…1911`, then finds characteristic
`…2b19` inside it and stores it as `txChar`. All color commands are written to
`txChar`.

## Device discovery

`Fanlight.deviceNamesToScan()` scans for BLE devices whose advertised name is
either the group's model name **or** the literal `"MultiM"` (the Telink module
default). The IVE stick's exact advertised name is provided at runtime (server/
config) rather than hardcoded, but matching on a name containing `MultiM`/`IVE`,
or on the presence of service `…1911`, reliably finds it.

## Set-color command

Decompiled from `BleStick.setColor(int r, int g, int b)`:

```
byte[10] payload:
  [0] = 0x01
  [1] = 0x01
  [2] = 0x0B        // 11 — command id / payload length
  [3] = 0x00
  [4] = 0x00
  [5] = R           // red   0-255
  [6] = G           // green 0-255
  [7] = B           // blue  0-255
  [8] = 0x00
  [9] = 0x00

checksum = sum(payload[2..9]) & 0xFF        // = (0x0B + R + G + B) & 0xFF
final packet (11 bytes) = payload + [checksum]
```

So the bytes on the wire are:

```
01 01 0B 00 00 RR GG BB 00 00 CK
```

Written to characteristic `…2b19`. The app writes with a 5-second timeout and
treats any exception/timeout as a write error (no ACK parsing).

### Examples

| Color | R G B | Packet |
|-------|-------|--------|
| Off / black | 0 0 0 | `01 01 0B 00 00 00 00 00 00 00 0B` |
| Full white | 255 255 255 | `01 01 0B 00 00 FF FF FF 00 00 08` |
| Red | 255 0 0 | `01 01 0B 00 00 FF 00 00 00 00 0A` |
| Green | 0 255 0 | `01 01 0B 00 00 00 FF 00 00 00 0A` |
| Blue | 0 0 255 | `01 01 0B 00 00 00 00 FF 00 00 0A` |

(Checksum wraps mod 256: e.g. white = (0x0B+255+255+255)&0xFF = 0x08.)

## Patterns / effects

There is **no dedicated pattern or effect opcode** — `setColor` is the only BLE
write in the app. Animated effects (concert sync, blink, fades) are produced by
sending a **timed sequence of solid colors**. During live/concert mode the app
downloads an FSM timeline (`FsmData`: a list of color + time steps) from the
server and plays it back by calling `setColor` at each step. Our `patterns.py`
does the same thing locally (blink, strobe, rainbow, breathe, cross-fade).

## Notes / open questions

- Bytes `[0]=01 [1]=01` and the trailing `[8]=00 [9]=00` are constant in the
  color command; they may be a frame header / channel id and reserved bytes.
  Other opcodes (byte `[2]` != 0x0B) may exist in the firmware but are unused by
  this app version.
- Characteristic `…2b12` is present but not used by the color path; it may be a
  notify/status channel (untested).
- Write type (with vs. without response) isn't forced by the app; the tool auto-
  selects based on the characteristic's advertised properties.
