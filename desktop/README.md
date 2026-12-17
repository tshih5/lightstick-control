# LumaStage

LumaStage is an Electron proof of concept for controlling lightsticks and arranging them on a 2D stage. Five simulated lights are available without hardware.

## Features

- Connect multiple compatible IVE V1 or V2 lightsticks over Bluetooth LE.
- Set colors and brightness individually or for all lights, and drag lights to arrange the stage.
- Choose Solid, Wave, Fade, Steps, Chase, or Breathe patterns. Spatial patterns follow stage positions. Adjust direction, cycle time, and a sequence of two to eight colors.
- Use the default microphone for volume pulse, color shift, or center ripple reactions. This does not capture system audio. Blackout turns the output black; Restore returns to the active settings.
- Select the original generic bulb or Glass icons for IVE V1, IVE V2, TWICE Candybong Infinity, ITZY Light Ring V1, and Stray Kids V2. Icons are visual only; selecting one does not add support for its Bluetooth protocol.
- Inspect nearby BLE advertisements and, after selecting a device, discover its GATT services, characteristics, and supported operations. The inspector does not read or write characteristic values.

Positions, individual colors, icon selections, and stage pattern settings are stored locally. Five demo lights are added at startup.

## Run From Source

Requirements: Node.js 24 with npm, Python 3.10 or newer, and a graphical desktop. Bluetooth features require a working BLE adapter. On Linux, use native Bluetooth with BlueZ rather than WSL. Linux and physical BLE connections have not yet been verified for this desktop prototype.

From the repository root, create the Python environment used by the BLE inspector:

```sh
uv venv
uv pip install -r requirements.txt
```

Then install and start the desktop app:

```sh
cd desktop
npm ci
npm start
```

The Python environment is needed for the inspector during development. The desktop lighting interface runs without a separate Python server.

## Connecting And Inspecting

Use **Add lightstick** to scan for IVE/Fanlight candidates and connect one at a time. Automatic protocol selection uses V2 for names identifying OLS 2 or version 2 and otherwise falls back to V1. Choose V1 or V2 explicitly when the name is ambiguous. Connecting sends the current color; disconnecting does not send an off command.

Select a lightstick and choose **Stage icon** to override its appearance. Automatic uses the IVE protocol for recognized IVE/OLS names or an explicitly selected protocol. Demos and ambiguous devices use the generic bulb.

Use **Inspect BLE** to scan for nearby BLE devices, including devices that do not match the IVE filter. Selecting a result connects to it temporarily and lists discovered GATT services and characteristic properties. It cannot decode unknown commands or capture traffic between other devices. Connecting may interrupt another app using the same peripheral.

## Build A Standalone Folder

Install PyInstaller in the repository's Python environment:

```sh
uv pip install pyinstaller
cd desktop
npm run package
```

Build on the target operating system. The portable app is created in `desktop/dist/LumaStage`. Distribute the entire folder, not just its executable. The bundled BLE inspector does not require Python on the target machine. Linux packaging and Bluetooth behavior remain unverified.

## Tests And Limitations

From `desktop`, run `npm test` for packet, effects, and write-queue tests. Run `node smoke.js` for an Electron interface test.

The prototype has been exercised with simulated lights, and the Windows inspector has scanned nearby BLE devices. Physical multi-light control, synchronization, and GATT inspection of a lightstick still need testing. See [TODO.md](TODO.md) for the hardware checklist and deferred features.
