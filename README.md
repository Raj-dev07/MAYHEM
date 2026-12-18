# PROJECT MAYHEM · 0.1.0

An original single-player, third-person browser action adventure set in the Solara archipelago. This is a playable alpha with an arcade handling model and stylized procedural art. It includes a Vite build configuration, complete TypeScript sources, generated GLBs, generation script, tests and notices. See [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md) for scope and limitations.

## Kira character update

The main character is now Kira. Use **Exit** on touch or **E** at rest to see the player on foot. The camera is closer on foot. Existing save data works with the new character. Kira uses the embedded Idle, Walk and Run clips. Keep Kira.glb in the served web root. Vite copies the model from public/ into dist/ when building. NPCs use the original models.

### Termux on Android

Build the game using the production instructions below and copy the contents of dist/ into the phone's MAYHEM/MAYHEM-KIRA folder. If using a prebuilt MAYHEM-KIRA.zip, extract it there instead. The folder should contain index.html, Kira.glb and assets/. Run termux-setup-storage once if Termux needs permission to access shared storage. Stop any previous server with Ctrl+C.

```sh
pkg install python -y
python -m http.server 4173 --bind 127.0.0.1 --directory "$HOME/storage/shared/MAYHEM/MAYHEM-KIRA"
```

Open http://127.0.0.1:4173 in Chrome. Keep Termux running while playing. For source development, keep the checkout and node_modules in Termux private home storage to allow symlinks. To reuse saves, open the same hostname and port you used before.

## Play

Use a current WebGL 2 browser with hardware acceleration. Select **New Game** and drive north through three yellow markers for Mira. No turns are required for the first run. Collect $650, keep roaming or select a job from the flag menu. Use the garage to switch to a helicopter, boat, bike or plane. Select **Sandbox** on the title screen for unrestricted garage access, weather and time controls. Turn the device sideways on Android. Use the expand icon for fullscreen.

## Installation

Use Node.js 22.12+ or 24 with npm. Development and testing used Node 24.22.3. Run from the repository root.

```sh
npm ci
npm run dev -- --host 0.0.0.0
```

Open the URL Vite prints. For local mobile testing on the same trusted Wi-Fi network use the PC's LAN address and the printed port. Avoid exposing the development server to the internet.

### Production build

```sh
npm run build
npm run preview -- --host 0.0.0.0 --port 4173 --strictPort
```

Open http://localhost:4173 on the PC. The preview command serves the generated files for testing. To host the ready-made build without installing the project dependencies, extract the build ZIP and serve the folder containing index.html with a static HTTP server such as the following.

```sh
python3 -m http.server 4173
```

Use HTTP or HTTPS. Opening index.html directly with a file URL prevents module and worker loading. The build expects the domain root. All assets and audio are local. No backend, keys, player accounts or CDN are required.

### Vercel

Import the source project as a Vite project. Set the root directory to the directory containing package.json and vercel.json. Use npm ci, npm run build and dist as the install command, build command and output directory. Select Node 24. The supplied configuration sets long-lived caching on hashed assets. Serve .glb and the module worker from the same origin. For another static host copy the contents of dist to the site root.

## Saves

IndexedDB keeps a story save, a separate sandbox save and shared preferences per browser and origin. Autosave runs about every 25 simulated seconds, when the tab becomes hidden in play, and upon return to the main menu. Pause for manual Save and Load. Continue opens the story slot. Sandbox reopens its own slot. New Game begins a fresh story and the next save overwrites that slot. Saving on foot restores you in your last ride. World NPCs, debris and vehicle velocity reset. Clearing site data removes saves. A new hostname, port or browser will have its own saves.

## Test and modify

Start the production preview on port 4173 in a separate terminal, then run the following.

```sh
npm test
node tests/rig.mjs
node tests/kira.mjs
node tests/kira.mjs --mobile
```

Tests use Playwright with a Chromium executable. Set CHROME to its path if it differs from /usr/bin/chromium. Set BASE to target another server origin. Tests write their own captures under captures/. Rebuild the two botanical GLBs with npm run assets. Format with npm run format. TypeScript is checked by the build. The npm lock file pins dependencies.

- [Controls and game guide](CONTROLS.md)
- [Development status, architecture and known issues](DEVELOPMENT_STATUS.md)
- [Test results](PERFORMANCE.md)
- [Asset and dependency notices](ASSETS.md)
