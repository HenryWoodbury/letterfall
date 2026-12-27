import { describe, expect, it } from 'vitest';
import { createRepeater, REPEAT_DELAY_MS } from '../src/input/repeater';

describe('repeater', () => {
  it('repeats only the latest direction and falls back on release', () => {
    const seen: string[] = [];
    const r = createRepeater((a) => seen.push(a));
    r.press('ArrowLeft', 'left');
    r.press('ArrowRight', 'right');
    r.tick(REPEAT_DELAY_MS);
    r.release('ArrowRight');
    r.tick(REPEAT_DELAY_MS);
    expect(seen).toEqual(['left', 'right', 'right', 'left']);
  });
});
