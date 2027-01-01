# The Astronomer’s Library
Serve the directory over HTTP on localhost for desktop preview. Keep the six JPEG textures alongside index.html. Use WASD to walk, drag to look and click the floor to move. Select the sphere near the fire to toggle rotation within five metres.

For GitHub Pages upload these extracted files to the repository root. Under Settings → Pages select Deploy from a branch, main, / (root), Save. Open the published HTTPS URL in Quest Browser, choose Enter VR and allow immersive access. Push the left stick in your chosen direction relative to your gaze. Tilt gently to move slowly. Full walking speed is 1.6 m/s. The guided stair speed remains unchanged. Flick the right stick sideways for a 30° snap turn. Point either controller at a clear patch of floor and press the trigger when the gold circle appears. Aim directly at the sphere and press the trigger to start or stop it.

## Spiral staircase
On the left as you enter, line up with the gold arrow at the foot of the stairs. Face the arrow direction and push forward (W on desktop). Keep holding forward to follow the curve, release to pause or pull back to reverse. Look around freely. The camera never turns automatically. At the top, follow the gallery towards the entrance to reach the opposite side. Walk along the upper arrow towards the stairs to descend. Select either gold circle with a trigger or click to skip the climb.

Solo prototype. No physical collision protection. Keep your headset boundary active. No accounts, external requests or backend.

The ready-to-run HTML includes Three.js and loads the six local JPEG files. To rebuild from source with Node installed, run
    npm install three@0.180.0 esbuild@0.28.2
    node build.cjs

## Library settings
Press Y on the left Quest controller or M on a keyboard. Point and pull either trigger or click a row. The physical system Menu button is reserved by the browser on some headsets. Use Y, M or Resume to close. Movement pauses while the panel is open.

Choose Walk + teleport, Walk only or Teleport only. All three retain snap turning and sphere interaction. Selecting Teleport only on the spiral places you on the nearer landing. Settings are saved in browser storage when available.

Rain falls on the glass. Separate towers stand in front of the mountain panorama. Lightning appears only during timed strikes. Lightning is enabled initially. Turn it off in settings to stop both the animated bolts and indoor flashes without stopping the rain.
