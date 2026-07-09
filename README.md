# IVE Lightstick Control

Control an **IVE official lightstick (Ver. 1)** from your computer over
Bluetooth LE, now that the official app (`kr.co.fanlight.ive`) no longer works.

The BLE protocol was reverse-engineered from the app itself — see
[`PROTOCOL.md`](PROTOCOL.md) for the full spec. Short version: the stick has one
writable characteristic that accepts an 11-byte "set solid color" command, with
no pairing or authentication. Animated patterns are just timed color sequences.

## Requirements

- Python 3.10+
- [`bleak`](https://github.com/hbldh/bleak) (`pip install -r requirements.txt`)
- A computer with a working Bluetooth radio.

### ⚠️ WSL2 users

WSL2 has **no Bluetooth access by default**. Run this tool from **Windows
Python** (bleak works natively on Windows), not from inside WSL. The code is
identical; just `pip install bleak` on the Windows side and run `cli.py` there.

## Setup

```bash
pip install -r requirements.txt
```

## Usage

Put the stick into Bluetooth mode first (hold the button ~3 seconds until it
indicates pairing mode).

```bash
# 1. Find the stick
python cli.py scan
#   -> AA:BB:CC:DD:EE:FF  rssi=-52  MultiM
#   (use `scan --all` to list every BLE device if it doesn't show up)

# 2. Set a solid color (RGB 0-255)
python cli.py --address AA:BB:CC:DD:EE:FF color 255 0 128

# ...or by hex
python cli.py --address AA:BB:CC:DD:EE:FF hex FF0080

# 3. Turn it off
python cli.py --address AA:BB:CC:DD:EE:FF off
```

If you omit `--address`, the tool scans and connects to the first likely
lightstick automatically.

### Patterns (Ctrl-C to stop)

```bash
python cli.py --address <addr> blink 0 128 255 --period 0.5
python cli.py --address <addr> strobe 255 255 255 --hz 8
python cli.py --address <addr> breathe 255 0 100 --period 3
python cli.py --address <addr> rainbow --period 4
```

## Using it as a library

```python
import asyncio
from ive_lightstick import Lightstick, scan

async def main():
    sticks = await scan()
    async with Lightstick(sticks[0].address) as stick:
        await stick.set_color(255, 0, 128)
        await asyncio.sleep(2)
        await stick.off()

asyncio.run(main())
```

## Files

| File | Purpose |
|------|---------|
| `ive_lightstick.py` | Core: scan, connect, `set_color`, packet builder |
| `patterns.py` | Effect loops (blink/strobe/rainbow/breathe/fade) |
| `cli.py` | Command-line interface |
| `PROTOCOL.md` | Reverse-engineered BLE protocol spec |

## How it was reverse-engineered

The app APK was decompiled with [jadx](https://github.com/skylot/jadx). The
Bluetooth logic lives in `kr/co/fanlight/ive/LiveStream/ble/`. The key method,
`BleStick.setColor`, builds the byte packet documented in `PROTOCOL.md`. No
packet sniffing was needed — the command format was read straight from the
decompiled source.
