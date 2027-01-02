# Development Log — The Astronomer's Library

This log records releases, architectural decisions, performance constraints, and next steps so any contributor or AI assistant can pick up development cleanly.

## Live Environments & Branch Policy

- **Stable release (`v0.14`)**: `https://bernardmeade-blip.github.io/astronomers-library/`
  - Hosted from the root of `main`. **Never break or overwrite root files during dev work.**
- **Development release (`v0.16-dev`)**: `https://bernardmeade-blip.github.io/astronomers-library/dev/?room=MERIDIAN`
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

### v0.16-dev (Current)
- **Genuine internet multiplayer via Photon Realtime Core (`@photonengine/realtime-core@6.0.1`)**:
  - Zero server hosting or administration; connects directly from GitHub Pages over secure WebSockets (`wss://`).
  - Supports up to **10 players per room** (`ALIB_<CODE>`), with free Photon Cloud Dev tier (20 CCU, 60 GB/month).
  - Retains **Local tabs (`BroadcastChannel`)** as an offline/zero-account fallback using the exact same scene adapter.
  - Dynamically loads `@photonengine/realtime-core` only when Photon mode is used (tries local `./vendor/realtime-core/` first, then resolves `package.json` + `realtimecore.wasm` from jsDelivr / unpkg so solo and local modes make zero external requests).
  - Supports URL query parameters (`?room=MERIDIAN&mode=photon&region=au&appid=<uuid>&auto=1`), `localStorage` persistence, one-click **Copy link** invite URLs for Quest 3 headsets, and automatic reconnect on `timeoutDisconnect`.
- **Full environmental & magical interaction sync**:
  - **Per-player wands**: Each player summons and wields their own wand from the desk stand so all players can cast spells together.
  - **Spell bolts & impacts** (`EV_SPELL`): Remote players see flying bolts, trails, sparks, impact shockwaves and distance-attenuated audio; only the casting client authoritatively publishes state changes to prevent double-toggles.
  - **Floating candles** (`EV_CANDLE`): Candle hits (and door-unlock restorations) broadcast so wax-chip bursts and 20 s reform timers stay synchronized.
  - **Persistent room state** (Photon `room.customProperties` + local Lamport snapshot for automatic late-joiner sync):
    - `door` (`boolean`) — star dial & hinged observatory doors
    - `hearth` (`boolean`) — blue / orange fireplace flames
    - `orb` (`boolean`) — brass armillary sphere rotation
    - `lamp:0..8` (`boolean`) — all 9 lanterns
    - `drawer:0..29` (`boolean`) — all 30 catalogue drawers
    - `globe:0..1` (`int32` bitmask: bit 0 active, bit 1 lit, bit 2 reversed) — both display globes
- **Bandwidth & Quest 3 optimisations**:
  - Packed poses into compact `Float32Array(32)` (~128 bytes/frame) at 15 Hz while moving, dropping to a 2 Hz heartbeat when stationary (`poseDeltaExceeded` threshold).
  - Replaced 13 per-avatar meshes with **shared merged geometries** (2 draw calls for desktop avatars, max 6 for VR avatars with hands + wand; zero `BufferGeometry` allocation/disposal churn when players join/leave).
  - Eliminated per-frame `Vector3`/`Quaternion` heap allocations in `capture()` and `frame(dt)`.
  - Cached `spellColliders` instead of rebuilding the array on every spell cast; raised concurrent bolt cap from 8 to 16 for multi-player casting.
- **In-VR Multiplayer Controls**:
  - Added a live **Multiplayer** status & Join/Leave row inside the in-world Library Settings panel (`Y` on Quest / `M` on desktop).
  - Automatically hides the 2D HTML `#library-multiplayer` overlay while in immersive VR or while the settings panel is open.
- **Self-hosted ESM dev build**:
  - Vendored Three.js r180 ES modules in `vendor/three/` (`three.core.min.js`, `three.module.min.js`, `RoundedBoxGeometry.js`, `BufferGeometryUtils.js`) and updated `build.cjs` so dev builds work with or without `esbuild` installed while preserving single-file bundling for future stable releases.

---

## Key Architectural Decisions

1. **Photon Realtime Core over Photon Fusion 3 Web / WebRTC**:
   - `@photonengine/realtime-core` maps directly onto our existing transport-independent adapter, uses native WebAssembly over WSS, provides server-stored `room.customProperties` for instant late-joiner sync without writing or hosting backend code, and cleanly handles 10-player rooms through corporate/home NATs where WebRTC mesh struggles.
   - Because Photon Realtime Core's JavaScript build does not support client-side Best Region pinging, `multiplayer.js` supports both `default` mode (governed by the Photon Dashboard Region Allowlist, e.g. `au`) and explicit `select` mode via the Region dropdown or `?region=au`.
2. **Authoritative Caster + Server-Backed Room Properties**:
   - Discrete toggles and puzzle triggers write to `room.customProperties`; `multiplayer.js` deduplicates echoes from the local client.
   - Transient VFX (spell bolts, candle bursts) travel as custom events (`EV_POSE=1`, `EV_SPELL=2`, `EV_CANDLE=3`).
3. **Keeping `DEFAULT_PHOTON_APP_ID` configurable**:
   - Currently left blank in `multiplayer.js` until a dedicated Photon Realtime App ID is provided. Once pasted into `DEFAULT_PHOTON_APP_ID` (or passed via `?appid=...`), `/dev/?room=MERIDIAN` works with zero setup on any Quest 3 headset.

---

## Outstanding Work & Roadmap

### Next Immediate Steps (v0.17-dev)
1. **Configure & live-test Photon Cloud across Quest 3 headsets**:
   - Add the project's Photon Realtime App ID (either in `DEFAULT_PHOTON_APP_ID` in `multiplayer.js` or via saved URL link) and verify 3–4 player latency, room sync, and Quest 3 frame timing in live playtests.
   - Optionally vendor `@photonengine/realtime-core` (`index.mjs` + `realtimecore.wasm`) into `vendor/realtime-core/` so `/dev/` has zero third-party CDN runtime dependency.
2. **Implement *The Missing Meridian Lens* (`scenarios/missing-meridian-lens.md`)**:
   - Interactive clues in-world: catalogue card on the window desk, clickable observatory telescope maintenance log, keeper register, and padded brass case (`M-17` / `QUARANTINE`) inside the right-hand bottom central catalogue drawer.
   - Facilitator/host controls (start scenario, private role assignment delivered via targeted Photon player events rather than public room properties, clue reveal, hint ladder, safe reset).
   - Readable in-VR parchment clue cards / wrist or floating journal UI.

### Medium-Term Priorities
3. **Voice communication**:
   - Evaluate WebRTC spatial audio (signalled through Photon custom events, using Quest 3 microphone + `THREE.PositionalAudio`) or Photon Voice for room-aware voice (library vs observatory acoustics).
4. **Photorealism & environmental detail**:
   - Upgrade key interior materials (`MeshStandardMaterial` with subtle procedural roughness/metalness + baked environment cubemap/PMREM for realistic brass, glass, leather and stone highlights within Quest 3 GPU budget).
   - Enrich the circular Observatory room (domed ceiling ribs, shuttered telescope slit showing night sky/conjunction, brass astrolabe/orrery, worktable, keeper's logbook, warm sconces).
5. **Interconnected rooms & spatial expansion**:
   - Design additional chambers branching off the library/observatory (e.g., Chart Room, Optical Workshop, Bell Tower) with room-scoped visibility culling so Quest 3 frame time remains constant as the world grows.
   - Add articulated remote finger poses (pack left/right index+grip curl into `poseOut[29..30]`, already reserved in `multiplayer.js`) and subtle player badges/initials for quick identification in 4–10 player sessions.
