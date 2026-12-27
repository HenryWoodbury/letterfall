import { columnOf, rowOf } from '../core/board';
import { COLS, ROWS } from '../core/config';
import { pick } from '../core/rng';
import { COLOR } from './palette';

const SWEEP_MS = 800;
const BAND_TILES = 7;
const SMILEY_MS = 1100;
const SMILEY_STAGGER_MS = 30;
const SMILEY_COUNT = 18;
// Faces fade over the rest of their life from this point, as the stars start.
const SMILEY_FADE_FROM = 0.6;
const STAR_START_MS = SMILEY_MS * SMILEY_FADE_FROM;
const STAR_SPREAD_MS = 700;
const STAR_MS = 450;
const STAR_COUNT = 40;
// Until the last of the sweep, faces and stars has gone.
export const EFFECT_MS = Math.max(
  SWEEP_MS,
  (SMILEY_COUNT - 1) * SMILEY_STAGGER_MS + SMILEY_MS,
  STAR_START_MS + STAR_SPREAD_MS + STAR_MS,
);

// Red to violet, fading in and out at the edges of the band.
const STOPS = [0, 30, 55, 130, 205, 250, 290].map(
  (hue, i, all) => [0.1 + (0.8 * i) / (all.length - 1), hue] as const,
);

export interface Effects {
  elapsed: number;
  // Board indexes that show a smiley face.
  smileys: number[];
  stars: Star[];
}

// A position in tiles, and when and how large it twinkles.
export interface Star {
  x: number;
  y: number;
  delay: number;
  size: number;
}

// A soft rainbow band that travels down the background tiles.
export function drawSweep(ctx: CanvasRenderingContext2D, size: number, elapsed: number) {
  if (elapsed >= SWEEP_MS) return;
  const band = BAND_TILES * size;
  const top = -band + (elapsed / SWEEP_MS) * (ROWS * size + band);
  const gradient = ctx.createLinearGradient(0, top, 0, top + band);
  gradient.addColorStop(0, `hsl(${STOPS[0]![1]} 90% 55% / 0)`);
  for (const [at, hue] of STOPS) {
    gradient.addColorStop(at, `hsl(${hue} 90% 55% / ${Math.sin(at * Math.PI)})`);
  }
  gradient.addColorStop(1, `hsl(${STOPS.at(-1)![1]} 90% 55% / 0)`);
  ctx.fillStyle = gradient;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) ctx.fillRect(x * size + 1, y * size + 1, size - 1, size - 1);
  }
}

function drawSmiley(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  ctx.fillStyle = COLOR.yellow;
  ctx.strokeStyle = COLOR.ink;
  ctx.lineWidth = Math.max(1, radius * 0.12);
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COLOR.ink;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * radius * 0.35, cy - radius * 0.25, radius * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy + radius * 0.05, radius * 0.55, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
}

// Faces pop in one after another, then fade.
export function drawSmileys(ctx: CanvasRenderingContext2D, size: number, effects: Effects) {
  effects.smileys.forEach((index, n) => {
    const t = (effects.elapsed - n * SMILEY_STAGGER_MS) / SMILEY_MS;
    if (t <= 0 || t >= 1) return;
    const grow = Math.min(1, t / 0.2);
    ctx.globalAlpha = Math.min(1, (1 - t) / (1 - SMILEY_FADE_FROM));
    const x = columnOf(index) + 0.5;
    const y = rowOf(index) + 0.5;
    drawSmiley(ctx, x * size, y * size, size * 0.4 * grow);
  });
  ctx.globalAlpha = 1;
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number) {
  const waist = radius * 0.16;
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius);
  ctx.quadraticCurveTo(cx + waist, cy - waist, cx + radius, cy);
  ctx.quadraticCurveTo(cx + waist, cy + waist, cx, cy + radius);
  ctx.quadraticCurveTo(cx - waist, cy + waist, cx - radius, cy);
  ctx.quadraticCurveTo(cx - waist, cy - waist, cx, cy - radius);
  ctx.fill();
}

// Each star swells and shrinks once.
export function drawStars(ctx: CanvasRenderingContext2D, size: number, effects: Effects) {
  ctx.shadowColor = COLOR.glow;
  ctx.shadowBlur = size * 0.25;
  effects.stars.forEach((star, n) => {
    const t = (effects.elapsed - STAR_START_MS - star.delay) / STAR_MS;
    if (t <= 0 || t >= 1) return;
    ctx.fillStyle = n % 3 === 0 ? COLOR.gold : COLOR.white;
    drawStar(ctx, star.x * size, star.y * size, star.size * size * Math.sin(t * Math.PI));
  });
  ctx.shadowBlur = 0;
}

// Stars at random spots within the given places.
export function sprinkle(places: number[]): Star[] {
  if (places.length === 0) return [];
  return Array.from({ length: STAR_COUNT }, () => {
    const index = pick(Math.random, places)!;
    return {
      x: columnOf(index) + 0.2 + Math.random() * 0.6,
      y: rowOf(index) + 0.2 + Math.random() * 0.6,
      delay: Math.random() * STAR_SPREAD_MS,
      size: 0.2 + Math.random() * 0.25,
    };
  });
}

// A random handful of the given places.
export function scatter(places: number[]): number[] {
  const pool = [...places];
  return Array.from({ length: Math.min(SMILEY_COUNT, pool.length) }, () =>
    pool.splice(Math.floor(Math.random() * pool.length), 1),
  ).flat();
}
