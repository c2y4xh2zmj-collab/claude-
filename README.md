# Glimmer Isle 🏝️

A small, playable browser-based **3D collectathon platformer prototype** in the
spirit of classic PS2-era mascot platformers — colorful exploration, jumping
challenges, shiny collectibles, and light combat. Built with **JavaScript +
Three.js**, using only simple procedural geometry (no external assets).

All characters, names, and level designs are original placeholders.

## How to run

### 1. Install Node.js (if you don't have it)

You need **Node.js 18 or newer**. Check with:

```bash
node --version
```

If that fails or shows an old version, download the LTS installer from
[nodejs.org](https://nodejs.org/) and run it (it includes `npm`).

### 2. Install dependencies

From this project folder, run:

```bash
npm install
```

### 3. Start the dev server

```bash
npm run dev
```

### 4. Open the game

Open the link Vite prints in your terminal — usually:

**http://localhost:5173**

Click anywhere in the window to capture the mouse and start playing.

## Controls

| Input | Action |
| --- | --- |
| **WASD** | Move (relative to the camera) |
| **Mouse** | Orbit the camera |
| **Space** | Jump — press again in mid-air to **double jump** |
| **Shift** | Dash |
| **E** or **Left click** | Spin attack |
| **R** | Respawn (or restart after winning) |
| **Esc** | Release the mouse |

## How to win

Collect all **3 Sun Shards** 💎:

1. **Sky Shard** — climb the spiral of floating platforms to the top of the
   rock spire (platforming challenge).
2. **Hidden Shard** — somewhere on the island there's a ledge you can't see
   from the spawn point... explore the edges. (The glimmer orbs leave hints.)
3. **Guarded Shard** — sits on a pedestal inside the standing-stone arena,
   protected by gloops. Bop them with your spin attack first.

Along the way, grab the small cyan **glimmer orbs** (the counter tracks how
many you've found).

## What is implemented

- Third-person character controller with acceleration, gravity, **coyote
  time**, **jump buffering**, double jump, dash, and a spin melee attack
- Mouse-orbit follow camera (pointer lock) with smooth following
- One island level: meadow, stepped ramp, cliff plateau, wooden bridge,
  floating isle, climbable rock spire, hidden ledge, and a combat arena —
  all built from bright, stylized primitives
- 30+ small orbs and 3 major gated collectibles with spin/bob animations and
  pickup effects
- 5 blob enemies that patrol, aggro when you approach, chase, and leash back
  home; contact damage with knockback and i-frames; defeated with one spin
- Hearts/health UI, collectible counters, message banners, win screen
- Respawn on falling off the island, on death, or with **R**; win condition
  on collecting all 3 shards

## Known limitations

- Collision is axis-aligned boxes only (no slopes — ramps are shallow steps
  climbed by a step-up assist), and the camera does not avoid clipping
  through walls
- Enemies move on flat ground only and don't avoid ledges or obstacles
- No audio, no save system, no gamepad support
- Placeholder primitive art; no character animation beyond squash/stretch

## Suggested next steps

- Add sound effects and ambient music (e.g. with the Web Audio API)
- Camera collision (raycast and pull the camera in when blocked)
- Slope/heightfield terrain collision for more organic ground
- More enemy types (ranged, jumping) and simple enemy knock-back on hit
- A second island connected by a longer bridge, with a shard-count gate
- Moving platforms, bounce pads, and timed-challenge orb rings
- Gamepad support and a pause menu

## Project structure

```
index.html          page shell + HUD styles
src/main.js         entry point: renderer, scene, lights, frame loop
src/input.js        keyboard/mouse state tracker
src/camera.js       third-person orbit/follow camera (pointer lock)
src/player.js       character controller, physics, collision, attacks
src/level.js        island geometry, colliders, and placement data
src/enemy.js        patrol/chase blob enemies
src/collectible.js  orbs and Sun Shards
src/ui.js           HTML HUD (hearts, counters, messages, win screen)
src/gameManager.js  health, scoring, respawn, win condition
```
