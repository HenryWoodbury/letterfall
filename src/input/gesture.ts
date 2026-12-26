import type { Action } from '../core/game';

const TAP_SLOP = 10;
const FLICK_DISTANCE = 40;
const FLICK_SPEED = 0.7;
const SPEED_WINDOW_MS = 100;

interface Point {
  x: number;
  y: number;
  t: number;
}

// One press on the board: drag steps, tap turns, flick drops.
export function createGesture(start: Point, cellSize: number, tapSide: 'left' | 'right') {
  let stepX = start.x;
  let stepY = start.y;
  // Set once the pointer leaves the tap zone, and fixed for the rest of the gesture.
  let axis: 'x' | 'y' | null = null;
  let samples: Point[] = [start];

  function sample(p: Point) {
    samples = [...samples.filter((s) => p.t - s.t <= SPEED_WINDOW_MS), p];
    const dx = Math.abs(p.x - start.x);
    const dy = Math.abs(p.y - start.y);
    if (!axis && Math.hypot(dx, dy) > TAP_SLOP) axis = dx > dy ? 'x' : 'y';
  }

  return {
    move(p: Point): Action[] {
      sample(p);
      const actions: Action[] = [];
      while (axis === 'x' && Math.abs(p.x - stepX) >= cellSize) {
        const dir = Math.sign(p.x - stepX);
        actions.push(dir > 0 ? 'right' : 'left');
        stepX += dir * cellSize;
      }
      while (axis === 'y' && p.y - stepY >= cellSize) {
        actions.push('softDrop');
        stepY += cellSize;
      }
      stepY = Math.min(stepY, p.y);
      return actions;
    },
    end(p: Point): Action | null {
      sample(p);
      if (!axis) return tapSide === 'right' ? 'rotateCw' : 'rotateCcw';
      if (axis === 'x') return null;
      const dy = p.y - start.y;
      const first = samples[0]!;
      const speed = (p.y - first.y) / Math.max(1, p.t - first.t);
      return dy > FLICK_DISTANCE && speed > FLICK_SPEED ? 'hardDrop' : null;
    },
  };
}
