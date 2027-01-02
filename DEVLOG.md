# Development Log — The Astronomer's Library

This log records releases, architectural decisions, performance constraints, and next steps so any contributor or AI assistant can pick up development cleanly.

## Live Environments & Branch Policy

- **Stable release (`v0.14`)**: `https://bernardmeade-blip.github.io/astronomers-library/`
  - Hosted from the root of `main`. **Never break or overwrite root files during dev work.**
- **Development release (`v0.18-dev`)**: `https://bernardmeade-blip.github.io/astronomers-library/dev/?room=MERIDIAN`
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
- Introduced transport-independent `window.LibraryMultiplayer` boundary in `multiplayer.js` backed by local `BroadcastChannel`.
- Added initial remote avatar rendering and synced door + lantern state; drafted `scenarios/missing-meridian-lens.md`.

### v0.16-dev (`multiplayer-prototype` @ `7d39196`)
- Added dual-transport Photon Realtime Core (`@photonengine/realtime-core@6.0.1`) + `BroadcastChannel` fallback.
- Synced per-player wands, spell bolts/impacts, floating candles, all 30 catalogue drawers, both globes, hearth flame colour, armillary sphere, lanterns, and star-dial doors.
- Vendored Three.js r180 ES modules in `vendor/three/` with dual bundled/ESM `build.cjs`.

### v0.17-dev (`multiplayer-prototype` @ `e120107`, published via PR #1 `08fb618`)
- Configured built-in Photon Realtime App ID and Australia (`au`) default region; verified live remote multi-player test over Photon Cloud.
- Added floating overhead name badges and hardened dynamic Photon SDK/WASM loader.

### v0.18-dev (Current)
- **Two-Step Start Screen Lobby & Clean In-Game Viewport (`multiplayer.js`, `main.js`)**:
  - **Step 1 (Join Room)**: Atmospheric full-screen welcome card over the live scene for entering display name, room code, session mode (`Photon Cloud` / `Local Tabs` / `Explore Solo`), and region before entering the world.
  - **Step 2 (Choose Your Scholar)**: Connects to the room first so players see the live participant roster and claim an **exclusive scholar avatar** in real time; taken avatars lock with `Taken · <Name>` and release automatically when a player switches or leaves (cleaned up by Master Client and validated against live `room.players`).
  - **Clean gameplay screen**: Clicking **Enter Library** or **Enter VR** dismisses the Start Screen and hides the bottom `<aside>` title/instructions banner completely, leaving only a tiny top-left corner pill (`MERIDIAN · 2/10 · Menu (M)`).
  - **Input focus guards**: Added `uiBlocksInput()` across `WASD`, `KeyE`, `KeyM`, `Escape`, and canvas pointer handlers so typing letters like `M` or `E` in a name never triggers in-game shortcuts, while `M` remains the in-game menu key.
- **Fixed Display Name Sync & 10 Thematic Library Scholar Avatars (`multiplayer.js`, `main.js`)**:
  - Fixed `"Observer 1"` fallback observed during live Photon testing by passing `connect({ username })`, broadcasting dedicated `EV_PROFILE = 4` events (`{ name, avatar, entered }`), and persisting `pn:<actor>` + `av:<avatarId>` in Photon `room.customProperties` for instant late-joiner sync.
  - Replaced generic spheres with **10 distinct, Library-themed scholar archetypes** (*Celestial Archivist*, *Royal Astronomer*, *Brass Artificer*, *Star Cartographer*, *Chronicle Keeper*, *Lunar Scribe*, *Aether Alchemist*, *Optics Apprentice*, *Solstice Navigator*, *Night Watchman*), each with draped cloak shoulders, gilded collar/clasp, and unique headwear/eyewear (pointed hat, wide-brim hat, beret + spectacles, tricorn, hood, crescent circlet, craftsman cap + goggles, scholar mortarboard + monocle, astrolabe crown, hooded cowl + gorget) — all merged into 3 cached `BufferGeometry` meshes per archetype to preserve Quest 3 draw-call budgets.
- **Photorealism, Textures & Observatory Detail (`main.js`)**:
  - Enabled `ACESFilmicToneMapping` (`exposure = 1.08`), `maxAnisotropy` up to 8×, and a one-time procedural indoor **PMREM environment map** (`scene.environment`) for rich metallic brass, wrought iron, satin oak, and oxblood leather reflections with zero per-frame overhead.
  - Upgraded `wood`, `ashlar`, `rug`, `brass`, `leather`, `iron`, `aged`, `dome`, and `tiles` to `MeshStandardMaterial`; rebuilt floor `tiles` with inlaid veined slate/marble flagstones, bevelled mortar lines, and a paired procedural roughness map.
  - Added vaulted oak ceiling beams with gilded bosses, window desk brass hourglass & rolled star charts, 140 gently drifting golden dust motes (1 `THREE.Points` draw call), and a richly detailed **Observatory** (passage stone/brass arches, brass compass-rose floor inlay, 12 arched brass dome ribs + apex oculus ring, 4 halo-lit wall sconces with zero extra `PointLight`s, detailed Victorian refractor telescope with equatorial pier, setting circles, counterweight, finder scope & Meridian Lens collar, and a Keeper's worktable with open Maintenance Logbook and brass lamp).

---

## Key Architectural Decisions

1. **Photon Realtime Core over Photon Fusion 3 Web / WebRTC**:
   - `@photonengine/realtime-core` runs natively in WebAssembly over WSS, requires zero hosted backend, and provides server-backed `room.customProperties` for late-joiner world state, player profiles (`pn:*`), and exclusive avatar locks (`av:*`).
2. **Exclusive Avatar Locking with Deterministic Tie-Break**:
   - Avatars are locked via `av:<id> = actorNumber` in `room.customProperties` and validated against live `room.players` so disconnected players never orphan an avatar. Simultaneous claims tie-break to the lower actor number.
3. **Quest 3 Performance Discipline**:
   - All new static geometry (ceiling beams, desk props, observatory dome ribs, telescope, Keeper's worktable) merges directly into existing `solids` batches (**0 extra draw calls**).
   - Observatory sconces and desk lamp use emissive glass + additive sprite halos rather than adding new `PointLight`s.
   - All 10 scholar avatars share cached merged geometries per archetype (3 draw calls for desktop avatars, max 6 for full VR avatars with hands + wand).

---

## Outstanding Work & Roadmap

### Next Immediate Steps (v0.19-dev)
1. **Implement *The Missing Meridian Lens* (`scenarios/missing-meridian-lens.md`)**:
   - Wire interactive clue objects onto the newly built props: catalogue card on the window desk, clickable Maintenance Logbook on the Observatory Keeper's worktable, telescope Meridian Lens collar inspection, and the padded brass case (`M-17` / `QUARANTINE`) inside the right-hand bottom central catalogue drawer.
   - Add facilitator/host controls (start scenario, private role cards delivered via targeted Photon events, clue reveals, hint ladder, safe reset) and readable in-VR parchment clue cards.
2. **Articulated remote VR hands & spatial voice chat**:
   - Pack local left/right index+grip curl values into `poseOut[29..30]` (reserved in `multiplayer.js`) so remote VR players show pointing/gripping gestures.
   - Add optional WebRTC group/spatial voice chat signalled via Photon custom events (`EV_VOICE`) with an in-VR mute toggle in the Library Settings panel.

### Medium-Term Priorities
3. **Interconnected rooms & spatial expansion**:
   - Add new chambers branching off the library/observatory (e.g., Chart Room, Optical Workshop, Bell Tower) with room-scoped visibility culling so Quest 3 frame time remains steady as the world grows.
4. **Optional self-hosting of `@photonengine/realtime-core`**:
   - Vendor `realtime-core` JS + `.wasm` into `vendor/realtime-core/` so `/dev/` has zero external CDN dependencies at runtime.
