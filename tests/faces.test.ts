import { describe, expect, it } from 'vitest';
import { faceOf, readingAt } from '../src/core/faces';
import { ALPHABET } from '../src/core/letters';
import type { Rotation } from '../src/core/types';

const turns: Rotation[] = [0, 1, 2, 3];
// Readings at 0, 90, 180 and 270 degrees, with '-' where the square is not a letter.
const readings = (letter: string) =>
  turns.map((rotation) => readingAt({ letter, rotation }) ?? '-').join('');

describe('faces', () => {
  it('lists what each special letter reads as', () => {
    const table = {
      M: 'M-W3', W: 'W3M-', V: 'V-A-', A: 'A-V-', N: 'NZNZ', Z: 'ZNZN',
      O: 'OOOO', X: 'XXXX', S: 'S-S-', H: 'H-H-', I: 'I-I-', E: 'E-3-', L: 'L-7-',
    };
    for (const [letter, expected] of Object.entries(table)) {
      expect(readings(letter)).toBe(expected);
    }
  });

  it('reads every other letter only upright', () => {
    for (const letter of ALPHABET) {
      if ('MWVANZOXSHIEL'.includes(letter)) continue;
      expect(readings(letter)).toBe(`${letter}---`);
    }
  });

  it('shows a reading upright and anything else turned', () => {
    expect(faceOf({ letter: 'M', rotation: 2 })).toEqual({ letter: 'W', turn: 0 });
    expect(faceOf({ letter: 'T', rotation: 1 })).toEqual({ letter: 'T', turn: 1 });
  });
});
