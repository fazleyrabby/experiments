# Passo Rosso

Open `index.html` in a WebGL 2 browser. The build is a self-contained HTML file. It runs offline and uses procedural geometry, textures, weather and Web Audio. Sound starts muted.

**Race** starts a rolling 4.8 km sprint with five rivals. **Explore** starts a continuous solo drive on the same mountain road. The route extends as you drive. Both modes start in auto drive. Any driving input takes manual control. Manual steering can cross the road, spin, or turn back along the route. The edges of the paved surface constrain the car.

For a clean chase-camera view, press **H**. The first forest bends lead past a waterfall about 270 metres into the race, then open onto a view of the snowy summit at the first bridge. Press **E** to see the wet-road reflections. The environment uses seeded geometry, generated leaf textures and shader materials throughout.

## Driving

The mid-engine Vento V12 has the strongest dry brakes and acceleration. The front-heavy Corsa GT has a wider steering angle and breaks rear traction more readily under power. The Neve RX splits drive between both axles and retains more grip in poor conditions.

Press **J** for solo practice. This leaves the current race and places the selected car on the paved area before the start. Hold **W + D + Space** for a clockwise donut, or use **A** for the other direction. For a controlled drift, accelerate first, tap the handbrake as you turn, then release it and steer into the slide. The slip meter reports distance in metres. Hold S through a stop to select reverse, then hold W to return to forward drive.

| Action | Key |
| --- | --- |
| Garage | G |
| Vento V12, Corsa GT, Neve RX | 1, 2, 3 |
| Accelerate, brake / reverse, steer | WASD or arrow keys |
| Handbrake | Space |
| Enter drift pad, recover on road | J, B |
| Toggle auto drive | X |
| Day or night | T |
| Clear, rain, snow | E |
| Chase, hood, tracking, high chase | C |
| Engine and environmental sound | M |
| Hide display, fullscreen | H, F |
| Pause, controls, restart | P, ?, R |

The garage pauses the simulation. Drag on the scene to orbit, select a model and paint, and press Drive to continue. Each car keeps its paint for the session. Selecting a car also changes its physics profile. Touch devices have steering, handbrake and pedal buttons.

## Development

Use `npm ci` and `npm test` to rebuild the single file and test all nine car and weather combinations, stopping distance, spins, reverse, cruise, exploration, road seams and bridge clearance. Use `npm run build` after editing the source.

- `src/car.js` builds each car. A future imported model can implement the same root, shell, wheels, paint, tail, reverse and hood interface. Forward is negative Z. Wheel radius is 0.354 m, and the road is at local Y = 0.
- `src/drive.js` models wheel slip, axle loads, yaw inertia, road grade, car contact and race state. Cruise adds steering and lateral stability assistance. This is an arcade model tuned for keyboard and touch. `src/math.js` defines the road.
- `src/land.js`, `src/road.js` and `src/sky.js` generate terrain, structures, asphalt, mountains and clouds. Road station and curvature drive the grip strips and kerbs. `src/forest.js` instances branching trees and draws the leaf textures. `src/cascade.js` generates the cliff, falling water, pool and spray.
- `src/motion.js` poses the chassis and wheels and follows the car in reverse. `src/tracks.js` records skid marks and tire smoke.
- `src/render.js` captures a rolling environment cubemap for paint, glass and metal. Wet-road reflections use a plane approximating the local grade. The post-processing pass combines HDR bloom, ambient occlusion, light shafts, depth-based camera motion blur and color grading. The HDR alpha channel masks vehicles during blur. Abrupt camera changes reset the shutter. `src/spray.js` adds wheel plumes and the finish gate.
- `src/sound.js` synthesizes engine harmonics, wind, road noise, rain, birds and nighttime calls.

## Race film

[Passo Rosso MP4](Passo-Rosso.mp4) is a 36-second chase view in 1080p at 60 fps. The sound is generated in stereo from the same fixed-step simulation, including the changing engine speeds of passing cars and the waterfall on the right.

To render another take, run `node clip.mjs` from this directory and open its printed one-use local URL in a WebGL 2 browser. Leave the page open until the render completes. Run `node mux.mjs .qa/<capture-id> another-take.mp4` using the capture directory printed by the receiver. The mux step requires FFmpeg and preserves the H.264 video stream when the browser supplies one. The receiver listens only on loopback and closes after receiving the audio. The weather and time cues are in `src/clip.js`.
