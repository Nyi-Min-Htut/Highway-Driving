<div align="center">

<img src="bayline-192.png" width="88" alt="Bayline game icon">

# BAYLINE

**An open-world driving game set in Caldera City**

6 city districts · 15 collection cars · 11.6 km of highway · Up to 8 drivers

[First drive](#first-drive) · [Explore](#explore-caldera-city) · [Garage](#inside-the-garage) · [Driving physics](#behind-the-wheel) · [Devices](#choose-your-device)

</div>

![Marina Run begins on Ocean Drive beside the palm-lined waterfront](screenshots/city.jpg)

## First drive

Start on Ocean Drive with a case to deliver. Follow the yellow marker to the pickup, then turn toward the marina. Once the job pays out, you can chase a checkpoint time, walk down to the promenade or take the highway into the Shan Highlands.

**The idea behind Bayline** is that a familiar road should feel different every time you come back. Learn a bend in a small front-wheel-drive hatchback. Take it again in a rear-wheel-drive coupe. Then switch on the rain, move into the driver's seat and see where you start braking.

**Play now** · Open [index.html](index.html) from a downloaded copy in a WebGL 2 browser. Solo play works offline. Press **Y** or tap **Free Drive** to plan a trip.

| For a first taste | Try this |
| --- | --- |
| A city job | Finish **Marina Run** for $650. Press **J** to leave a contract and roam. |
| A mountain drive | Choose **Tea valley → Ridge tunnel**, clear skies and an empty highway. Compare the R34 and Century G60 over the rough stretch near 1.75 km. |
| A rainy night | Choose **Rain drive**, set the time to **22:00** and watch the wipers from the cockpit. Press **U** to hide the interface and route markers. |
| A gravel run | Choose **Off-road adventure** and take the Canyon Trail fork. Switch to an exterior view to watch the suspension work. |

## Explore Caldera City

The city stretches from Northcrest through Midtown and The Foundry to South Quay, Coral Beach and Marina Heights. Both northern exits connect to the same highway. Pass tea fields, a mountain village, two tunnels, alpine snowfields, canyon roads, a beach and a port before looping back into town.

### Six contracts

| Job | Objective | Payout |
| --- | --- | ---: |
| Marina Run | Pick up a case and deliver it to the marina. | $650 |
| City Sprint | Clear the city checkpoints in 74 seconds. | $1,300 |
| Hot Property | Meet the crew, switch to the getaway car and reach the coast. | $1,950 |
| Beachcomber | Collect an envelope on foot and drive to the handoff. | $1,100 |
| Night Shift | Start at the freight terminal and beat the 86-second clock. | $2,350 |
| The Long Way Home | Take the silver coupe, collect a second case and escape to Marina Heights. | $3,500 |

After the finale, press **J** to start another run. Leaving a contract resets that job.

### Beyond the route

- **Find your own way.** Set a purple waypoint on the map. Reach it or clear it to restore the contract route. Use the radar to spot nearby activities or route directly to the nearest garage.
- **Hunt for cash.** Find 12 hidden stashes worth $250 each. Follow orange ramp markers and land a jump of at least 12 metres for a $350 first-clear reward per ramp.
- **Step out.** Walk, sprint, jump, wave to pedestrians or call your personal car. Approach a parked or occupied vehicle and watch the character reach for the door. A resisting driver can shove you. Time a block and watch how witnesses react.
- **Take on Black Ledger.** Face the Moretti crew at the promenade, recover the ledger on foot and drive it to the Palm Club for $1,850. On foot you can draw, aim, fire and reload, or holster the pistol to punch, kick, block and dodge while managing stamina. There is no police pursuit or wanted level.

## Free Drive

| Tea valley → Ridge tunnel | Cloud Pass → Snowfields |
| :---: | :---: |
| ![Blue R34 on the tree-lined valley highway](screenshots/valley.jpg) | ![Blue R34 climbing through snow-covered hills](screenshots/ridge.jpg) |

Pick one of eight departures and a preset, then adjust the details. Apply settings to resume where you are, or start a new departure to reset the trip.

| Choice | Available settings |
| --- | --- |
| Mood | Relaxing drive, Cinematic drive, Sport drive, Night drive, Rain drive, Off-road adventure, Simulation, Free exploration |
| Light | Sunrise through night, with a full day passing in 30 minutes |
| Weather | Dynamic, clear, overcast, drizzle, downpour, thunderstorm, fog or snow at alpine elevations |
| Traffic | Empty highway, quiet, normal or busy |
| Visibility | Automatic, off, intermittent, low or high wipers |

Stop past the white line under a fuel or garage canopy to refuel or charge. Discoveries earn **$75** each and every kilometre pays **$125**. Drive **3 km** to unlock Summit Touring. Opt into the clean drive challenge for **$400** after 2 km without damage.

### Bring a convoy

On a live multiplayer server, open **Free Drive**, enter a room code and start a route. Share the full address with friends so they can join with the same starting settings. Each driver picks a car. Look for mint numbers on the radar and the online count above the road.

Rooms hold **eight drivers**. Anyone with the code can join. You see each other's cars, paint, steering and brake lights. Cars pass through one another, and stepping out temporarily takes you out of the convoy. Traffic, pedestrians, weather, jobs and saves stay local to each player.

<details>
<summary>Host a drive on the same Wi-Fi</summary>

With Node.js 20 or newer, run `npm run multiplayer` in the project folder or double-click **Start Multiplayer.command** on Mac. Keep the terminal open. Everyone opens the printed Wi-Fi address. Choose a code of 3–16 letters, digits or hyphens. Clear it and apply settings to return to solo play. For separate networks, use a publicly reachable Bayline multiplayer server over HTTPS.

</details>

## Inside the garage

![Red Veloce GT with paint choices and vehicle specifications in the collection](screenshots/cars.jpg)

Stop in your personal car outside a timed race and press **L**. Rotate the model, zoom in, compare dimensions and wheelbase, try a paint swatch and choose **Drive**. Switching cars preserves upgrades and damage.

| Drive | Models |
| --- | --- |
| Rear-wheel | Veloce GT, BMW M3 E46, BMW M4 G82, Rolls-Royce Phantom VIII, Toyota Century G50 and G60 |
| All-wheel | BMW M5 F90, Nissan Skyline GT-R R34, Nissan GT-R R35, Huracán EVO, Xiaomi YU7 Max, Summit Touring |
| Front-wheel | Honda Fit RS and GE6, Toyota Wish Z20 |

**Damage changes the drive.** Impact angle and closing speed determine where panels dent. Paint can scrape, lights can break and a damaged engine can smoke. Below 55% condition, acceleration and top speed fall. Roadside assist gets you moving with at least 50% condition while dents remain. A $200 garage repair restores the car and driver. Garages also offer paint, engine upgrades and armor. A wreck costs up to $150 and returns you to Ocean Drive.

**Your progress stays in the browser.** The game remembers your car, paint, cash, upgrades, completed contracts, stashes and records. Reloading starts the current job from Ocean Drive. Keep the same browser profile and location. Local files and hosted games have separate saves, and clearing site data can erase progress.

## Behind the wheel

### How Bayline calculates speed

The game tracks forward and reverse motion in metres per second. Each simulation step adds acceleration multiplied by elapsed time or subtracts the effect of braking and coasting. Grip limits how much force reaches the road. Hills change acceleration, and gearing and power per tonne limit top speed.

**Dashboard speed = round(absolute velocity × 3.6)**

At 25 metres per second the display reads **90 km/h**. Reversing at 5 metres per second shows **18 km/h**. The gear indicator tells you the direction.

Free Drive calculates suspension movement, tire load, braking and traction at each wheel. City driving adds braking assistance. **Simulation** switches off boost and gives the R34 six manual gears with an automatic clutch. Simulation fuel use and EV charge draw account for wheel work and drivetrain losses. Other combustion modes use accelerated distance-based fuel consumption.

> **Try a drift.** Enter an open bend at 55–70 km/h. Steer, hold the handbrake for about 0.4 seconds, then return to the throttle. Briefly countersteer to straighten the car. On touch, slide from ▲ to **DRIFT** and back.

### How the cockpit fits the car

![Right-hand-drive R34 cockpit with the wipers sweeping across a rain-covered windshield](screenshots/rain.jpg)

The dashboard and camera share a reference point inside each car. Bayline places the driver's eyes using seat position, eye height and the model's width, height and length scales. The R34 has a dedicated right-hand-drive cabin. Other models use adapted interiors with approximate trim and instrument layouts.

As the car moves, the camera follows **65% of the suspension's vertical travel** and **42% of body roll**. The view pitches with the road and widens slightly with speed. At 90 km/h, the R34's field of view grows from 65° to about 66.6°. Watch the gauges, rear-view mirror and moving wipers as the road changes.

### Sight and sound

Cycle through four driving views and three walking views. Drag to look around, hold **B** to look back or press **I** to freeze the scene and inspect the car. Rain brings tire spray, hard braking leaves marks and the horn asks traffic to move aside. Engine sound follows RPM and cylinder count, with turbo release under changing throttle and electric drive audio for the YU7 and the Century G60 when its engine shuts off. Sound begins after the first input. Choose a radio station to start music.

## Choose your device

| Device | Recommended setup |
| --- | --- |
| Desktop or laptop | Use a WebGL 2 browser, keyboard and mouse for manual shifting, camera control and car inspection. Start at Medium and try High if the drive stays smooth. |
| Tablet | Play in landscape. Start at Medium, drag to look around and tap the radar for the full map. |
| Phone | Use landscape, Low quality, clear weather, an empty highway and an exterior camera for smoother driving. Use the onscreen steering, pedals and action buttons. |

These are starting settings. Performance varies by device. Bayline simplifies distant vehicles and can lower rendering resolution and disable road reflections when frame rates drop.

**Offline on mobile** · Open the hosted HTTPS game in Chrome and wait for **Ready offline** in the pause menu. Bookmark that address or add a home-screen shortcut on supported Android devices. Reopen it in the same profile. Multiplayer always needs a live server.

<details>
<summary>Keyboard and mouse controls</summary>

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
| E / right click / Z / X | Draw or holster / aim / fire / reload |

</details>

## Built for the browser

| Layer | Technology |
| --- | --- |
| Game and interface | JavaScript modules, HTML, CSS and Canvas |
| 3D world | Three.js and WebGL 2, with GLB models, Meshopt compression and KTX2 textures |
| Driving and sound | Custom JavaScript vehicle simulation and Web Audio |
| Offline play | Self-contained HTML build, web app manifest, service worker and browser storage |
| Multiplayer | Node.js room server with HTTP updates |
| Build and testing | esbuild, Node.js tests and Playwright with Chrome |

Vehicle dimensions, performance and handling are game approximations. Some models share body meshes or use adapted platforms. The R34, M3 E46, R35, Phantom and Fit use dedicated imported body assets.

<details>
<summary>Asset credits and licenses</summary>

The combustion mix layers synthesized sounds with [Engine.wav by CogFireStudios](https://freesound.org/people/CogFireStudios/sounds/421001/) (CC0). The turbo release follows pressure and throttle changes. The recording adds texture to per-model exhaust pulses driven by cylinder count and RPM. Electric drive sound is reserved for the YU7 and the Century G60 when the gas engine is off. Music stays off until you choose a radio station. Run `node tests/audio.mjs` to check the mix in Chrome.

The R34 by [ARjun.JS](https://sketchfab.com/3d-models/gtr-r34-f040d64eefbb41fc9766aef2fd1f0f0a) and mountain trees by evolveduk are adapted under CC BY 4.0. The highway uses [Poly Haven asphalt](https://polyhaven.com/a/asphalt_02), [mossy rock](https://polyhaven.com/a/mossy_rock) and adapted elevation data from the Kalaw area.

The M3, Phantom, Fit and R35 are also CC BY 4.0 adaptations. Source links, authors and changes are in [asset credits](assets/CREDITS.txt). Other vehicles, characters, city pavement and skies come from [tevy](https://tevy.dev/) under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). See [asset credits](assets/CREDITS.txt) for the individual sources and versions. Bayline adds original clothing details, animation layers, vehicle materials, damage and city scenery. The credits and licenses for Three.js, meshoptimizer, Basis Universal, Barlow, Barlow Condensed, Racing Sans One and Yellowtail are embedded at the end of **index.html**.

</details>
