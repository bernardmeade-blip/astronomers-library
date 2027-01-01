# The Astronomer’s Library
Serve the directory over HTTP on localhost for desktop preview. Keep the six JPEG textures alongside index.html. Use WASD to walk, drag to look and click the floor to move. Select the sphere near the fire to toggle rotation within five metres.

For GitHub Pages upload these extracted files to the repository root. Under Settings → Pages select Deploy from a branch, main, / (root), Save. Open the published HTTPS URL in Quest Browser, choose Enter VR and allow immersive access. Push the left stick in your chosen direction relative to your gaze. Tilt gently to move slowly. Full walking speed is 1.6 m/s. The guided stair speed remains unchanged. Flick the right stick sideways for a 30° snap turn. Point either controller at a clear patch of floor and press the trigger when the gold circle appears. Aim directly at the sphere and press the trigger to start or stop it.

## Spiral staircase
Walk towards the first tread beside the lantern on the left. Hold forward to follow the spiral, release to pause, pull back to reverse. Enter between the rails from the upper gallery to descend. In either teleport mode, point at the lantern on your level and select it for a shortcut.

Solo prototype. No physical collision protection. Keep your headset boundary active. No accounts, external requests or backend.

The ready-to-run HTML includes Three.js and loads the six local JPEG files. To rebuild from source with Node installed, run
    npm install three@0.180.0 esbuild@0.28.2
    node build.cjs

## Library settings
Press Y on the left Quest controller or M on a keyboard. Point and pull either trigger or click a row. The physical system Menu button is reserved by the browser on some headsets. Use Y, M or Resume to close. Movement pauses while the panel is open.

Choose Walk + teleport, Walk only or Teleport only. All three retain snap turning and sphere interaction. Selecting Teleport only on the spiral places you on the nearer landing. Settings are saved in browser storage when available.

Rain falls on the glass. Separate towers stand in front of the mountain panorama. Lightning appears only during timed strikes. Lightning is enabled initially. Turn it off in settings to stop both the animated bolts and indoor flashes without stopping the rain.

## Hands and wand
The translucent hands follow the Quest controllers. Trigger pressure curls the index finger. Grip pressure curls the other fingers and thumb. The fingers are animated from controller inputs. Find the blue crystal wand on the rest at the front of the window desk. Point at the wand from across the room until the ray turns cyan, then squeeze and release the side grip to summon it into your moving hand. You can also reach within 85 cm of the handle and squeeze. Tap that grip again to send the wand back. The trigger on the wand hand casts a small bolt while the free hand retains its normal controls. Both triggers operate the settings panel when open.

Try hitting the brass armillary sphere beside the fireplace. On desktop press E to equip or return the wand, drag to look and click to cast. Return it to resume click teleportation.

## Running and spell impacts
Click the left stick while moving to run at 3.15 m/s. Centre the stick to stop running. Hold Shift with WASD on desktop. The guided spiral keeps its usual speed.

Bolts travel at 21 m/s and stop at the glass. A candle hit scatters wax and embers. The candle reforms after 20 seconds. Open Library settings with Y or M to mute spell sounds. Recoil feedback depends on controller support.

## Things to try
Reach out with an empty hand and touch the armillary sphere to start or stop its rotation. Touch one of the 30 brass catalogue pulls beside the doors, withdraw your hand and touch it again to close. Strike the fireplace to change the flame colour. Strike the circular dial on the doors to light up its stars, turn the ring through 360° and restore the floating candles. After three seconds the doors swing open over two seconds. Walk through the passage into the circular observatory and return the same way. The doors stay open for the session. Reload to reset the puzzle. The local room ID changes at the passage midpoint (library / observatory); multiplayer and voice chat are not yet connected.

## Lamps, globes and cabinets
Touch the brass pull beneath a high lantern, touch the glass of a reachable lamp or cast at the lantern to toggle it. The two stair lanterns keep their trigger shortcuts even when dark.

The display globes beside the doors have a decorative star field and a fictional island map. Touch either globe to start or stop it. A spell reverses rotation and toggles illumination. Lit globes spin faster.

You can also open or close any catalogue drawer by hitting its front with a spell. Each drawer operates independently.

## Multiplayer prototype (v0.15-dev branch)
The live solo version on main is unchanged. Serve this branch over HTTP (e.g. python -m http.server 8000). Open two desktop browser tabs at the same local address, reload both to start from a fresh scene, enter the same room code and click Join local test in each. Walk away from the shared spawn point in one tab to see the other player's translucent head. In VR, tracked hands and held wands are included in presence data, but require actual headset testing. Open the door or toggle a lantern in one tab to check the other tab; late joiners receive previously shared door and lamp updates while a participant remains. Leave returns to solo mode; reload to reset scene state.
This transport uses BroadcastChannel, which only works between tabs in the same browser profile and origin. It is NOT cross-device or Internet multiplayer. Session codes isolate tests but provide no authentication. The scene adapter (capture, receive, apply, frame, remove) is ready to be connected to a real Photon transport once a Fusion 3 App ID and SDK integration are available. Not yet synced: spell projectiles, drawers, globes, candle state, voice, persistent sessions. No Photon traffic or credentials are involved.
