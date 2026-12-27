import {
  COLS,
  KEYWORD_MULTIPLIER,
  LETTERFALL_BONUS,
  MIN_WORD_LENGTH,
  ROWS,
} from './config';
import { indexAt } from './board';
import { readingAt } from './faces';
import type { Board } from './types';

export interface Found {
  word: string;
  points: number;
  cells: number[];
  // The word contains the keyword.
  hit: boolean;
}

// Three letters score 4, and each further letter doubles it.
export const wordScore = (length: number) => 2 ** (length - 1);

const BONUSES = new Map([['letterfall', LETTERFALL_BONUS]]);

type Match = Omit<Found, 'cells'>;

// The points and spelling for a run of letters, or null.
function match(read: string, words: ReadonlySet<string>, keyword: string): Match | null {
  const bonus = BONUSES.get(read);
  if (bonus === undefined && read !== keyword && !words.has(read)) return null;
  const hit = keyword !== '' && read.includes(keyword);
  const points = wordScore(read.length) * (hit ? KEYWORD_MULTIPLIER : 1) + (bonus ?? 0);
  return { word: read.toUpperCase(), points, hit };
}

// Takes the longest word in the line, then the longest on each side of it.
function longestInLine(
  board: Board,
  line: number[],
  words: ReadonlySet<string>,
  keyword: string,
): Found[] {
  const text = line
    .map((i) => (board[i] && readingAt(board[i])?.toLowerCase()) || ' ')
    .join('');
  const search = (from: number, to: number): Found[] => {
    for (let length = to - from; length >= MIN_WORD_LENGTH; length--) {
      let best: (Match & { start: number }) | null = null;
      for (let start = from; start + length <= to; start++) {
        const candidate = match(text.slice(start, start + length), words, keyword);
        if (candidate && (!best || candidate.points > best.points)) best = { start, ...candidate };
      }
      if (!best) continue;
      const { start, ...spelled } = best;
      const found = { ...spelled, cells: line.slice(start, start + length) };
      return [...search(from, start), found, ...search(start + length, to)];
    }
    return [];
  };
  return search(0, text.length);
}

const span = <T>(length: number, item: (n: number) => T) =>
  Array.from({ length }, (_, n) => item(n));
// Every row, then every column, as board indexes.
const LINES = [
  ...span(ROWS, (y) => span(COLS, (x) => indexAt(x, y))),
  ...span(COLS, (x) => span(ROWS, (y) => indexAt(x, y))),
];

// Words across, left to right, and down, top to bottom.
export function findWords(board: Board, words: ReadonlySet<string>, keyword: string): Found[] {
  return LINES.flatMap((line) => longestInLine(board, line, words, keyword));
}
