import { describe, expect, it } from 'vitest';
import { createGesture } from '../src/input/gesture';
import { createRepeater, REPEAT_DELAY_MS } from '../src/input/repeater';

const p = (x: number, y: number, t: number) => ({ x, y, t });

describe('gesture', () => {
  it('turns on a tap', () => {
    expect(createGesture(p(0, 0, 0), 30, 'left').end(p(2, 2, 80))).toBe('rotateCcw');
  });

  it('steps on a drag without turning on release', () => {
    const g = createGesture(p(0, 0, 0), 30, 'right');
    expect(g.move(p(65, 0, 200))).toEqual(['right', 'right']);
    expect(g.end(p(65, 0, 400))).toBeNull();
  });

  it('separates a flick from a slow drag', () => {
    expect(createGesture(p(0, 0, 0), 30, 'right').end(p(0, 90, 60))).toBe('hardDrop');
    const slow = createGesture(p(0, 0, 0), 30, 'right');
    slow.move(p(0, 90, 900));
    expect(slow.end(p(0, 90, 1200))).toBeNull();
  });

  it('ignores sideways drift in a flick', () => {
    const g = createGesture(p(0, 0, 0), 22, 'right');
    expect(g.move(p(5, 30, 20))).toEqual(['softDrop']);
    expect(g.move(p(25, 120, 80))).not.toContain('right');
    expect(g.end(p(25, 120, 80))).toBe('hardDrop');
  });

  it('ignores vertical drift in a sideways drag', () => {
    const g = createGesture(p(0, 0, 0), 22, 'right');
    expect(g.move(p(30, 4, 100))).toEqual(['right']);
    expect(g.move(p(50, 25, 300))).toEqual(['right']);
  });

  it('does nothing on an upward swipe', () => {
    expect(createGesture(p(0, 100, 0), 30, 'right').end(p(0, 20, 150))).toBeNull();
  });
});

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
