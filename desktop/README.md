# LumaStage

Electron prototype for Windows and Linux. Use Node 24 with npm, from a graphical desktop:

```sh
cd desktop
npm ci
npm start
```

No Python server is needed. On Linux use native Bluetooth with BlueZ; Web Bluetooth availability depends on the Electron build and host. Linux and physical BLE have not been verified.

- Drag demo lights to arrange the stage. Select one light or All lightsticks before choosing color and brightness. Positions and individual colors are stored locally. Five demos load on startup.
- Add lightstick > Scan Bluetooth looks for IVE/Fanlight candidates. Select only your own compatible IVE device. Connecting sends the current color immediately. Automatic uses v2 for OLS 2 or version 2 names and otherwise assumes v1; override for ambiguous names. Repeat for additional lights. Disconnecting does not send an off command.
- Sound reactive uses the default microphone, not system playback. Local RMS level scales brightness. Blackout sends black; Restore returns to the current settings.
- Run `npm test` for packet and queue checks, `node smoke.js` for a graphical demo test, and `npm run package` for a portable folder on the current Windows or Linux host. Distribute the entire `dist/LumaStage` folder, not the executable alone.
