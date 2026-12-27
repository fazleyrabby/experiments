# Vertigo

Open `index.html` in a WebGL 2 browser. The file includes Three.js, the scene code and all shaders. The ride starts automatically with sound off. Click the speaker or press M for stereo sound. The route runs 30.6 seconds and cuts back to the start. All geometry, texture data and animation are generated locally.

Move the pointer or tap the canvas to reveal controls. Space pauses or resumes, R restarts and F toggles fullscreen on supported browsers. For a frozen view, append `?still&s=216` to the URL. The s parameter measures progress along the world Z axis from 0 to 320. Use `?stats` for the frame counter.

## Editing

Run `npm ci` and `npm run build` in this folder to regenerate the standalone HTML from `src/`. Reload the page after a build.

- `main.js` sets up lighting, playback, the chase camera and the controls.
- `core.js` generates seeded noise, the sky and distant terrain.
- `city.js` paints the façade atlas and joins the city blocks into arches.
- `trail.js` defines the route and ridge geometry. `materials.js` shades rock and foliage.
- `bikes.js` animates the rider, wheels, dust and first-person cockpit.
- `flock.js` places sheep along the ridge and animates circling birds.
- `lens.js` adds depth-based motion blur, contact shading and color grading before the cockpit pass.

## Sound

The stereo mix combines bicycle foley generated with Sound and synthesized wind, tire noise, freehub ticks and suspension knocks. The camera and audio share the speed and cornering calculations in `src/timing.js`. The offline HTML embeds `src/ride.mp3`.

Inspired by [Hope Mama’s downhill clip](https://x.com/HopeMamaqzc/status/2136054789070836129).
