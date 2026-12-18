# Asset provenance and licenses

The game uses original procedural geometry, shaders, narrative, map data, vehicle names, UI styling, synthesized sound effects and a generated music pattern. The title view is rendered from the live scene. No game screenshots, ripped models, licensed commercial music or external background images are used. The source package includes the generated assets and their generation logic.

| Content | Source | License |
| --- | --- | --- |
| Palm tree and low-detail grove | palm.mjs generates public/palm.glb and public/grove.glb | Project code and generated art |
| Main player and Idle, Walk and Run animation clips | User-supplied public/Kira.glb, loaded by src/kira.ts | No separate redistribution license was supplied. Verify rights before publishing. |
| Vehicles, NPCs, architecture, landscapes, water, sky and effects | src/models.ts, world.ts, landmarks.ts, atlas.ts, sky.ts, navigation.ts, render.ts | Project code and generated art |
| Audio and Pulse FM | src/sound.ts, synthesized with Web Audio | Project code and generated audio |
| 3D engine and GLTF utilities | Three.js | MIT |
| Physics and embedded WebAssembly | @dimforge/rapier3d-compat | Apache-2.0 |
| IndexedDB helper | idb-keyval by Jake Archibald | Apache-2.0 |
| UI icons | Lucide including Feather-derived icons | ISC and MIT notices |
| Anton, Barlow Condensed, Space Grotesk | Local Latin subsets distributed by Fontsource | SIL Open Font License 1.1 |

See public/licenses in the source or licenses in the production build for the notices shipped with these dependencies. The full Apache 2.0 text accompanies Rapier. Source development tools including TypeScript, Vite, Prettier and Playwright are installed through npm with their respective licenses. See the repository [LICENSE](LICENSE) for the Apache 2.0 terms. The private npm flag prevents accidental package publication. The supplied character model has no separate license statement. This project does not grant rights in any unrelated product or mark with a similar name.
