import type { Cell, Rotation } from './types';

type Readings = readonly [string | null, string | null, string | null, string | null];

// The letter or number a dealt letter reads as at each quarter turn; unlisted: upright.
const READINGS: Record<string, Readings> = {
  M: ['M', 'E', 'W', '3'],
  W: ['W', '3', 'M', 'E'],
  V: ['V', null, 'A', null],
  A: ['A', null, 'V', null],
  N: ['N', 'Z', 'N', 'Z'],
  Z: ['Z', 'N', 'Z', 'N'],
  O: ['O', 'O', 'O', 'O'],
  X: ['X', 'X', 'X', 'X'],
  S: ['S', null, 'S', null],
  H: ['H', null, 'H', null],
  I: ['I', null, 'I', null],
  E: ['E', 'W', '3', 'M'],
  L: ['L', null, '7', null],
};

const isLetter = (reading: string | null) => /^[A-Z]$/.test(reading ?? '');

// The character a square counts as, or null when it reads as nothing at this turn.
export function readingAt({ letter, rotation }: Cell): string | null {
  return (READINGS[letter] ?? [letter, null, null, null])[rotation];
}

// Whether some turn makes this another letter. A turned Q is an O.
export function turnsIntoLetter(letter: string): boolean {
  if (letter === 'Q') return true;
  return READINGS[letter]?.some((r) => r !== letter && isLetter(r)) ?? false;
}

// Whether a square can be part of a word; numbers and unreadable turns cannot.
export function isUsable(cell: Cell): boolean {
  return isLetter(readingAt(cell));
}

export interface Face {
  letter: string;
  turn: Rotation;
}

// What a square shows: an upright reading, or the dealt letter turned out of true.
export function faceOf(cell: Cell): Face {
  const reading = readingAt(cell);
  return reading ? { letter: reading, turn: 0 } : { letter: cell.letter, turn: cell.rotation };
}
