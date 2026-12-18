# Bayline

An original 3D driving game with solo play and multiplayer Free Drive set in Caldera City. Start on Ocean Drive, take contracts, and explore six districts on foot or by car.

## Play

Double-click **index.html** and open it in a browser with WebGL 2 enabled. The file includes the game, renderer, scenery, sounds, and fonts. You can copy it by itself and play offline. Sound starts after your first input.

To play through npm, run `npm ci` once on a fresh checkout and `npm start` from the project folder. Open [Bayline](http://127.0.0.1:8080/). The local server and the offline file have separate browser saves.

**For a cinematic drive**, press **T** for night, **N** for rain, then **U** to hide the interface and world markers. Press **U** again to bring them back. To see the driver up close, stop, press **F**, tap **C** twice, then hold **B** or drag around the character.

Your first job is **Marina Run**. Drive straight toward the yellow marker, then follow the new route to the marina. Slow down before turning. Hit **J** to leave the contract and explore, or press **M** to set a temporary purple waypoint. Clearing or reaching the waypoint restores the contract route.

| Control | Action |
| --- | --- |
| W / S or ↑ / ↓ | Accelerate, brake and reverse |
| A / D or ← / → | Steer |
| WASD or arrows on foot | Walk relative to the camera |
| F | Exit below 22 km/h or approach a nearby car. Press again to cancel the walk or block a shove when prompted |
| Y | Plan Free Drive or change the current journey |
| O | Cycle automatic, off, intermittent, low and high wipers |
| [ / ] | Shift down / up in the R34 in Simulation |
| 1 / 2 / 3 / 4 | Punch / kick / timed block / dodge while unarmed |
| L | Open the car collection while stopped in your personal car |
| I | Freeze the scene to inspect your car. Drag to orbit and scroll to zoom |
| Shift | Boost or sprint |
| Space | Handbrake or jump |
| Drag | Rotate the camera |
| C / hold B | Cycle through four driving views or three walking views / look behind |
| M | Open or close the map |
| J | Switch between contracts and free roam. Leaving resets the current contract |
| G | Use a nearby garage |
| R | Return to the road or call your car on foot |
| Q / V | Change radio station / toggle sound |
| H | Honk to ask traffic to move over, or wave to a pedestrian on foot |
| K | Start the Black Ledger side job |
| T / N | Toggle day and night / toggle rain |
| U | Hide or show the interface and markers |
| Esc or P | Pause or resume |

On a touch screen, use the onscreen buttons, drag the view, tap the radar for the map and tap the pause button for more options. Landscape gives you more room to steer.

## Install on a phone

Use the HTTPS address of the hosted game on a phone with WebGL 2. On Android, open the game in Chrome and choose **Install Bayline** in the pause menu if available, or use the browser's install option. On iPhone use Safari, choose **Share → Add to Home Screen**, then **Open as Web App** and **Add**. See the [installability guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) and [Apple's home-screen instructions](https://support.apple.com/guide/iphone/bookmark-a-website-iph42ab2f3a7/ios).

Allow the first download to finish online. The app caches the game for offline play. Multiplayer needs a live server connection. A local Wi-Fi HTTP address can run the game in the browser but phones generally require HTTPS for the offline app. The desktop offline file still runs by itself. Browser profiles and origins maintain separate saves.

For hosting, use the combined mobile and multiplayer archive. Extract it on a single Node.js 20+ web service with HTTPS and run `npm start`. There are no runtime packages to install. The archive includes the server, built game, manifest, icons and offline worker.

## Play from different locations

On a Mac with Node 20 or newer, double-click **Start Internet Play.command**. This makes the game and room server public through [localhost.run](https://localhost.run/docs/) while the launcher runs. The service handles the connection. Anyone with the URL can access the game. Share it privately.

1. Open the temporary HTTPS address printed by the tunnel. Leave Terminal open and the Mac awake.
2. Choose **Free Drive**, enter the random room code from Terminal, choose a route and start.
3. Send friends the full browser address including the part beginning with `#room=`. They open it, select **Free Drive** and start. Check for **2 online**.
4. Press Control-C in Terminal to stop. If the free tunnel expires, restart and send the new link. Networks blocking SSH may require a public Node host instead.

## Multiplayer Free Drive

1. On a Mac double-click **Start Multiplayer.command**. Alternatively, run `npm run multiplayer` in the game folder. The included build runs with Node.js 20 or newer. Keep the terminal open. This command also listens on the local network.
2. Open the **Wi-Fi address** printed by the server on each device, including the host. Press **Y** or tap **Free Drive**. Type a room code such as **RIDGE** and choose a departure. Try **Tea valley** and **Empty highway**.
3. Start driving. Share the full address from the browser with friends on the same network. Opening it and pressing **Y** fills in the room and initial settings. Each player can pick a different car. Alternatively, enter the same code and departure manually.
4. Check the number of connected drivers above the road. Mint numbers on the radar show other drivers. Clear the code and apply settings to go solo. A driver who gets out of a car rejoins when they get back in.

Each room supports eight drivers. Codes use 3–16 letters, digits or hyphens and are case insensitive. Anyone with the code can join. Cars pass through each other. The server relays car positions, headings, speeds, steering, brake lights, body angles, models and paint. Traffic, weather, pedestrians, contracts and saves run independently on each device.

For Internet play, run one instance of `npm run multiplayer` on a public Node host with HTTPS and share its URL. The server accepts the host's `PORT` variable. Keep the game and its `/drive` endpoint on the same origin. Rooms live in memory. The offline file and static hosting support solo play only.

## Free Drive

For smoother phone play select **Low**, **Clear** and **Empty highway**. Use the exterior camera. Low reduces reflections, shadows and exterior car detail on mobile.

To drift, reach 55–70 km/h on an open bend. Steer with your left thumb and slide your right thumb from ▲ to **DRIFT** for about 0.4 seconds, then back to ▲. Briefly steer the other way to straighten up. On a keyboard use **Space** for the handbrake.

Press **Y** and choose a mood first. It fills in an editable departure, time, traffic level and weather. Choose a car and start. **Rain drive** starts in the cockpit. For a dry comparison, choose **Free exploration**, **Tea valley → Ridge tunnel**, **Clear** and **Empty highway**. Try the R34, then the Century G60. The rough stretch starts near the 1.75 km route marker. **O** adjusts the wipers. **C** changes the view.

The 11.6 km highway connects the two northern city exits. Eight departure points share this road and its gravel branch. The two mountain tunnels, valley village, alpine snowfields, beach and port are part of the same world. Follow the road back into the city to connect the ends. Snow requires alpine elevation. A full day lasts 30 minutes. Use **Y** to adjust conditions and resume in place. A new departure resets the journey. **J** returns to contracts.

Stop beyond the white line at a fuel or garage canopy to service the car. **G** opens the garage while stopped. Fuel and charging are accelerated for play. Discoveries pay $75, each kilometre pays $125, and 3 km unlocks Summit Touring. Select the optional clean drive to earn $400 for 2 km without damage.

**Simulation** disables boost and enables manual shifting in the R34. Use the bracket keys or gear buttons. The clutch is automatic. Free Drive uses per-wheel suspension, tire load, braking and traction. City contracts retain the quicker arcade acceleration and braking. Simulation fuel and EV charge use estimates of wheel work and drivetrain losses. Other combustion modes use faster distance-based fuel consumption.

On foot, holster with **E** and face a nearby pedestrian. A punch or kick connects around the middle of its animation. Watch the stamina bar and time your block or dodge against a counter. Walk away or use **F** to enter a nearby vehicle.

## Car collection

Stop in your own car and press **L** or tap **Cars**. Use **← / →**, **A / D** or the onscreen arrows to switch models. Drag to look around the car, scroll to zoom and select a paint swatch. Press **Enter** or tap **Drive** to keep your choice. **Esc** cancels. The collection is free and available outside timed races. Switching models keeps your existing damage and upgrades.

| Drive | Models |
| --- | --- |
| Rear-wheel | Veloce GT, BMW M3 E46, BMW M4 G82, Rolls-Royce Phantom VIII, Toyota Century G50 and G60 |
| All-wheel | BMW M5 F90, Nissan Skyline GT-R R34, Nissan GT-R R35, Huracán EVO, Xiaomi YU7 Max, Summit Touring |
| Front-wheel | Honda Fit RS and GE6, Toyota Wish Z20 |

The R34 has dedicated exterior and right-hand-drive interior geometry, working gauges and three levels of detail. The M3 E46, R35, Phantom and Fit use four additional imported body meshes. Both Fit variants use one source mesh. Trim levels, interiors and lamp layouts are approximations. Other cars use adapted platforms with reshaped geometry, wheels, lights and trim. The collection shows length, width, height and wheelbase in millimetres. The handling and engine sounds are tuned for the game. Try the same corner in the Fit and the M4 to feel how the front and rear tires react under power.

From the starting camera, tap **C** three times to see the road from the driver's seat. The instrument panel shows speed, engine speed, gear and vehicle condition. Check the rear-view mirror and toggle rain with **N** to see the wipers and tire spray. Leave extra braking room on wet roads.

### Vehicle tuning

Dimensions and powertrain targets for the six priority variants come from the project brief. The other production cars use reference dimensions from the [BMW E46 manual](https://bmwtechinfo.bmwgroup.com/tech_training_manual/ST041%20E46%20M%20Complete%20Vehicle.pdf#page=8), [M4 dimension drawings](https://www.press.bmwgroup.com/france/article/attachment/T0317563FR/461206#page=4), [F90 launch specifications](https://newsroom.bmwgroup.com/americas/en-ca/the-all-new-bmw-m5-the-quintessential-high-performance-sedan), [Phantom brochure](https://autocatalogarchive.com/wp-content/uploads/2019/03/Rolls-Royce-Phantom-2018-INT.pdf#page=25), [Toyota Century history](https://www.toyota-global.com/company/history_of_toyota/75years/vehicle_lineage/car/id60010476/), [Wish 1.8X catalogue](https://toyota.jp/ucar/catalog/brand-TOYOTA/car-WISH/200904/10054525/) and [Honda Fit specifications](https://www.honda.co.jp/factbook/auto/fit/200710/20.html). These are target dimensions. Mirrors, spoilers, tires and trim can project beyond the body. Fictional vehicles have estimated measurements. Tire radii, drag, suspension rates, gearing and grip are estimates. The EVO uses an estimated running mass of 1,550 kg alongside its 1,422 kg dry reference.

| Model | Mass (kg) | Wheelbase (m) | Transmission | Simulated 0–100 km/h (s) |
| --- | ---: | ---: | --- | ---: |
| Skyline R34 | 1,560 | 2.665 | 6MT | 4.86 |
| GT-R R35 | 1,753 | 2.776 | 6-speed DCT | 3.61 |
| Century G60 | 2,370 | 3.090 | eCVT | 8.74 |
| Fit GE6 | 1,010 | 2.500 | CVT | 13.76 |
| Huracán EVO | 1,550 | 2.620 | 7-speed DCT | 2.77 |
| YU7 Max | 2,405 | 3.000 | Single-speed EV | 3.50 |

These are repeatable game timings from the Ocean Drive departure with no traffic, upgrades, rain or boost, automatic shifts and 0.01 second simulation steps. They measure the current tuning, with no manufacturer validation.

## Taking a car

Try the yellow taxi waiting about 15 metres ahead on the right when you first arrive on Ocean Drive. Press **F** to exit, walk close to the taxi and press **F** again. The character walks to the handle and swings the door open. If the driver resists, press **F** during **Block shove** or tap **Block** to avoid losing four health points. The rest of the fight and entry play automatically. Driving resumes once the door shuts.

The driver flees on foot. Nearby witnesses may stop or run. Empty cars skip the struggle. Look for a clear door if parked too close to a wall. To return to your personal car, get out and press **R** on foot.

## Crash damage

Impacts dent the front, rear or sides based on the angle and closing speed. A hit can scrape paint, knock out lights and push the other car off course. Hard braking leaves tire marks. The percentage by the speedometer shows the condition of a damaged car. Below 55%, acceleration and top speed drop. A damaged engine can start smoking.

Dents stay with each vehicle during the session. **R** returns a car to the road with at least 50% condition and leaves the body damage in place. Select **Find nearest garage** on the map, drive there and press **G**. **Repair & recover** costs $200 and restores the car and driver. Armor reduces the severity of later impacts. Wreck recovery or reloading starts you back in the repaired personal car.

## Things to try

- Complete the six contracts in order, including two checkpoint races. After the last one, press **J** to start a new run.
- Look for green dollar signs. Each of the 12 stashes pays $250. Approach on foot if you cannot reach one by car.
- Head for an orange triangle. Follow the arrows up the ramp at speed and clear at least 12 metres. The first successful landing per ramp earns $350.
- There are no police or wanted levels. A wreck costs up to $150 and returns you to Ocean Drive.
- Use a turquoise **G** garage to repair damage, change paint, or upgrade engine performance and armor.

Progress saves to browser storage when you confirm a car choice, earn a payout or make a purchase. Your selected model and paint, cash, completed contract count, upgrades, collected stashes and records persist. A reload starts you on Ocean Drive at the beginning of the current contract. Use the same browser profile and file location. Private browsing and local file storage restrictions can prevent saves.

## Development

Use Node.js 20 or newer. Run `npm run dev` to build, serve the game and automatically rebuild after edits to **src/**, **assets/** or **build.mjs**. Reload the page after a rebuild. Use `PORT=8081 npm run dev` on macOS or Linux to choose another local port.

- `npm run build` regenerates **index.html** with the assets and decoders embedded.
- `npm run preview` serves the last build.
- `npm test` runs the simulation, deformation and room tests.
- `npm run test:mobile` checks installability and launches Free Drive offline using an emulated touch device.
- `npm run test:online` opens two independent Chrome sessions and verifies joining, driving and disconnecting.

The renderer uses WebGL 2. Distant vehicles use simplified meshes. If the frame rate stays low, the game reduces rendering resolution and then turns off planar road reflections.

`npm run test:browser` builds the game and a separate test version, then runs Playwright against a local Chrome installation. You can set `CHROME_PATH` to select the executable. Screenshots go in **test-results/**. The separate test version exposes simulation controls used for repeatable checks. The player build omits these controls.

## Credits

The combustion mix layers synthesized sounds with [Engine.wav by CogFireStudios](https://freesound.org/people/CogFireStudios/sounds/421001/) (CC0). The turbo release follows pressure and throttle changes. The recording is shared across combustion vehicles.

The R34 by [ARjun.JS](https://sketchfab.com/3d-models/gtr-r34-f040d64eefbb41fc9766aef2fd1f0f0a) and mountain trees by evolveduk are adapted under CC BY 4.0. The highway uses [Poly Haven asphalt](https://polyhaven.com/a/asphalt_02), [mossy rock](https://polyhaven.com/a/mossy_rock) and adapted elevation data from the Kalaw area.

The M3, Phantom, Fit and R35 are also CC BY 4.0 adaptations. Source links, authors and changes are in [asset credits](assets/CREDITS.txt). Other vehicles, characters, city pavement and skies come from [tevy](https://tevy.dev/) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). See [asset credits](assets/CREDITS.txt) for the individual sources and versions. Bayline adds original clothing details, animation layers, vehicle materials, damage and city scenery. The credits and licenses for Three.js, meshoptimizer, Basis Universal, Barlow, Barlow Condensed, Racing Sans One and Yellowtail are embedded at the end of **index.html**.
