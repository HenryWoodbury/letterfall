import { describe, expect, it } from 'vitest';
import { apply } from '../src/core/game';
import { dealLetter, REPEAT_WINDOW, VOWELS } from '../src/core/letters';
import { createRng } from '../src/core/rng';
import type { Rotation } from '../src/core/types';
import { bottom, drop, newGame, occupied, put } from './helpers';

// Every letter a game deals, in order, from the opening two onward.
const dealt = (count: number) => {
  const game = newGame({ seed: 3, keywords: ['jay'] });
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

  // The most of one letter ever on the board, falling and next at the same time.
  const most = (letter: string, keyword: string) => {
    const game = newGame({ seed: 5, keywords: [keyword] });
    let count = 0;
    for (let i = 0; i < 5000; i++) {
      apply(game, 'hardDrop');
      if (occupied(game) > 60) game.board.fill(null);
      const inPlay = [...game.board, game.piece.cell, game.next];
      count = Math.max(count, inPlay.filter((c) => c?.letter === letter).length);
    }
    return count;
  };

  it('keeps a single X in play unless the keyword has one', () => {
    expect(most('X', 'jay')).toBe(1);
    expect(most('X', 'box')).toBeGreaterThan(1);
  });

  it('keeps a single Q and a single Z in play, even for a keyword', () => {
    expect(most('Q', 'quiz')).toBe(1);
    expect(most('Z', 'quiz')).toBe(1);
  });

  // Every letter dealt while the given square stays on the board.
  const dealtBeside = (letter: string, rotation: Rotation = 0) => {
    const game = newGame({ seed: 5, keywords: ['quiz'] });
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      game.board.fill(null);
      put(game, 0, bottom, letter, rotation);
      drop(game, 5, bottom, 'T');
      seen.add(game.next.letter);
    }
    return seen;
  };

  it('counts an N turned to Z as a Z, and not a Z turned to N', () => {
    expect(dealtBeside('Z')).not.toContain('Z');
    expect(dealtBeside('N', 1)).not.toContain('Z');
    expect(dealtBeside('Z', 1)).toContain('Z');
  });

  it('deals a Q again once the Q on the board has turned to O', () => {
    expect(dealtBeside('Q')).not.toContain('Q');
    expect(dealtBeside('O')).toContain('Q');
  });

  it('keeps vowels about 20% above equal odds', () => {
    const share = letters.filter((l) => VOWELS.includes(l)).length / letters.length;
    expect(Math.abs(share - (5 / 26) * 1.2)).toBeLessThan(0.015);
  });
});
