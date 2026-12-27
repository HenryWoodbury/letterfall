import {
  COLS,
  KEYWORD_MULTIPLIER,
  LETTERFALL_BONUS,
  MIN_WORD_LENGTH,
  ROWS,
} from './config';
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

// The points and spelling for a run of letters, or null.
function match(read: string, words: ReadonlySet<string>, keyword: string) {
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
      let best: { start: number; word: string; points: number; hit: boolean } | null = null;
      for (let start = from; start + length <= to; start++) {
        const candidate = match(text.slice(start, start + length), words, keyword);
        if (candidate && (!best || candidate.points > best.points)) best = { start, ...candidate };
      }
      if (!best) continue;
      const { start, word, points, hit } = best;
      const found = { word, points, hit, cells: line.slice(start, start + length) };
      return [...search(from, start), found, ...search(start + length, to)];
    }
    return [];
  };
  return search(0, text.length);
}

// Words across, left to right, and down, top to bottom.
export function findWords(board: Board, words: ReadonlySet<string>, keyword = ''): Found[] {
  const rows = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => y * COLS + x),
  );
  const columns = Array.from({ length: COLS }, (_, x) =>
    Array.from({ length: ROWS }, (_, y) => y * COLS + x),
  );
  return [...rows, ...columns].flatMap((line) => longestInLine(board, line, words, keyword));
}
