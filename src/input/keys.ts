import type { Action } from '../core/game';

export const KEY_ACTIONS: Record<string, Action> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowDown: 'softDrop',
  ArrowUp: 'rotateCw',
  KeyX: 'rotateCw',
  KeyZ: 'rotateCcw',
  Space: 'hardDrop',
};

export const REPEATABLE: ReadonlySet<Action> = new Set(['left', 'right', 'softDrop']);
