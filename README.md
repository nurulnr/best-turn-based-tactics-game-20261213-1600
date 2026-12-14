# Emberfall Tactics

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nurulnr/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nurulnr/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A three-chapter turn-based tactics campaign in the browser, built for the
[make.fun best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Five souls of the Ashen Company — Blade, Archer, Rider, Mage and Cleric — fight
the Thornbound across a river ford, a burned village and a fort hill, ending
against Malachar, the Thornbound Crown.

![Mid-battle at the ford: move range, path preview and damage forecast](screenshots/1-cover.jpg)

## How it plays

- **Grid tactics with real positioning.** Blue tiles are where a unit can move
  (terrain costs included), red tiles are its strike range, green is a mend.
  A gold dotted path previews the exact route before you commit.
- **Damage forecast before every strike** — damage, hit chance, crit chance,
  the counterattack coming back, and who ember splash will burn.
- **Terrain is armour.** Forests, ruins, hills and forts cut incoming damage
  and hit chance; forts mend 4 HP a turn; hills stretch bows and magic by a
  tile; the river only crosses at bridges.
- **Five distinct classes.** The Blade holds ground, the Archer shoots 2–3
  tiles but cannot fire point-blank, the Rider moves 6 and may move again
  after striking (Canto), the Mage splashes every foe beside her target, and
  the Cleric mends allies instead of attacking.
- **An enemy that thinks.** The Thornbound scores every tile it can reach —
  expected damage, kills, healing, cover, and how exposed it would be to your
  next phase — then moves and strikes with full animation. Reinforcements
  arrive mid-chapter in chapters II and III.
- **A campaign that carries.** Survivors keep their wounds (rested a little)
  and grow stronger between chapters; every chapter ends with a score and an
  S/A/B/C rank. Chapter select is on the title screen if you want to jump in.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Select a unit, click a blue tile to move, click a red foe to see the forecast, click again to strike |
| Arrows / WASD | Move the tile cursor |
| Enter | Select / confirm at the cursor |
| Tab | Cycle to the next ready unit |
| Space | End your phase |
| Esc | Cancel selection / undo a move |
| H / P / R / M | Help · pause · restart chapter · mute |

## Running it

No build step and no network: serve `game/` with any static file server and
open `index.html`, or just open the file in a desktop browser that allows
local modules. All art is drawn in code on a canvas; all sound is synthesized
with Web Audio.

`main.ts` at the repository root is the make.fun hand-in program: it copies
`game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
the dossier with the kit's `vendor/makefun-game.ts`.

## Layout

- `game/src/config.js` — classes, terrain, the three chapter maps
- `game/src/world.js` — battle state, movement, forecasts, enemy brain
- `game/src/render.js` — terrain art, unit figures, panels, screens
- `game/src/main.js` — game flow, combat animation, phases
- `game/src/input.js`, `game/src/sound.js`, `game/src/shots.js`, `game/src/random.js`
- `screenshots/` — staged renders of the game itself (`?shot=cover|title|enemy|victory`)

MIT licensed — see `LICENSE`.
