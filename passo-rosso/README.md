# Passo Rosso

Open `index.html` in a WebGL 2 browser. The build is a self-contained HTML file. It runs offline and uses procedural geometry, textures, weather and Web Audio. Sound starts muted.

**Race** starts a rolling 4.8 km sprint with five rivals. **Explore** starts a continuous solo drive on the same mountain road. The route extends as you drive. The rolling sprint and Explore start in auto drive. A driving input takes manual control, fading out assistance over 1.35 seconds. Steering accelerates the handover and the handbrake cancels it. A red arrow shows the upcoming turn and recommended speed when braking is needed. Manual steering can cross the road, spin, or turn back along the route. The edges of the paved surface constrain the car.

For a clean chase-camera view, press **H**. The first forest bends lead past a waterfall about 270 metres into the race, then open onto a view of the snowy summit at the first bridge. Press **E** to see the wet-road reflections. The environment uses seeded geometry, generated leaf textures and shader materials throughout.

## World and graphics

Use **P → Graphics** to choose **Auto**, **Performance**, **Balanced** or **Ultra**. The browser remembers the preset when local storage is available. The menu shows the active level and the last sampled frame rate while driving. Auto targets 60 FPS, starts on Performance for small screens and touch devices, and scales back sooner than it scales up. Actual frame rates depend on the device and scene.

The presets adjust pixel density, visible road distance, rock detail, shadow maps, particles, reflection frequency and post-processing. Balanced and Ultra add screen-space reflections on wet roads. All levels keep the mirrored scene for objects outside the camera view. Garage and photo mode use the highest detail level. Recording locks the current resolution until the clip ends.

Try **N → Lago gravel** to drive past the moorings, clock tower and hillside villas. Ultra renders a separate reflection of the boats and shoreline on the lake. Try **N → Caffè Alpino** at night in the rain for the village lights. Cloud shadows, waterfall spray, puddle ripples and windshield droplets animate with the simulation.

## Racing and exploration

For a standing start, press **Z** or select **Grid start**. Hold the throttle through the three-second countdown. The timer starts at GO. **R** repeats your current start type. In the rolling sprint the starting speed adjusts to the weather. Rivals plan an outside entry and inside apex, look for a passing lane, and leave room alongside. Drivers with a large lead reduce their pace to keep the pack closer.

A manual sprint earns a personal best for the current car, weather and start type. For rolling starts, take control during the first three seconds. Changing model or weather mid-run, recovering the car, enabling auto drive or taking over ten minutes turns it into a practice run. Paint, camera and time of day are unrestricted. The fastest qualifying drive is saved locally in this browser. If storage is unavailable the record lasts for the session. On your next matching attempt a translucent blue ghost drives the saved line. Toggle it with **Y**.

In Explore, the first fork follows the bridge. Drive left for **Lago**, the lakeside road, or right for **Bosco**, a 23 m forest climb. On auto drive press **Q** or use the on-screen route buttons before the split. The two roads merge again, and the choice repeats farther along the pass.

Use **N** to open the map. Choose a marker or its matching button to leave the current event and start Explore at that stop. Arrows switch between sections of the repeating pass. Stop at the Belvedere overlook or the café and fuel station beyond the bridge. Both have extra pavement for parking. Traffic is off by default. Turn it on with **P → Traffic** during Explore to share the pass with five civilian cars travelling in both directions. Use **V** to watch a close pass in replay.

## Cockpit and car setup

Press **K** to enter or leave the cockpit. The digital display shows speed, gear, RPM and average tire temperature. The side mirrors use crops of the live rear camera. Wipers sweep in the rain. The gloved hands grip the rim, with the wrists bending as you turn. Use **P → Hands** to hide them.

In **P**, switch the gearbox to Manual, then take control of the car. Use comma and period to shift down and up. Hold **Shift** to disengage the clutch for a quicker shift, or let the automatic clutch do it. Touch controls show M− and M+ in manual mode. Downshifts that would over-rev the engine are blocked.

Toggle ABS, traction control and stability control separately. With ABS off, hard braking can lock the wheels. Turning traction control off allows more wheelspin. Each tire heats with work and slip and cools faster in rain or snow. Expect lower grip on Lago gravel and a slippery bridge deck in snow.

## Replay and capture

Press **V** to review recent driving. Scrub the timeline, change between director and chase cameras, or slow playback to half or quarter speed. The rolling buffer holds 930 snapshots and resets when a new drive starts. **I** freezes the current drive for a photo. Drag to orbit and adjust height, then tune focal length, exposure, focus and blur before saving a PNG. Press Escape to return to your drive.

**O** starts or stops recording in a drive or replay. The download includes the rendered scene and synthesized stereo sound even if local playback is muted. The browser chooses MP4 when supported, with WebM as a fallback. Recording requires canvas capture and MediaRecorder support.

## Bosco hill climb

Select **Climb** or press **U** for a solo standing start on the forest branch. The course runs 246 m from the hollow to the crest and gains 24 m of elevation. The halfway split shows your time or the difference from your personal best. Press **R** to retry. The same manual driving rules apply, with separate ghost records for each car and weather combination.

## Gamepad

Press a button on a connected standard-mapped gamepad to wake it in the browser. The left stick steers with a 13% dead zone and a progressive response. The right trigger controls throttle, and the left trigger brakes or selects reverse when held through a stop. Keyboard and touch steering ramp up gradually at speed and return to centre quickly. The game pauses if the active controller disconnects.

| Action | Standard gamepad (Xbox labels) |
| --- | --- |
| Handbrake / recover | A / B |
| Camera / auto drive | X / Y |
| Weather / lighting in automatic, downshift / upshift in manual | LB / RB |
| Hill climb / grid start | D-pad up / down |
| Lake / forest in Explore auto drive | D-pad left / right |
| Pause, resume, retry after finish | Menu |

## Driving

The mid-engine Vento V12 has the strongest dry brakes and acceleration. The front-heavy Corsa GT has a wider steering angle and breaks rear traction more readily under power. The Neve RX splits drive between both axles and retains more grip in poor conditions.

Suspension responds separately at all four wheels. The Vento rides on short, stiff springs, the Corsa leans more in turns and the Neve has the longest travel. Kerbs, joints, acceleration and braking change the load at each tire. The waterfall wets the adjacent lane, shaded bends dry slowly, and packed tracks offer more traction than fresh snow.

Press **J** for solo practice. This leaves the current race and places the selected car on the paved area before the start. Hold **W + D + Space** for a clockwise donut, or use **A** for the other direction. For a controlled drift, accelerate first, tap the handbrake as you turn, then release it and steer into the slide. The slip meter reports distance in metres. Hold S through a stop to select reverse, then hold W to return to forward drive.

| Action | Key |
| --- | --- |
| Standing sprint / toggle personal best ghost | Z / Y |
| Bosco hill climb | U |
| Choose Explore route on auto drive | Q |
| Garage | G |
| Vento V12, Corsa GT, Neve RX | 1, 2, 3 |
| Accelerate, brake / reverse, steer | WASD or arrow keys |
| Handbrake | Space |
| Enter drift pad, recover on road | J, B |
| Toggle auto drive | X |
| Day, golden hour, night | T |
| Clear, rain, snow | E |
| Chase, hood, tracking, high chase, cockpit | C |
| Toggle cockpit / map | K / N |
| Replay / photo / record | V / I / O |
| Manual downshift / upshift / clutch | Comma / period / Shift |
| Engine and environmental sound | M |
| Hide display, fullscreen | H, F |
| Drive menu and pause, controls, restart | P, ?, R |

The garage pauses the simulation. The garage and photo mode use a higher rendering resolution when the race has scaled down for performance. Drag on the scene to orbit, select a model and paint, and press Drive to continue. Each car keeps its paint for the session. Selecting a car also changes its physics profile. Touch devices have steering, handbrake and pedal buttons.

## Development

Use `npm ci` and `npm test` to rebuild the single file and test all nine car and weather combinations, stopping distance, spins, reverse, cruise, driver handover, race starts, suspension, weather, route transitions in both directions, ghost recording, road seams, bridge clearance, analog input, timed climbs, clutch, brake lock, gravel, ice, traffic, fast travel and replay interpolation. Use `npm run build` after editing the source.

- `src/car.js` builds each car. `src/coachwork.js` creates the curved bumpers, door panels, cabins and exhausts. `src/finish.js` shades the paint, glazing, carbon weave and honeycomb grille, including local road spray and snow buildup. A future imported model can implement the same root, shell, wheels, paint, tail, reverse and hood interface. Forward is negative Z. The player wheel radius is 0.354 m, and the road is at local Y = 0.
- `src/traffic.js` builds the civilian wheels with a 0.337 m tire radius. The upright steers and carries the caliper. The tire, rim and brake disc roll around local X. Distance and accumulated heading change give the inside and outside wheels different travel through turns.
- `src/paving.js` generates a tile of aggregate slopes, color and roughness. `src/skylight.js` estimates ground shade from nearby instances when each road section loads. `src/riva.js` builds the harbor and village beside the Lago branch.
- `src/drive.js` models wheel slip, axle loads, yaw inertia, road grade, car contact and race state. Cruise adds steering and lateral stability assistance. This is an arcade model tuned for keyboard and touch. `src/contact.js` evaluates surface conditions and spring loads. `src/records.js` samples the player at 10 Hz and `src/ghost.js` renders the replay without collisions. `src/math.js` defines the road.
- `src/land.js`, `src/road.js` and `src/sky.js` generate terrain, structures, asphalt, mountains and clouds. Road station and curvature drive the grip strips and kerbs. `src/fork.js` builds the two Explore branches. `src/forest.js` instances branching trees and draws the leaf textures. `src/cascade.js` generates the cliff, falling water, pool and spray.
- `src/motion.js` poses the chassis and wheels and follows the car in reverse. `src/tracks.js` records skid marks and tire smoke.
- `src/render.js` captures a rolling environment cubemap for paint, glass and metal. Wet-road reflections use a plane approximating the local grade. The post-processing pass combines HDR bloom, ambient occlusion, light shafts, depth-based camera motion blur and color grading. The HDR alpha channel masks vehicles during blur. Abrupt camera changes reset the shutter. `src/spray.js` adds wheel plumes and the finish gate.
- `src/cabin.js` and `src/gloves.js` render the driver view. `src/alpine.js` creates buildings, river and tunnel. `src/systems.js` handles shifting, heat and traffic. `src/atlas.js` provides the map and `src/director.js` manages replay snapshots, cameras and capture.
- `src/sound.js` synthesizes engine harmonics, wind, road noise, rain, birds and nighttime calls.

## Race film

[Passo Rosso MP4](Passo-Rosso.mp4) is a 36-second chase view in 1080p at 60 fps. The sound is generated in stereo from the same fixed-step simulation, including the changing engine speeds of passing cars and the waterfall on the right.

To render another take, run `node clip.mjs` from this directory and open its printed one-use local URL in a WebGL 2 browser. Leave the page open until the render completes. Run `node mux.mjs .qa/<capture-id> another-take.mp4` using the capture directory printed by the receiver. The mux step requires FFmpeg and preserves the H.264 video stream when the browser supplies one. The receiver listens only on loopback and closes after receiving the audio. The weather and time cues are in `src/clip.js`.
