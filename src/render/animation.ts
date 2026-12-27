import { landingRows, rowOf } from '../core/board';
import type { BoardTurn, Game } from '../core/game';
import type { Found } from '../core/words';
import { EFFECT_MS, scatter, sprinkle, type Effects } from './effects';

export const ROTATE_MS = 400;
export const SLIDE_MS = 250;

export interface TurnFrame {
  turn: BoardTurn;
  elapsed: number;
}

// How long a turn takes to show; the slide is skipped when nothing has room to fall.
export function turnDuration({ turned }: BoardTurn): number {
  const falls = landingRows(turned).some((row, i) => row !== rowOf(i));
  return ROTATE_MS + (falls ? SLIDE_MS : 0);
}

// Times the board turn and the celebration on a clock that only `advance` moves.
export function createAnimation(reducedMotion: () => boolean) {
  let clock = 0;
  let seenTurn: BoardTurn | null = null;
  let turning: { start: number; duration: number; pieceId: number } | null = null;
  let seenFound: Found[] | null = null;
  let party: (Omit<Effects, 'elapsed'> & { start: number }) | null = null;

  return {
    advance(dt: number) {
      clock += dt;
    },
    // The board turn being shown, if any. Landing another square ends it at once.
    turn({ lastTurn, pieceId }: Game): TurnFrame | null {
      if (lastTurn !== seenTurn) {
        seenTurn = lastTurn;
        turning =
          lastTurn && !reducedMotion()
            ? { start: clock, duration: turnDuration(lastTurn), pieceId }
            : null;
      }
      if (!lastTurn || !turning || turning.pieceId !== pieceId) return null;
      const elapsed = clock - turning.start;
      return elapsed < turning.duration ? { turn: lastTurn, elapsed } : null;
    },
    // The celebration for the latest scoring move; a newer word restarts it.
    effects({ found, board }: Game): Effects | null {
      if (found !== seenFound) {
        seenFound = found;
        party = null;
        if (found.length > 0 && !reducedMotion()) {
          const empty = board.flatMap((cell, i) => (cell ? [] : [i]));
          const four = found.some((f) => f.word.length === 4);
          party = {
            start: clock,
            smileys: four ? scatter(empty) : [],
            stars: four ? sprinkle(empty) : [],
          };
        }
      }
      if (!party) return null;
      const { start, ...shown } = party;
      const elapsed = clock - start;
      return elapsed < EFFECT_MS ? { ...shown, elapsed } : null;
    },
  };
}
