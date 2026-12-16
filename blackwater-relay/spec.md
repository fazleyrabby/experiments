# Blackwater Relay
## Mission 01 · Dead Channel

**Design target.** A short, replayable, first-person survival-horror expedition at a jungle survey station. A player should hear a member of the missing crew through the vegetation, catch its silhouette between trunks, decide whether to stop for supplies, and recognize the extraction mast on foot. The opening should give the player time to listen before the first encounter.

**Reference.** GSC Game World's published imagery and description of S.T.A.L.K.E.R. 2 inform the use of weathered infrastructure, an exposed first-person viewpoint and exploration under threat. The art direction here takes those interests to a humid tropical field station. The setting, story, enemy designs and calls are original. [Developer's reference gallery](https://store.steampowered.com/app/1643320/)

### Mission and story

A bioacoustics station went silent overnight. At dawn its dead channel broadcast three heartbeats. The player enters from the southern survey trail. The camp's wreck is still burning, the watch platform is empty, and three infected surveyors occupy the route. The northern mast is the rendezvous. Clearing the last creature unlocks extraction. At the mast, a fourth pulse arrives from the far bank. Cut there.

| Beat | Place | What the player learns or does |
| --- | --- | --- |
| Insertion | Southern trail | Read the brief, hear the canopy, learn the compass and tracker. |
| Contact | First supply crate and survey camp | Locate the first infected worker, hear its warning, find ammunition. |
| Sweep | Generator, wreck, northern approach | Use open sightlines or take a longer route through understory. Find the remaining crew members. |
| Extraction | North mast | Follow the newly enabled marker. Enter its short radius on foot to complete the mission. |
| Debrief | Radio contact | Read the closing transmission and choose whether to replay. |

### World and lighting

Use a deterministic, roughly 97 m wide walkable area with a taller forest belt beyond it. The spine of the route runs south to north with room to circle landmarks. Trunks and station equipment obstruct travel. The first route should fit within five minutes on a familiar run. Final pacing target for a new player is five to eight minutes, subject to playtesting.

Build broadleaf crowns from branching structures, palms from paired leaflets, bananas from folded blades, and ferns from tapered pinnae. Vary canopy height, species mix, age, shadow density and scale. Preserve the mast silhouette against the pale sky. Use cool green atmospheric depth, warm wreck light, damp leaf highlights, debris and soft shafts. The route has buttress roots, climbing vines, mossy rock clusters, puddles, sagging supply lines and caged work lamps. The puddles sample a static canopy reflection captured at the trail. A field lamp reveals nearby surfaces in deep shade.

### Creatures and sound

The signal comes from the missing survey crew. Each worker wears a weathered field shirt, a radio and belt pouches. Their clouded eyes, asymmetrical facial decay and hunched posture should be recognizable at close range. Three individuals share a procedural human rig with variations in height, clothing and condition. Unaware workers use a forward sight cone. The first worker faces into camp, giving the player a chance to try stealth from the trail. Walking and sprinting create different detection radii. Cover blocks a sight check. Nearby gunfire alerts workers in every direction. Alert workers pursue, signal before a lunging attack, react to hits and collapse on defeat. Leg motion follows distance traveled and samples the ground under each ankle. Future behavior adds investigations of unsighted sounds and persistent separation around obstacles.

Each worker’s call uses air noise, descending percussive throat pulses and a low voiced tail. Position calls at the actual creature. Use spatial sound to communicate direction, proximity and attack timing. Mix footsteps, weapon handling and gunfire against a continuous canopy bed. Subsequent audio review covers stereo localization, overlapping calls, loudness on headphones, mute and independent effects and ambience volume.

### Equipment, supplies and anatomy

Pass 1 uses the existing Outpost Siege procedural carbine, shaped receiver, optic, weathered materials, magazine and recoil. New procedural gloves fit the two contact poses. The support wrist moves clear of the receiver and follows the magazine during a reload. Begin with 18 loaded rounds. Each of three supply containers grants 18 reserve rounds once per run. E takes ammunition within 2.5 m. R moves available reserve into a 30-round magazine. The player can retreat and search if ammunition runs low.

Pass 2 adds a visually distinct compact sidearm, independent capacity and reserves, weapon-specific grip and reload timing, and 1/2 switching. On a swap, the game cancels an uncommitted reload, preserves ammunition already transferred, clears firing input and completes the draw before the next shot. Restart restores both inventories. The carbine starts with 18 rounds and the semi-automatic sidearm starts with eight. Each cache grants 18 carbine rounds and six sidearm rounds. The HUD shows the current firearm’s ammunition or the knife action.

**Melee and stealth.** Slot 3 equips a field knife. A click starts one swing with a windup, a single contact check and a recovery. V performs the same attack from any slot and restores the equipped weapon. A normal strike deals 48 game damage. Crouching near the back of an unaware worker presents a silent takedown prompt. A successful takedown clears one contact and leaves the others’ alert states alone. Check distance, aim, visibility and awareness again at contact. Moving out of reach can cause a miss. All three contacts count toward extraction regardless of how they are cleared.

Full MVP anatomy requires rest, aim, crouch, walk, sprint, jump, landing, reload and switch poses. Thumb opposition, plausible wrist angles and grip contact take priority in close view. Add a look-down torso, belt, thighs and boots with pelvis-led locomotion. Blend body yaw in turns. Check crouched clearance and the neck seam at extreme pitch. Test every transition with both weapons at narrow, standard and ultrawide aspect ratios.

### HUD and controls

North-up proximity map shows the player's facing, contacts within roughly 31 m, available nearby caches and the extraction direction once unlocked. First-pass symbols are orange contacts, ochre supplies and a mint extraction marker. Compass, objective, health, ammunition, aim, damage feedback and reload prompt support play. Final review adds distinct silhouettes for color accessibility and an optional minimal HUD.

Desktop mouse and keyboard are the first target. WASD moves, mouse looks, 1/2/3 selects carbine, sidearm or knife, V performs a quick melee attack, left button fires or slashes, right button aims a firearm, Shift sprints, C crouches, Space jumps, R reloads, E searches, F toggles the field lamp and Escape pauses. A pointer-capture fallback supports environments where capture is unavailable. No mission progress save is needed for this single encounter.

### Technical approach

Use HTML, CSS and JavaScript with Three.js r170 and WebGL 2. This choice lets the existing GLSL material shaders, separate first-person render scene, shadow and post-processing pipeline run together. A checked-in classic-script bundle enables local opening without a dev server. Meshes, material maps and animation poses are synthesized locally. The audio uses original synthesis and local recorded samples. The renderer budgets geometry with vegetation instancing and adapts pixel resolution under sustained load.

Source entry is src/game.js. src/jungle.js owns foliage. src/encounter.js owns the finite mission state, tracker and supply interactions. src/surveyor.js builds and animates the infected crew and locates the hit volumes on the moving joints. To rebuild after source changes use esbuild with three@0.170.0 available to module resolution and run `esbuild src/game.js --bundle --format=iife --minify --outfile=game.bundle.js`. There is no runtime framework or CDN dependency.

### Review gates

| Pass | Scope | Acceptance |
| --- | --- | --- |
| 1 · Jungle patrol | First playable route, one firearm, one infected enemy type, three finite contacts, supplies, tracker, mast extraction | Walk from insertion, take ammunition, engage a contact, confirm the mast is locked until the sweep ends, extract and replay. Review atmosphere, scale and readability. |
| 2 · Hands and kit | Sidearm, field knife, quick melee, contextual sneak attack, separate ammunition, first-person body and animated grips | Fire, swap and reload from every movement state. Verify ammo conservation, grip contact, stable elbows and unclipped knees or wrists. |
| 3 · Predator and field station | Hunting and investigation states, better pathfinding, articulated attacks and deaths, directional audio pass, story dressing | Navigate both routes. Distinguish warning, pursuit and attack by sight and sound. Inspect a creature and environment at close range. |
| 4 · Release candidate | Balance, quality settings, audio controls, accessibility and performance | Complete blind playthroughs on target hardware. Check restarts, background/resume, browser capture failure and repeated mission completion. |

**Performance targets for release.** Aim for 60 fps at 1080p on a midrange discrete GPU and a usable 30 fps minimum on an integrated GPU with reduced render scale. Measure frame-time percentiles, shader warm-up, draw calls and memory on representative hardware before promising either tier. Include Chrome, Firefox and Safari in compatibility testing. Manual acceptance includes listening on headphones and inspecting wrists, feet, sight alignment and body shadows while moving.

Pass 2 is the current review build. Review grip alignment, knife reach, the first stealth approach and how clearly the HUD communicates a takedown before starting Pass 3.
