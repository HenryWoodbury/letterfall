import { describe, expect, it } from 'vitest';
import { faceOf, isUsable, readingAt, turnsIntoLetter } from '../src/core/faces';
import { ALPHABET } from '../src/core/letters';
import type { Rotation } from '../src/core/types';
import { cell } from './helpers';

const turns: Rotation[] = [0, 1, 2, 3];
// Readings at 0, 90, 180 and 270 degrees, with '-' where the square is not a letter.
const readings = (letter: string) =>
  turns.map((turn) => readingAt(cell(letter, turn)) ?? '-').join('');

// Letters that read as something when turned; the rest read only upright.
const SPECIAL: Record<string, string> = {
  M: 'MEW3', E: 'EW3M', W: 'W3ME', V: 'V-A-', A: 'A-V-', N: 'NZNZ', Z: 'ZNZN',
  O: 'OOOO', X: 'XXXX', S: 'S-S-', H: 'H-H-', I: 'I-I-', L: 'L-7-',
};

describe('faces', () => {
  it.each([...ALPHABET])('reads %s by its turn', (letter) => {
    expect(readings(letter)).toBe(SPECIAL[letter] ?? `${letter}---`);
  });

  it('turns with the board only the letters that can become another', () => {
    expect([...ALPHABET].filter(turnsIntoLetter).join('')).toBe('AEMNQVWZ');
  });

  it('shows a reading upright and anything else turned', () => {
    expect(faceOf(cell('M', 2))).toEqual({ letter: 'W', turn: 0 });
    expect(faceOf(cell('T', 1))).toEqual({ letter: 'T', turn: 1 });
  });

  it.each([
    ['a letter', cell('E'), true],
    ['a 3', cell('E', 2), false],
    ['a 7', cell('L', 2), false],
    ['an unreadable turn', cell('T', 1), false],
  ])('lets %s spell words: %#', (_, square, usable) => {
    expect(isUsable(square)).toBe(usable);
  });
});
