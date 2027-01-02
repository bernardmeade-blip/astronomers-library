# Development Log — The Astronomer's Library

This log records releases, architectural decisions, performance constraints, and next steps so any contributor or AI assistant can pick up development cleanly.

## Live Environments & Branch Policy

- **Stable release (`v0.14`)**: `https://bernardmeade-blip.github.io/astronomers-library/`
  - Hosted from the root of `main`. **Never break or overwrite root files during dev work.**
- **Development release (`v0.17-dev`)**: `https://bernardmeade-blip.github.io/astronomers-library/dev/?room=MERIDIAN`
  - Source development happens on branch `multiplayer-prototype`.
  - Built/playable dev files are mirrored into `/dev/` on `main` for GitHub Pages hosting.
  - Increment `version` in `build.cjs` on every published dev release.

## Target Hardware & Performance Guardrails

- **Primary target**: Standalone **Meta Quest 3** (Meta Quest Browser, WebXR `local-floor`, 72/90 Hz).
- **Rendering architecture**:
  - Static environment meshes are batched per material via `mergeGeometries` into `solids` (`main.js`).
  - Dynamic repetitive elements use `THREE.InstancedMesh` (30 catalogue drawers, articulated local hand joints, 320 spell debris particles).
  - Keep total draw calls low even with **10 players** in the room; avoid per-frame object allocations (`Vector3`/`Quaternion`) inside `setAnimationLoop`.

---

## Version History

### v0.14 (Stable — `main` root)
- Full library interior (double-height bookshelves, 64-spine procedural atlas, spiral staircase, upper galleries, parallax storm window with lightning, animated hearth, tufted leather chairs, brass armillary sphere, 22 floating candles, 9 switchable lanterns, 2 interactive globes, 30 instanced catalogue drawers).
- Articulated translucent VR hands, flying crystal wand with spell bolts, impact shockwaves, wax-chip candle destruction, haptics and WebAudio effects.
- Enchanted star-dial double doors opening into the passage and circular observatory (`library` / `observatory` room tracking).

### v0.15-dev (`multiplayer-prototype` @ `8a06362`)
- Introduced transport-independent `window.LibraryMultiplayer` boundary in `multiplayer.js` backed by local `BroadcastChannel` (same-browser multi-tab testing only).
- Added initial remote avatar rendering (head, hands, wand) and synced door + lantern state.
- Drafted cooperative mystery scenario 01 in `scenarios/missing-meridian-lens.md`.

### v0.16-dev (`multiplayer-prototype` @ `7d39196`)
- Added dual-transport Photon Realtime Core (`@photonengine/realtime-core@6.0.1`) + `BroadcastChannel` fallback.
- Synced per-player wands, spell bolts/impacts, floating candles, all 30 catalogue drawers, both globes, hearth flame colour, armillary sphere, lanterns, and star-dial doors.
- Batched remote avatar meshes with shared geometries, zero per-frame pose allocations, stationary delta throttling, and added an in-VR Multiplayer row to the Library Settings panel.
- Vendored Three.js r180 ES modules in `vendor/three/` with dual bundled/ESM `build.cjs`.

### v0.17-dev (Current)
- **Live Photon Cloud configuration**:
  - Configured built-in Photon Realtime App ID (`DEFAULT_PHOTON_APP_ID`) and default `au` (Australia) region in `multiplayer.js` so `/dev/?room=MERIDIAN` works with zero configuration on desktop and Quest 3 headsets.
  - Moved custom App ID override into a collapsed **Custom Photon App ID** `<details>` section so the default HUD stays uncluttered.
  - Updated **Copy link** to emit clean auto-join URLs (`?room=MERIDIAN&mode=photon&auto=1`) without exposing custom query clutter when using project defaults.
  - Hardened `loadPhotonSdk()` with recursive `package.json` `exports` resolution (handles string or nested conditional `browser`/`import`/`default` entries and verifies `.wasm` availability).
- **Player identity & room visibility**:
  - Added optional **Display name** field (persisted in `localStorage`, sent via Photon `setPlayerName()` and local `hello`/`pose` packets, falling back to `Observer N`).
  - Added lightweight floating overhead **name badges** (`256×64` cached `CanvasTexture` sprite, zero per-frame redraws) above remote avatars, hiding avatars until their first pose arrives.
  - Added live **Library / Observatory** participant breakdown in the HUD status line whenever players split across rooms.

---

## Key Architectural Decisions

1. **Photon Realtime Core over Photon Fusion 3 Web / WebRTC**:
   - `@photonengine/realtime-core` maps directly onto our existing transport-independent adapter, uses native WebAssembly over WSS, provides server-stored `room.customProperties` for instant late-joiner sync without writing or hosting backend code, and cleanly handles 10-player rooms through corporate/home NATs where WebRTC mesh struggles.
   - Because Photon Realtime Core's JavaScript build does not support client-side Best Region pinging, `multiplayer.js` defaults to `au` via manual region selection (falling back automatically to the first allowed region if `au` isn't listed) and still allows switching to `Auto (Dashboard)` or other regions in the UI / `?region=...`.
2. **Authoritative Caster + Server-Backed Room Properties**:
   - Discrete toggles and puzzle triggers write to `room.customProperties`; `multiplayer.js` deduplicates echoes from the local client.
   - Transient VFX (spell bolts, candle bursts) travel as custom events (`EV_POSE=1`, `EV_SPELL=2`, `EV_CANDLE=3`).
3. **Zero-Config Quest 3 Onboarding**:
   - Photon App IDs are public client identifiers required by browser clients. Embedding `DEFAULT_PHOTON_APP_ID` lets Quest 3 players join immediately via a bookmark or copied invite link without typing a UUID on a virtual keyboard.

---

## Outstanding Work & Roadmap

### Next Immediate Steps (v0.18-dev)
1. **Live Quest 3 multi-headset playtest & tuning**:
   - Verify 3–4 player Photon Cloud session on standalone Quest 3 headsets (latency, pose smoothing, spell hit feel, frame rate, region stability).
   - Optionally vendor `@photonengine/realtime-core` (`index.mjs` + `realtimecore.wasm`) into `vendor/realtime-core/` so `/dev/` has zero third-party CDN runtime dependency.
2. **Articulated remote VR hands & voice chat**:
   - Pack local left/right index+grip curl values into `poseOut[29..30]` (already reserved in `multiplayer.js`) so remote VR players show pointing/gripping gestures.
   - Add optional WebRTC group/spatial voice chat signalled via Photon custom events (`EV_VOICE`) with an in-VR mute toggle in the Library Settings panel.
3. **Implement *The Missing Meridian Lens* (`scenarios/missing-meridian-lens.md`)**:
   - Interactive clues in-world: catalogue card on the window desk, clickable observatory telescope maintenance log, keeper register, and padded brass case (`M-17` / `QUARANTINE`) inside the right-hand bottom central catalogue drawer.
   - Facilitator/host controls (start scenario, private role assignment delivered via targeted Photon player events rather than public room properties, clue reveal, hint ladder, safe reset).
   - Readable in-VR parchment clue cards / floating journal UI.

### Medium-Term Priorities
4. **Photorealism & environmental detail**:
   - Upgrade key interior materials (`MeshStandardMaterial` with subtle procedural roughness/metalness + baked environment cubemap/PMREM for realistic brass, glass, leather and stone highlights within Quest 3 GPU budget).
   - Enrich the circular Observatory room (domed ceiling ribs, shuttered telescope slit showing night sky/conjunction, brass astrolabe/orrery, worktable, keeper's logbook, warm sconces).
5. **Interconnected rooms & spatial expansion**:
   - Design additional chambers branching off the library/observatory (e.g., Chart Room, Optical Workshop, Bell Tower) with room-scoped visibility culling so Quest 3 frame time remains constant as the world grows.
   - Add articulated remote finger poses (pack left/right index+grip curl into `poseOut[29..30]`, already reserved in `multiplayer.js`) and subtle player badges/initials for quick identification in 4–10 player sessions.
