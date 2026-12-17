# LumaStage

Electron prototype for Windows and Linux. Use Node 24 with npm, from a graphical desktop:

```sh
cd desktop
npm ci
npm start
```

No Python server is needed. On Linux use native Bluetooth with BlueZ; Web Bluetooth availability depends on the Electron build and host. Linux and physical BLE have not been verified.

**Inspect BLE** scans nearby advertisements and connects to a selected device to list services and characteristic properties. It does not read or write characteristic values. During development, create the repository's `.venv` with Bleak installed (for example, `uv venv` then `uv pip install -r requirements.txt` from the repo root). Packaging also requires `uv pip install pyinstaller`; `npm run package` bundles the inspector so Python is not needed on the target machine. Build on the target OS. The connection may interrupt another app using the same peripheral.

Select one lightstick and use **Stage icon** above the color palette. Automatic uses the IVE protocol for recognized IVE/OLS names or an explicit protocol choice. Demos and ambiguous devices retain the original bulb. Default (unstyled) forces that bulb even on recognized devices. Overrides persist per lightstick. Icon choices are visual only and do not add Bluetooth support for other models.

- Drag demo lights to arrange the stage. Select one light or All lightsticks before choosing color and brightness. Positions and individual colors are stored locally. Five demos load on startup.
- Add lightstick > Scan Bluetooth looks for IVE/Fanlight candidates. Select only your own compatible IVE device. Connecting sends the current color immediately. Automatic uses v2 for OLS 2 or version 2 names and otherwise assumes v1; override for ambiguous names. Repeat for additional lights. Disconnecting does not send an off command.
- Stage patterns affect all lights. Solid, Breathe and Chase use each light's base color. Wave, Steps and Fade use a looping sequence of 2-8 editable colors. Select a color in the strip to change it. Plus appends the current sidebar color; minus removes the last stop. Brightness remains per light.
- Drag lights to change the timing of Wave, Steps or Chase. Direction uses stage coordinates or distance from the center. Cycle sets seconds per loop. Pause freezes motion, not audio. Pattern settings persist locally.
- Sound reactive uses the default microphone, not system playback. Volume pulse scales brightness, Color shift blends toward the last sequence color, and Center ripple delays the volume envelope with distance from center. Blackout sends black; Restore returns to the current settings.
- Run `npm test` for packet and queue checks, `node smoke.js` for a graphical demo test, and `npm run package` for a portable folder on the current Windows or Linux host. Distribute the entire `dist/LumaStage` folder, not the executable alone.
