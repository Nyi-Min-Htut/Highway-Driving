# Bayline

An original single-player 3D driving game set in Caldera City. Start on Ocean Drive, take contracts, and explore six districts on foot or by car.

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

## Car collection

Stop in your own car and press **L** or tap **Cars**. Use **← / →**, **A / D** or the onscreen arrows to switch models. Drag to look around the car, scroll to zoom and select a paint swatch. Press **Enter** or tap **Drive** to keep your choice. **Esc** cancels. The collection is free and available outside timed races and pursuits. Switching models keeps your existing damage and upgrades.

| Drive | Models |
| --- | --- |
| Rear-wheel | Veloce GT, BMW M3 E46, BMW M4 G82, Rolls-Royce Phantom VIII, Toyota Century G50 |
| All-wheel | BMW M5 F90, Nissan Skyline GT-R R34, Nissan GT-R R35 |
| Front-wheel | Honda Fit RS, Toyota Wish Z20 |

The nine real-world models are stylized interpretations built from shared vehicle meshes with custom bodywork, wheels, lights and trim. The handling and engine sounds are tuned for the game. Try the same corner in the Fit and the M4 to feel how the front and rear tires react under power.

From the starting camera, tap **C** three times to see the road from the driver's seat. The instrument panel shows speed, engine speed, gear and vehicle condition. Check the rear-view mirror and toggle rain with **N** to see the wipers and tire spray. Leave extra braking room on wet roads.

## Taking a car

Try the yellow taxi waiting about 15 metres ahead on the right when you first arrive on Ocean Drive. Press **F** to exit, walk close to the taxi and press **F** again. The character walks to the handle and swings the door open. If the driver resists, press **F** during **Block shove** or tap **Block** to avoid losing four health points. The rest of the fight and entry play automatically. Driving resumes once the door shuts.

The driver flees on foot. Nearby witnesses may stop, run or call the patrol, and stealing a car starts a pursuit. Empty cars skip the struggle. Look for a clear door if parked too close to a wall. To return to your personal car, get out and press **R** on foot.

## Crash damage

Impacts dent the front, rear or sides based on the angle and closing speed. A hit can scrape paint, knock out lights and push the other car off course. Hard braking leaves tire marks. The percentage by the speedometer shows the condition of a damaged car. Below 55%, acceleration and top speed drop. A damaged engine can start smoking.

Dents stay with each vehicle during the session. **R** returns a car to the road with at least 50% condition and leaves the body damage in place. Select **Find nearest garage** on the map, drive there and press **G**. **Repair & recover** costs $200 and restores the car and driver. Armor reduces the severity of later impacts. Wreck recovery or reloading starts you back in the repaired personal car.

## Things to try

- Complete the six contracts in order, including two checkpoint races. After the last one, press **J** to start a new run.
- Look for green dollar signs. Each of the 12 stashes pays $250. Approach on foot if you cannot reach one by car.
- Head for an orange triangle. Follow the arrows up the ramp at speed and clear at least 12 metres. The first successful landing per ramp earns $350.
- Take another car or cause a major traffic collision to start a chase. Keep moving until the pursuit ends. Arrest or a wreck costs up to $150 and returns you to Ocean Drive.
- Use a turquoise **G** garage to repair damage, change paint, or upgrade engine performance and armor.

Progress saves to browser storage when you confirm a car choice, earn a payout or make a purchase. Your selected model and paint, cash, completed contract count, upgrades, collected stashes and records persist. A reload starts you on Ocean Drive at the beginning of the current contract. Use the same browser profile and file location. Private browsing and local file storage restrictions can prevent saves.

## Development

Use Node.js 20 or newer. Run `npm run dev` to build, serve the game and automatically rebuild after edits to **src/**, **assets/** or **build.mjs**. Reload the page after a rebuild. Use `PORT=8081 npm run dev` on macOS or Linux to choose another local port.

- `npm run build` regenerates **index.html** with the assets and decoders embedded.
- `npm run preview` serves the last build.
- `npm test` runs the simulation and deformation tests.

The renderer uses WebGL 2. Distant vehicles use simplified meshes. If the frame rate stays low, the game reduces rendering resolution and then turns off planar road reflections.

`npm run test:browser` builds the game and a separate test version, then runs Playwright against a local Chrome installation. You can set `CHROME_PATH` to select the executable. Screenshots go in **test-results/**. The separate test version exposes simulation controls used for repeatable checks. The player build omits these controls.

## Credits

Characters, vehicles, road materials and skies come from [tevy](https://tevy.dev/) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). See [asset credits](assets/CREDITS.txt) for the individual sources and versions. Bayline adds original clothing details, animation layers, vehicle materials, damage and city scenery. The credits and licenses for Three.js, meshoptimizer, Basis Universal, Barlow, Barlow Condensed, Racing Sans One and Yellowtail are embedded at the end of **index.html**.
