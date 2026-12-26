// Quarter turns clockwise.
export type Rotation = 0 | 1 | 2 | 3;

export interface Cell {
  letter: string;
  rotation: Rotation;
}

// Row-major, top row first.
export type Board = (Cell | null)[];
