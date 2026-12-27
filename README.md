# letterfall

A falling-square web game. Every square carries a letter from A to Z, and some turn into numbers.

## Run

```sh
npm install
npm run dev              # local play
npm test
npm run build            # static site in dist/
```

## Rules

- The board is 10 wide and 10 tall.
- Words read left to right or top to bottom. A word clears as soon as a square lands, and only its letters clear. Squares above fall.
- A word has at least three letters. Three score 4 points, and each further letter doubles the
  score.
- Any word containing the keyword counts as spelling it and scores double. Keywords start at three letters and grow by one per hit, up to ten.
- Spelling the keyword turns the board a quarter turn. The half with more squares tips downward
  (right: clockwise, left: counterclockwise), and an even split is a coin flip. M, E, W, N, Z, V, A and Q turn
  with it; other squares keep their turn.
- LETTERFALL scores 100 extra points.
- Once a square lands, only a board turn turns it.
- Each square enters at a random column that has room.
- Turning a Q makes it an O for good.
- A mouse runs along the stacks and dodges the squares. It has no effect on the game.
- Vowels (A, E, I, O, U) are dealt 20% more often than with equal odds.
- Within any ten letters in a row, only the keyword's letters can come up twice.
- No letter comes twice in a row.
- One X at most is in play, unless the keyword has an X.
- No Q is dealt while a Q is in play, and no Z while any square reads Z.
- The longest word in a row or column scores first, then the longest on each side of it.
- A square that holds a number or reads as nothing turns blue and breaks a word.
- Matching blue squares anywhere on the board vanish and score nothing: the same number, or
  the same letter at any turn. A blue A and a blue V also match each other.
- What a square reads as depends on its turn:

  | Letters | Reads |
  |---|---|
  | M, E and W | Every turn: M, E, W, 3 clockwise from M |
  | V and A | Upright, and as each other at a half turn |
  | N and Z | Every turn, as each other at a quarter turn |
  | O and X | Every turn |
  | S, H and I | Upright and at a half turn |
  | L | Upright, and as 7 at a half turn |
  | All others | Upright only |

- A falling square locks 500 ms after landing. Moves and turns restart the delay up to 15
  times.
- The game ends when the top row is full.

## Controls

The game is played from the keyboard.

| Action | Keys |
|---|---|
| Move | ← → |
| Soft drop | ↓ |
| Hard drop | Space |
| Turn the falling square right | ↑ or X |
| Turn the falling square left | Z |
| Pause | P or Esc |
| Start over | N |
| Help | H |

`?seed=123` in the address replays the same letters in the same order.

## Layout

| Path | Contents |
|---|---|
| `src/core` | Board and rules, with no browser code |
| `src/render` | Canvas drawing, animation timing, scoring effects and the mouse |
| `src/input` | Keyboard actions and auto-repeat |
| `src/core/config.ts` | Board size, timing and scoring constants |
| `src/core/letters.ts` | Alphabet and letter source |
| `src/core/words.ts` | Word finding and scoring |
| `src/core/faces.ts` | What each turned square reads as |
| `src/dictionaries` | Word lists and their licences |
| `scripts/build-words.mjs` | Regenerates the English word and keyword lists |
| `tests` | Vitest suites and shared helpers |
