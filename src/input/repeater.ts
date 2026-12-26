import type { Action } from '../core/game';

export const REPEAT_DELAY_MS = 170;
export const REPEAT_RATE_MS = 50;

interface Held {
  key: string;
  action: Action;
  wait: number;
}

// Auto-repeat for held keys. The latest of left and right wins.
export function createRepeater(emit: (action: Action) => void) {
  let held: Held[] = [];
  const isSide = (a: Action) => a === 'left' || a === 'right';
  return {
    press(key: string, action: Action) {
      held = held.filter((h) => h.key !== key);
      held.push({ key, action, wait: action === 'softDrop' ? REPEAT_RATE_MS : REPEAT_DELAY_MS });
      emit(action);
    },
    release(key: string) {
      held = held.filter((h) => h.key !== key);
    },
    clear() {
      held = [];
    },
    tick(dt: number) {
      const side = held.findLast((h) => isSide(h.action));
      for (const h of held) {
        if (isSide(h.action) && h !== side) continue;
        h.wait -= dt;
        while (h.wait <= 0) {
          emit(h.action);
          h.wait += REPEAT_RATE_MS;
        }
      }
    },
  };
}
