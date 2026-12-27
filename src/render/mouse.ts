import { columnOf, rowOf } from '../core/board';
import { COLS, ROWS } from '../core/config';
import type { BoardTurn, Game } from '../core/game';
import { pick, type Rng } from '../core/rng';
import type { Board } from '../core/types';
import { COLOR } from './palette';

// Speeds in squares per millisecond.
const STROLL = 0.004;
const SCURRY = 0.012;
const REST_MIN_MS = 300;
const REST_MAX_MS = 1500;
export const HOP_MS = 220;
// A falling square this few rows above a column bars the way past.
const NEAR_ROWS = 2;
// How many columns from the falling square a fleeing mouse likes to be.
const CLEARANCE = 2;

export interface MousePose {
  // Columns from the left, and squares above the floor.
  x: number;
  height: number;
  facing: number;
  // 1 going up, -1 going down.
  climbing: number;
  hopping: boolean;
}

// How high each column is filled, counting from the floor.
export function columnHeights(board: Board): number[] {
  const heights = Array<number>(COLS).fill(0);
  board.forEach((cell, i) => {
    if (cell) heights[columnOf(i)] = Math.max(heights[columnOf(i)]!, ROWS - rowOf(i));
  });
  return heights;
}

// A mouse that runs along the tops of the stacks. It only watches the game.
export function createMouse(rng: Rng) {
  // It steps from `at` into `to`, which match while it is not between columns.
  let at = Math.floor(rng() * COLS);
  let to = at;
  let goal = at;
  let x = at;
  let height = 0;
  let facing = 1;
  let climbing = 0;
  let rest = REST_MAX_MS;
  let scurrying = false;
  let hidden = false;
  let hop: { x: number; height: number; t: number } | null = null;
  let seenTurn: BoardTurn | null = null;

  const stand = (column: number, heights: number[]) => {
    at = to = goal = column;
    x = column;
    height = heights[column]!;
    climbing = 0;
  };

  // Goes back the way it came, part way through a step.
  const turnRound = () => {
    [at, to] = [to, at];
    facing = -facing;
  };

  const head = (column: number) => {
    goal = column;
    // A goal behind it turns the mouse round mid-step.
    if (to !== at && Math.sign(goal - at) !== Math.sign(to - at)) turnRound();
  };

  return {
    advance(dt: number, game: Pick<Game, 'board' | 'piece' | 'over' | 'lastTurn'>) {
      const { piece, lastTurn } = game;
      const heights = columnHeights(game.board);
      const threat = game.over ? null : piece.x;
      const open = (c: number) => c >= 0 && c < COLS && heights[c]! < ROWS;
      const clearance = (c: number) => (threat === null ? COLS : Math.abs(c - threat));
      const low = (c: number) => ROWS - 1 - heights[c]! - piece.y <= NEAR_ROWS;
      // The nearest other column with room, away from the falling square if possible.
      const shelter = (from: number) =>
        [...Array(COLS).keys()]
          .filter((c) => open(c) && c !== from)
          .sort(
            (a, b) =>
              Number(a === threat) - Number(b === threat) ||
              Math.abs(a - from) - Math.abs(b - from),
          )[0] ?? from;
      const leap = (from: number) => {
        hop = { x, height, t: 0 };
        stand(shelter(from), heights);
        facing = Math.sign(x - hop.x) || facing;
      };

      hidden = !heights.some((_, c) => open(c));
      if (hidden) return;

      // A turned board is new ground, so the mouse simply stands on it.
      if (lastTurn !== seenTurn) {
        seenTurn = lastTurn;
        hop = null;
        const here = Math.round(x);
        stand(open(here) ? here : shelter(here), heights);
      }
      if (hop) {
        hop.t += dt / HOP_MS;
        if (hop.t >= 1) hop = null;
        return;
      }
      // A square has landed on it.
      if (height < heights[Math.round(x)]!) return leap(Math.round(x));

      const reachable: number[] = [];
      for (const side of [-1, 1]) {
        for (let c = at + side; open(c) && !(c === threat && low(c)); c += side) {
          reachable.push(c);
        }
      }
      const spots = reachable.filter((c) => c !== threat);

      if (goal === threat || (goal !== at && !reachable.includes(goal))) {
        const clear = spots.filter((c) => clearance(c) >= CLEARANCE);
        const nearest = clear.sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
        const refuge = nearest ?? spots.sort((a, b) => clearance(b) - clearance(a))[0];
        scurrying = true;
        if (refuge !== undefined) head(refuge);
        else if (at !== threat) head(at);
        // Walled in under the falling square, it jumps the wall.
        else if (shelter(at) !== at) return leap(at);
      } else if (to === at && goal === at && height === heights[at]) {
        rest -= dt;
        if (rest <= 0) {
          rest = REST_MIN_MS + rng() * (REST_MAX_MS - REST_MIN_MS);
          scurrying = false;
          if (spots.length > 0) head(pick(rng, spots)!);
        }
      }

      let left = dt * (scurrying ? SCURRY : STROLL);
      const approach = (value: number, target: number) => {
        const gap = target - value;
        const next = Math.abs(gap) <= left ? target : value + Math.sign(gap) * left;
        left -= Math.abs(next - value);
        return next;
      };
      climbing = 0;
      while (left > 1e-9) {
        if (to !== at) {
          // The way ahead has filled up, so it turns back.
          if (!open(to)) turnRound();
          facing = Math.sign(to - x) || facing;
          // Up first and then across, so it never cuts through a square.
          if (height < heights[to]!) {
            height = approach(height, heights[to]!);
            climbing = 1;
          } else {
            climbing = 0;
            x = approach(x, to);
            if (x === to) at = to;
          }
        } else if (height > heights[at]!) {
          height = approach(height, heights[at]!);
          climbing = -1;
        } else if (goal !== at) {
          const side = Math.sign(goal - at);
          if (open(at + side)) to = at + side;
          else goal = at;
        } else break;
      }
    },

    pose(): MousePose | null {
      if (hidden) return null;
      if (!hop) return { x, height, facing, climbing, hopping: false };
      const { t } = hop;
      return {
        x: hop.x + (x - hop.x) * t,
        height: hop.height + (height - hop.height) * t + Math.sin(t * Math.PI),
        facing,
        climbing: 0,
        hopping: true,
      };
    },
  };
}

export function drawMouse(ctx: CanvasRenderingContext2D, pose: MousePose, size: number) {
  const disc = (x: number, y: number, radius: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.save();
  // Drawn in squares from the middle of its tile, facing right with its feet down.
  ctx.translate((pose.x + 0.5) * size, (ROWS - pose.height - 0.5) * size);
  ctx.scale(pose.facing * size, size);
  ctx.rotate((-pose.climbing * Math.PI) / 2);

  ctx.strokeStyle = COLOR.pink;
  ctx.lineWidth = 0.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-0.24, 0.34);
  ctx.bezierCurveTo(-0.5, 0.44, -0.34, 0.1, -0.47, 0.08);
  ctx.stroke();

  for (const foot of [-0.15, 0.12]) disc(foot, 0.44, 0.05, COLOR.pink);
  ctx.fillStyle = COLOR.fur;
  ctx.beginPath();
  ctx.ellipse(-0.05, 0.29, 0.25, 0.16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.1, 0.15);
  ctx.lineTo(0.44, 0.34);
  ctx.lineTo(0.12, 0.42);
  ctx.fill();
  disc(0.1, 0.13, 0.11, COLOR.fur);
  disc(0.1, 0.13, 0.06, COLOR.pink);
  disc(0.24, 0.26, 0.032, COLOR.ink);
  disc(0.44, 0.34, 0.035, COLOR.pink);
  ctx.restore();
}
