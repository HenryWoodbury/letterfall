# letterfall

A falling-square web game. Every square carries a letter from A to Z, and some turn into numbers.

## Run

```sh
npm install
npm run dev              # local play
npm run dev -- --host    # play from a phone on the same network
npm test
npm run build            # static site in dist/
```

## Rules

- The board is 8 wide and 8 tall.
- A full row clears when every square in it reads as a letter or number.
- Turning a square can leave it reading as nothing. Those squares turn blue.
- What a square reads as depends on its turn:

  | Letters | Reads |
  |---|---|
  | M | Upright, as W at a half turn, and as 3 at 270° clockwise |
  | W | Upright, as M at a half turn, and as 3 at 90° clockwise |
  | V and A | Upright, and as each other at a half turn |
  | N and Z | Every turn, as each other at a quarter turn |
  | O and X | Every turn |
  | S, H and I | Upright and at a half turn |
  | E | Upright, and as 3 at a half turn |
  | L | Upright, and as 7 at a half turn |
  | All others | Upright only |

- A landed square locks after 500 ms. Moves and turns restart the delay up to 15 times.
- The level rises every 3 lines.
- The game ends when the entry square is taken.

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Move | ← → | Drag sideways |
| Soft drop | ↓ | Drag down |
| Hard drop | Space | Flick down |
| Turn right | ↑ or X | Tap the right half |
| Turn left | Z | Tap the left half |
| Pause | P or Esc | Pause button |
| Start over | Start over button | Start over button |

`?seed=123` in the address replays the same letters in the same order.

## Layout

| Path | Contents |
|---|---|
| `src/core` | Board and rules, with no browser code |
| `src/render` | Canvas drawing |
| `src/input` | Keyboard and touch, producing the same actions |
| `src/core/config.ts` | Board size, timing and scoring constants |
| `src/core/letters.ts` | Alphabet and letter source |
| `src/core/clears.ts` | Clear rule |
| `src/core/faces.ts` | What each turned square reads as |
