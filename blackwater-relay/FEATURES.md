# Feature log

## 2026-12-07 · Pass 2 revision · Sidearm and knife grips

Rebuilt both sets of gloves with continuous palms, tapered fingertips and separate poses for the two handles. The sidearm support hand follows the magazine during a reload. The knife’s free hand moves independently during the swing and recovery. The sleeves aim toward elbow positions on their respective sides of the screen.

Reviewed desktop Chrome captures of both idle poses, aiming, a reload and a knife swing. Also exercised firing, quick melee return and switching back to the carbine.

## 2026-12-07 · Pass 2 · Sidearm and field knife

- Added three equipment slots, a semi-automatic sidearm with a moving slide, and separate ammunition for each firearm. Each one-use supply cache replenishes both reserves.
- Added a field knife with a beveled blade, a dedicated grip, swing audio and a timed contact check. V makes a quick strike and returns to the equipped weapon. Both attacks can miss.
- Added a crouched silent takedown against an unaware contact. The HUD shows when it is available. Sight, footstep range and nearby gunfire now determine when a worker turns to pursue.
- Animated the support fingers during reloads and added a knife-specific right index pose. Looking down reveals the jacket, belt, pouches, trousers, articulated knees and boots.

### Verification

Desktop Chrome checks covered a held sidearm trigger, a knife miss, ordinary melee hits, silent takedowns, a quick strike returning to the carbine, ammunition collection, an interrupted reload, extraction and replay. The first stealth approach used movement input from insertion to the takedown prompt. Other checks positioned the player near selected landmarks to isolate interactions. Screenshots covered the sidearm, knife and look-down body. Hardware performance, headphone balance and ultrawide framing remain open for player review.

## 2026-12-06 · Pass 1 revision · Asset realism

- Replaced the reed widows with three infected survey workers. Added shaped facial anatomy, patchy decay, a radio, harness, field clothing and boots. Joints now drive the hit volumes. The feet follow the slope of the ground. A short attack windup gives the player time to retreat.
- Rebuilt both gloves with individually curved fingers. The cuffs follow the forearms. The support hand arcs past the receiver and follows magazine translation and rotation during the reload.
- Added branching leaf sprays, climbing vines, weathered bark, denser grass, mossy boulders and reflective wet ground. Camp lamps illuminate the trail. F toggles the player light.
- Added multisample antialiasing and raised the adaptive resolution floor to 90% of CSS pixel resolution.

### Verification and limits

Captured the insertion trail, close encounter, sight picture and reload in desktop Chrome. In an automated run, movement input took the player from insertion to the north mast via a supply cache. The run eliminated all three workers and completed. Pointer capture, pause, resume, replay and a separate lethal encounter followed by retry also passed.

Reflections use one stationary canopy capture. Finger poses are fixed within each glove and animate with the wrist. Enemy falls are authored motion. The earlier entry below describes the original build.

## 2026-12-01 · Pass 1 · Jungle patrol

| Area | Implemented in this pass |
| --- | --- |
| Story | Dead Channel briefing, finite sweep, north-mast extraction and closing transmission. |
| Environment | Seeded broadleaf trees, palms, bananas, ferns, litter, soft light shafts, grass, terrain, smoke, survey tower, generator and beacon mast. |
| Equipment | One carbine with a procedural glove and sleeve rig, aiming, recoil, reload and three one-use caches. |
| Hostiles | Three reed widows with layered facial fans, ribs, separate arm and leg pivots, positional calls, pursuit, damage and collapse. |
| Interface | Live track display, mission text, compass, health, ammunition, supply feedback, pause, loss and replay. |
| Runtime | Local assets, Three.js WebGL 2, HTML/CSS/JS and an offline browser bundle. |

### Asset lineage
The carbine, first-person rig, base terrain, station prop builders, effects and gun/footstep samples derive from this workspace's Outpost Siege. The foliage generators adapt Lagoon Island's procedural flora. The jungle ambience uses the CC0 recording “Ambient Bird Sounds” by isaiah658, distributed with Lagoon Island. [Recording source](https://opengameart.org/content/ambient-bird-sounds)

The reed widow design, mission layout, tracker, supply interactions and creature vocalization are specific to Blackwater Relay. Three.js is distributed under the bundled MIT license.

### Pending player review
Judge canopy density at eye level, visibility of the approaching creature and whether the beacon reads as a destination. The first-person body currently shows arms and hands. A second firearm, full-body animation, richer creature behavior and final visual, audio and hardware QA are scheduled in spec.md.

### Verification
Chrome desktop automation exercised movement and firing, collected ammunition, reloaded the carbine, paused and resumed, reached the mast before clearance, eliminated all three contacts through the firing path, extracted, replayed, took lethal damage and retried. The encounter checks repositioned the player between landmarks for repeatability. Opening and gameplay frames were visually inspected. Sustained frame rate across hardware, blind route-finding and subjective audio balance remain open review items.
