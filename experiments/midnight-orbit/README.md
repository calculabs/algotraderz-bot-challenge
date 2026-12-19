# Midnight Orbit • Babylon.js challenge board

Run `npm ci` and `npm run build` in this directory. Open [Midnight Orbit](dist/Babylon.html) directly in Edge or another WebGL 2 browser. This is a local preview. It does not sign you in, save results, post to Discord, change account settings, or submit trades.

## Orbit and hangar

The weekly leaders fly in orbit. When featured, the first-place AlgoShip banks farther and catches a gold glint. Its stats have a gold frame. Select a wingman to bring it forward. The outgoing leader banks low and the far AlgoShip crosses above. If you select another AlgoShip during the turn, the fleet finishes the crossing before moving to your latest selection. Click the lead AlgoShip or its readout for the featured viewer. Use **Hangar** or press **H** to descend through the atmosphere. The camera comes through the clouds in Above, eases through Launch, then settles on Deck. Choose a view to take over during the approach. The hangar holds everyone outside the top three, including pilots waiting for their first trade. Click an AlgoShip or its nameplate to inspect it. All pads share one deck that fits the screen. Smaller nameplates show full stats on tap.

On the live board, choose **Week** or a trading day and **% Return** or **$ P&L**. The podium, hangar, pilot menu and Standings follow the same ranking. The official result stays on weekly percentage return. In the offline simulation the hangar has a separate weekly P&L or return sort. Unranked AlgoShips start on a separate row below all competing AlgoShips.

Choose **Deck** for the skyline, **Launch** for a view over the engines, or **Above** for a straight overhead view. Press **C** to cycle through them. Open [the launch perspective](dist/Babylon.html#launch) or [the deck with the Sunset skyline](dist/Babylon.html#hangar) directly.

In Deck, the fleet faces the windows along the perspective lines of the floor. Use the window picker beside Sound or press **V** to cycle through [Sunset](dist/Babylon.html?sky=sunset#hangar), [Lucent Tide](dist/Babylon.html?sky=tide#hangar), [Rose Veil](dist/Babylon.html?sky=rose#hangar), and [Drifters](dist/Babylon.html?sky=drifters#hangar). Sunset is the default. The window choice follows you through Deck, Launch and Explore until you reload. Above stays fixed.

Hover over any AlgoShip or its nameplate to flare its engines and highlight its stats. In the hangar, the pad also lights up. Keyboard focus on the nameplate does the same. On touchscreens, hold the AlgoShip for a moment and release to stop. The AlgoShip also lifts and tips its nose in Orbit, Deck, Launch and Explore. Above keeps the AlgoShips in place. Hover never changes the selected pilot, standings or trade state.

In **Deck** or **Launch**, drag an AlgoShip to spin it on its pad. Click once to inspect it, or double-click or double-tap to glide closer. Drag empty space or choose **Explore** to orbit the current bay. Scroll or pinch to zoom, then move with WASD or a two-finger drag. The arrow buttons cycle between AlgoShips. Click **Reset**, choose a camera preset, or press **Esc** to return to the arranged view. **Above** stays fixed and still opens AlgoShip details on click.

Use **Orbit** or **H** to go back. The pilot menu at bottom left lists both groups. If the selected pilot changes groups, the camera follows them. A paused flight or a reduced motion preference skips the trip. The button shows the number of pilots at the destination and is disabled when the destination is empty.

## Simulation

Starts with a copy of the public board snapshot. Includes two extra demonstration hulls and a sample champion record. Figures in Simulation are examples. Only the simulator changes. Reset restores the last board snapshot, and leaving Simulation discards the changes.

- Trade adds a flat trade. Watch the ignition burst.
- Gain sets a new weekly peak and triggers a hull pulse.
- Loss deducts a loss, limited by the simulated cushion. Negative weekly returns cause a soft flicker in the chosen engine color.
- Overtake promotes another competing account to first, preferring a pilot in the hangar.
- Low room leaves 12% of the simulated loss allowance and brings up the partial shield.
- Breach exhausts the allowance, cuts the engines, and moves the pilot out of formation. The pilot remains selectable. Running another scenario for that pilot starts from idle.
- Idle clears the selected pilot’s trades and places them below active accounts when you switch away.

Scenario amounts and cushion changes illustrate the graphics. They do not model execution or account rules.

## Board

Board checks the published leaderboard JSON when opened, when the tab becomes visible, and every 60 seconds while visible. The timestamp is when the snapshot was generated. It can lag the interactive leaderboard. If the request fails, the last snapshot stays on screen. No polling occurs in Simulation.

Rank follows the selected period and metric in Standings. Pilots with no eligible trade have no rank. Venture out opens the real account’s public stats page, including from Simulation. Demo AlgoShips have no external link.

## AlgoShip showcase

Click the focused AlgoShip or its readout to fly from its current position into the viewer. Selecting a hangar AlgoShip does the same. Paused flight, reduced motion and links from Standings open the preview directly. The viewer shows the AlgoShip with the selected pilot’s paint, honors, rank and stats. Drag to orbit, pinch or scroll to zoom, and use 0 to reset. Babylon keeps the opening camera scale through the turn and widens only when the hull needs room. The side buttons and left/right arrow keys fly the next or previous AlgoShip into view. Hold Shift with the arrow keys to rotate the current AlgoShip. With reduced motion enabled, switching AlgoShips is immediate. Browsing the fleet keeps the original scene and AlgoShip selected. Close with ×, Esc or a click outside to send the AlgoShip back to its formation slot or hangar pad. If its home is in the other scene, it flies off toward that scene while the camera stays put. Add #ship to the file URL for a direct preview.

## Flight controls

Drag empty space to orbit the formation. Drag an AlgoShip to steer. Scroll or pinch to move in or out. Double-tap empty space, click the reset arrow or press 0 to return to the chase camera. Click another AlgoShip, use the pilot menu, or use the arrow keys. Hold Boost or Shift to accelerate. C toggles wide view. Sound is optional. Reduced motion starts paused.

## Rebuild

With Node 20 or newer, run npm ci and npm run build. Run npm test for scenario and ranking checks. The supplied public snapshot is in snapshot.json. The input adapter and isolated scenarios are in telemetry.mjs. The Babylon flight loop lives in app.js. The fleet, ranking, and AlgoShip modules under ../../src come from the challenge repository.

The production entry live.js reads the public roster and account shares, with a same-week snapshot fallback. It builds dist/index.html. The separate simulation entry preview.js builds dist/Babylon.html. Both use the six hulls, paint channels and port positions in fleet.json. Only run npm run bake when editing the original procedural Three.js source models. build.mjs checks the Babylon bundle for accidental imports of the vendored Three.js runtime. Babylon handles the main scene, featured AlgoShip viewer and editor. The ringed planet, aurora, reflected lights, propulsion ribbons and particles use custom GPU shaders. The showcase uses a second WebGL context only after it has been opened.

Babylon.js is licensed under Apache 2.0. The Babylon page includes the license. Earth texture from NASA Earth Observatory, [Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Three.js and Barlow licenses are bundled under ../../src.
