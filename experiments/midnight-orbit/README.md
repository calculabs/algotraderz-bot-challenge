# Midnight Orbit • Babylon.js flight experiment

Open dist/Babylon.html directly in Edge or another WebGL 2 browser. This is a local preview. It does not sign you in, save results, post to Discord, change account settings, or submit trades.

## Simulation

Starts with a copy of the public board snapshot. Includes two extra demonstration hulls and a sample champion record. Figures in Simulation are examples. Only the simulator changes. Reset restores the last board snapshot, and leaving Simulation discards the changes.

- Trade adds a flat trade. Watch the ignition burst.
- Gain sets a new weekly peak and triggers a hull pulse.
- Loss deducts a loss, limited by the simulated cushion. Negative weekly returns cause amber flicker.
- Overtake moves a competing wingman into first by weekly percentage. Look for the rank change above the ship.
- Low room leaves 12% of the simulated loss allowance and brings up the partial shield.
- Breach exhausts the allowance, cuts the engines, and moves the pilot out of formation. The pilot remains selectable. Running another scenario for that pilot starts from idle.
- Idle clears the selected pilot’s trades and places them below active accounts when you switch away.

Scenario amounts and cushion changes illustrate the graphics. They do not model execution or account rules.

## Board

Board checks the published leaderboard JSON when opened, when the tab becomes visible, and every 60 seconds while visible. The timestamp is when the snapshot was generated. It can lag the interactive leaderboard. If the request fails, the last snapshot stays on screen. No polling occurs in Simulation.

Rank is the weekly percentage rank from the standings. The selected ship stays in front. The other ships are grouped in ranked pairs with the highest-ranked competitors closest to the camera. Click the focused ship or its readout to see details. Venture out opens the real account’s public stats page, including from Simulation. Demo ships have no external link.

## Ship showcase

Click the focused ship or its readout. The viewer shows the ship with the selected pilot’s paint, honors, rank and stats. Drag to orbit, pinch or scroll to zoom, and use 0 to reset. Babylon keeps the opening camera scale through the turn and widens only when the hull needs room. The side buttons cycle through standings. Esc closes the showcase and returns to the selected ship. Add #ship to the file URL for a direct preview.

## Flight controls

Drag to steer, scroll or pinch to zoom. Click another ship, use the Fleet menu, or use the arrow keys. Hold Boost or Shift to accelerate. C toggles wide view. Sound is optional. Reduced motion starts paused.

## Rebuild

With Node 20 or newer, run npm ci and npm run build. Run node telemetry.test.mjs for scenario and ranking checks. The supplied public snapshot is in snapshot.json. The input adapter and isolated scenarios are in telemetry.mjs. The Babylon flight loop lives in app.js. The fleet, ranking, and ship modules under ../../src come from the challenge repository.

The build writes dist/Babylon.html. export.mjs uses the original procedural Three.js assemblies at build time to bake six sets of geometry, paint channels and port positions. build.mjs checks the Babylon bundle for accidental imports of the vendored Three.js runtime. Babylon handles both the main scene and the featured ship viewer. The ringed planet, aurora, reflected lights, propulsion ribbons and particles use custom GPU shaders. The showcase uses a second WebGL context only after it has been opened.

Babylon.js is licensed under Apache 2.0. The Babylon page includes the license. Earth texture from NASA Earth Observatory, [Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Three.js and Barlow licenses are bundled under ../../src.
