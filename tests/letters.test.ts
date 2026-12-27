import { describe, expect, it } from 'vitest';
import { apply, createGame } from '../src/core/game';
import { createRng } from '../src/core/rng';
import { dealLetter, REPEAT_WINDOW, VOWELS } from '../src/core/letters';

// Every letter a game deals, in order, from the opening two onward.
const dealt = (count: number) => {
  const game = createGame(3, { letters: dealLetter, words: new Set(), keywords: ['jay'] });
  const letters = [game.piece.cell.letter, game.next.letter];
  while (letters.length < count) {
    apply(game, 'hardDrop');
    game.board.fill(null);
    letters.push(game.next.letter);
  }
  return letters;
};

const windows = (letters: string[]) =>
  letters.map((_, i) => letters.slice(i, i + REPEAT_WINDOW));
const repeats = (run: string[]) => run.filter((l, i) => run.indexOf(l) !== i);

describe('letters', () => {
  const letters = dealt(20_000);

  it('repeats no letter within ten squares unless the keyword has it', () => {
    const others = windows(letters).flatMap(repeats).filter((l) => !'JAY'.includes(l));
    expect(others).toEqual([]);
  });

  it('lets keyword letters repeat', () => {
    const repeated = new Set(windows(letters).flatMap(repeats));
    expect([...repeated].sort()).toEqual(['A', 'J', 'Y']);
  });

  it('never deals the same letter twice in a row, keyword or not', () => {
    const rng = createRng(7);
    let recent = '';
    for (let i = 0; i < 5000; i++) recent += dealLetter(rng, recent, 'jazz');
    expect(recent).not.toMatch(/(.)\1/);
  });

  it('keeps a single X in play unless the keyword has one', () => {
    const most = (keyword: string) => {
      const rules = { letters: dealLetter, words: new Set<string>(), keywords: [keyword] };
      const game = createGame(5, rules);
      let count = 0;
      for (let i = 0; i < 5000; i++) {
        apply(game, 'hardDrop');
        if (game.over || game.board.filter(Boolean).length > 60) {
          game.board.fill(null);
          game.over = false;
        }
        const inPlay = [...game.board, game.piece.cell, game.next];
        count = Math.max(count, inPlay.filter((c) => c?.letter === 'X').length);
      }
      return count;
    };
    expect(most('jay')).toBe(1);
    expect(most('box')).toBeGreaterThan(1);
  });

  it('keeps vowels about 20% above equal odds', () => {
    const share = letters.filter((l) => VOWELS.includes(l)).length / letters.length;
    expect(Math.abs(share - (5 / 26) * 1.2)).toBeLessThan(0.015);
  });
});
