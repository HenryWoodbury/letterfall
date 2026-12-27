import { describe, expect, it } from 'vitest';
import type { Action } from '../src/core/game';
import { createRepeater, REPEAT_DELAY_MS, REPEAT_RATE_MS } from '../src/input/repeater';

const record = () => {
  const seen: Action[] = [];
  return { seen, repeater: createRepeater((a) => seen.push(a)) };
};

describe('repeater', () => {
  it('acts at once, waits, then repeats at a steady rate', () => {
    const { seen, repeater } = record();
    repeater.press('ArrowLeft', 'left');
    repeater.tick(REPEAT_DELAY_MS - 1);
    expect(seen).toHaveLength(1);
    repeater.tick(1);
    expect(seen).toHaveLength(2);
    repeater.tick(REPEAT_RATE_MS);
    expect(seen).toHaveLength(3);
  });

  it('repeats a soft drop without the delay', () => {
    const { seen, repeater } = record();
    repeater.press('ArrowDown', 'softDrop');
    repeater.tick(REPEAT_RATE_MS);
    expect(seen).toEqual(['softDrop', 'softDrop']);
  });

  it('repeats the same amount however the time is sliced', () => {
    const count = (step: number) => {
      const { seen, repeater } = record();
      repeater.press('ArrowLeft', 'left');
      for (let t = 0; t < 1000; t += step) repeater.tick(step);
      return seen.length;
    };
    expect([count(1), count(100), count(1000)]).toEqual([18, 18, 18]);
  });

  it('repeats only the latest direction and falls back on release', () => {
    const { seen, repeater } = record();
    repeater.press('ArrowLeft', 'left');
    repeater.press('ArrowRight', 'right');
    repeater.tick(REPEAT_DELAY_MS);
    repeater.release('ArrowRight');
    repeater.tick(REPEAT_DELAY_MS);
    expect(seen).toEqual(['left', 'right', 'right', 'left']);
  });

  it('stops repeating on clear', () => {
    const { seen, repeater } = record();
    repeater.press('ArrowLeft', 'left');
    repeater.press('ArrowDown', 'softDrop');
    repeater.clear();
    repeater.tick(1000);
    expect(seen).toHaveLength(2);
  });
});
