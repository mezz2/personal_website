# The arena

A 3D arena served at `/hoops-lab/play`. It is plain ES modules in `public/arena/`, with no build step. `next.config.ts` maps the address to `public/arena/index.html`.

The rest of the site never loads it. Visitors only download it when they open it: about 5 MB for the court, then about 7 MB in the background for the hallway and rooms.

## Swap in the trained model

`public/arena/model.js` is the only file to replace. The arena and the article both read it.

Keep these exports:

| Export | What it is |
|---|---|
| `predict(shot)` | `{ p, parts }`: the chance, and each input's push in log-odds |
| `SHOTS` | Shots to guess, each with an `id` and `made` (0 or 1) |
| `TYPES` | The shot types `predict` accepts |
| `round`, `byId`, `zone`, `loss`, `mean`, `bins` | Helpers, no change needed |

A shot is `{ dist, angle, def, type, clock }`: feet from the hoop, degrees from straight on (minus is left), feet to the nearest defender, shot type, and seconds on the shot clock.

Then remove the "placeholder" wording in `app.js`, the article page and `components/hoops-lab/`.

## Open up another room

Each model has an entry in `MODELS` at the top of `app.js`. Change `status` to `'live'` to light up its label. The game for that room still has to be written.

## Change an asset

Files in `assets/` are cached for a year. After changing one, run `npm test`. It fails and prints a new `VERSION` to paste into `public/arena/assets.js`.

## Files

| File | Job |
|---|---|
| `app.js` | Places, panels, scoring, saved results |
| `core.js` | Renderer, court, hoop, ball flight, scoreboard, camera walks, quality steps |
| `crowd*.js` | Stands and fans |
| `players*.js` | Players and their moves |
| `rooms-a*.js` | Tunnel, hallway, front office, film room |
| `rooms-b*.js` | Control room, draft theatre |
| `fx*.js` | Lighting effects, camera feel, sound |

Units are metres, Z is up, and the hoop is at +X. `core.js` passes one `ctx` object to every module. If a module fails to load, the rest still runs.

Building plan, in metres:

- Tunnel: x -2 to 2, y 10.4 to 23.4.
- Hallway: x -22 to 30, y 23.4 to 27.
- Doors along y 27: front office x -14, control room x 0, film room x 12, draft theatre x 26.

## Speed

`core.js` watches frame time and moves between quality steps. Press F in the arena for a live readout.

## Saved in the browser

| Key | Where | What |
|---|---|---|
| `hoopslab-v1` | localStorage | Finished shots and the round in progress |
| `hoopslab-rung` | localStorage | Last quality step |
| `hoopslab-try` | sessionStorage | A shot sent from the article |

Nothing is sent to a server.

## Credits

- [three.js](https://threejs.org) r170, MIT. Includes fflate, MIT.
- Player body mesh, rig and skin textures: [MakeHuman](https://github.com/makehumancommunity/makehuman), CC0 1.0.
- Press Start 2P and JetBrains Mono, SIL Open Font License 1.1.
- Uniforms, animation, crowd, rooms, sound and effects were made for this project.
