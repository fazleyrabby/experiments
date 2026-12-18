# Sundown

An original Three.js boating demo set in the fictional Palma Keys. Open the project over HTTP in a WebGL 2 browser. Everything needed to run it is included.

From this folder run `python3 -m http.server 8174 --bind 127.0.0.1` and open [Sundown](http://127.0.0.1:8174/).

## Controls

| Input | Action |
| --- | --- |
| W / S | Accelerate / brake and reverse |
| A / D | Steer |
| Shift with W | Boost |
| Space | Toggle cruise. W and S return to manual throttle |
| Mouse drag | Look around |
| Click the game, then move the mouse | Free look in browsers supporting pointer lock |
| Esc | Release mouse or close weather panel |
| Wheel | Zoom chase or wide view |
| C | Cycle chase, helm and wide views |
| T | Open time and weather settings |
| E | Cycle clear, cloudy, rain and storm conditions |
| M / F | Sound / fullscreen |
| H / P | Hide interface / show frame rate |
| R | Reset boat and camera |

On touchscreens hold the steering and throttle buttons and drag the view with another finger. Use the top-right weather and clock button to change conditions or start automatic time.

The channel between the two long islands runs north from spawn. Turn slightly left toward the gap before reaching the mangroves. The chart stays north-up. Try clear weather at noon and drag downward to see fish beside the boat. The dolphins surface periodically near the starting bay.

## Implementation

The map is a bounded coastal area approximately one kilometer across. The waterfront is a distant scenic backdrop. Water uses a shared wave spectrum, planar reflections, an underwater wildlife pass and a short history of prop wash. Boat motion approximates buoyancy using height samples. The hull, animals, vegetation, textures and sound are generated locally.

Three.js r180 and its RoundedBoxGeometry addon are included under the MIT license in vendor/LICENSE. DM Sans is bundled under the SIL Open Font License in vendor/DM-Sans-LICENSE.
