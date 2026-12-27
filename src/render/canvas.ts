import { columnOf, landingRows, rowOf } from '../core/board';
import { COLS, ROWS } from '../core/config';
import { faceOf, isUsable, turnsIntoLetter } from '../core/faces';
import { landingY, type BoardTurn, type Game } from '../core/game';
import type { Board, Cell } from '../core/types';
import { ROTATE_MS, SLIDE_MS, type TurnFrame } from './animation';
import { drawSmileys, drawStars, drawSweep, type Effects } from './effects';
import { drawMouse, type MousePose } from './mouse';
import { COLOR } from './palette';

export const FONT = 'Jost';
export const FONT_WEIGHT = 500;
const FONT_SCALE = 0.68;

// Matches the backing store to the CSS size and returns a context in CSS pixels.
function prepare(canvas: HTMLCanvasElement, width: number, height: number) {
  const dpr = window.devicePixelRatio || 1;
  const w = Math.round(width * dpr);
  const h = Math.round(height * dpr);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

// Centres the glyph on its ink, so a turned letter stays in the middle of its tile.
function drawLetter(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  cx: number,
  cy: number,
  size: number,
  lean: number,
) {
  const { letter, turn } = faceOf(cell);
  const fontSize = size * FONT_SCALE;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((turn * Math.PI) / 2 + lean);
  ctx.fillStyle = COLOR.ink;
  ctx.font = `${FONT_WEIGHT} ${fontSize}px ${FONT}`;
  const m = ctx.measureText(letter);
  ctx.fillText(
    letter,
    -(m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
    (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
  );
  ctx.restore();
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  cell: Cell,
  x: number,
  y: number,
  size: number,
  color: string,
  lean = 0,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, size - 2, size - 2, size * 0.12);
  ctx.fill();
  drawLetter(ctx, cell, x + size / 2, y + size / 2, size, lean);
}

// Draws landed squares in the rows given; `lean` tilts those that never change letter.
function drawLanded(
  ctx: CanvasRenderingContext2D,
  board: Board,
  size: number,
  row: (i: number) => number = rowOf,
  lean = 0,
) {
  board.forEach((cell, i) => {
    if (!cell) return;
    const color = isUsable(cell) ? COLOR.white : COLOR.blue;
    const tilt = turnsIntoLetter(cell.letter) ? 0 : lean;
    drawTile(ctx, cell, columnOf(i) * size, row(i) * size, size, color, tilt);
  });
}

// Squares travel round with the board; only those that can change letter lean with it.
function drawRotation(ctx: CanvasRenderingContext2D, turn: BoardTurn, size: number, t: number) {
  const angle = turn.spin * ((1 - Math.cos(t * Math.PI)) / 2) * (Math.PI / 2);
  // Shrinks mid-turn so that the corners stay on the canvas.
  const scale = 1 / (Math.cos(angle) + Math.abs(Math.sin(angle)));
  const middle = (size * COLS) / 2;
  ctx.save();
  ctx.translate(middle, middle);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.translate(-middle, -middle);
  drawLanded(ctx, turn.before, size, rowOf, -angle);
  ctx.restore();
}

function drawSlide(ctx: CanvasRenderingContext2D, board: Board, size: number, t: number) {
  const landing = landingRows(board);
  drawLanded(ctx, board, size, (i) => rowOf(i) + (landing[i]! - rowOf(i)) * t * t);
}

function drawFalling(
  ctx: CanvasRenderingContext2D,
  game: Game,
  size: number,
  settled: boolean,
) {
  const { piece } = game;
  // The landing outline waits until the board has settled.
  if (settled) {
    ctx.strokeStyle = COLOR.ghost;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(piece.x * size + 3, landingY(game) * size + 3, size - 6, size - 6, size * 0.1);
    ctx.stroke();
  }
  const color = isUsable(piece.cell) ? COLOR.yellow : COLOR.blue;
  drawTile(ctx, piece.cell, piece.x * size, piece.y * size, size, color);
}

export function drawBoard(
  canvas: HTMLCanvasElement,
  game: Game,
  size: number,
  effects: Effects | null,
  turning: TurnFrame | null,
  mouse: MousePose | null,
) {
  const ctx = prepare(canvas, size * COLS, size * ROWS);
  ctx.fillStyle = COLOR.board;
  ctx.fillRect(0, 0, size * COLS, size * ROWS);
  ctx.fillStyle = COLOR.grid;
  for (let x = 1; x < COLS; x++) ctx.fillRect(x * size, 0, 1, size * ROWS);
  for (let y = 1; y < ROWS; y++) ctx.fillRect(0, y * size, size * COLS, 1);
  if (effects) {
    drawSweep(ctx, size, effects.elapsed);
    drawSmileys(ctx, size, effects);
    drawStars(ctx, size, effects);
  }

  if (turning) {
    const { turn, elapsed } = turning;
    if (elapsed < ROTATE_MS) drawRotation(ctx, turn, size, elapsed / ROTATE_MS);
    else drawSlide(ctx, turn.turned, size, (elapsed - ROTATE_MS) / SLIDE_MS);
  } else {
    drawLanded(ctx, game.board, size);
  }
  if (!game.over) drawFalling(ctx, game, size, !turning);
  // Its footing is on the move during a turn, so the mouse sits that out.
  if (mouse && !turning) drawMouse(ctx, mouse, size);
}

export function drawPreview(canvas: HTMLCanvasElement, cell: Cell, size: number) {
  const ctx = prepare(canvas, size, size);
  drawTile(ctx, cell, 0, 0, size, COLOR.white);
}
