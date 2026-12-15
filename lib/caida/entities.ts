// Datos y utilidades puras de CAÍDA: constantes, piezas, rotación y paleta.
// Sin estado de módulo mutable ni dependencias de React o del DOM.

export const COLS = 10;
export const ROWS = 20;
export const BLOCK = 28;

/** Resolución lógica del canvas (4:3). */
export const W = 800;
export const H = 600;

/** Tablero (280×560), con la siguiente pieza a su derecha. */
export const BOARD_W = COLS * BLOCK;
export const BOARD_H = ROWS * BLOCK;
const NEXT_BOX = 144;
const GAP = 40;
export const BOARD_X = Math.round((W - (BOARD_W + GAP + NEXT_BOX)) / 2);
export const BOARD_Y = Math.round((H - BOARD_H) / 2);
export const NEXT_X = BOARD_X + BOARD_W + GAP;
export const NEXT_Y = BOARD_Y;
export const NEXT_SIZE = NEXT_BOX;

/** Puntos por 1, 2, 3 o 4 líneas, multiplicados por el nivel. */
export const LINE_SCORES = [0, 100, 300, 500, 800] as const;

export type Matrix = number[][];

export type Piece = {
  /** Índice 1–8 en `PIECES` y `COLORS`. */
  type: number;
  shape: Matrix;
  x: number;
  y: number;
};

/** Paleta neón de la plataforma, indexada por tipo de pieza (0 = vacío). */
export const COLORS: readonly (string | null)[] = [
  null,
  "#00f5ff", // I
  "#f5ff00", // O
  "#aa00ff", // T
  "#00ff88", // S
  "#ff006e", // Z
  "#4d8bff", // J
  "#ff7700", // L
  "#d6dcf0", // N (tuerca)
];

export const PIECES: readonly (Matrix | null)[] = [
  null,
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ], // I
  [
    [2, 2],
    [2, 2],
  ], // O
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ], // T
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ], // S
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ], // Z
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ], // J
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ], // L
  [
    [8, 8, 8],
    [8, 0, 8],
    [8, 8, 8],
  ], // N (tuerca)
];

/** Ms entre caídas automáticas: max(100, 1000 − (nivel − 1) × 90). */
export function dropIntervalFor(level: number): number {
  return Math.max(100, 1000 - (level - 1) * 90);
}

/** El nivel sube cada 10 líneas. */
export function levelFor(lines: number): number {
  return Math.floor(lines / 10) + 1;
}

export function createBoard(): Matrix {
  return Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
}

/** Rotación horaria: transpuesta + filas invertidas. */
export function rotateCW(shape: Matrix): Matrix {
  const rows = shape.length;
  const cols = shape[0].length;
  const result: Matrix = Array.from({ length: cols }, () =>
    new Array<number>(rows).fill(0),
  );
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) result[c][rows - 1 - r] = shape[r][c];
  return result;
}

/** Pieza aleatoria uniforme entre las 8, centrada en la fila 0. */
export function randomPiece(): Piece {
  const type = Math.floor(Math.random() * 8) + 1;
  const shape = PIECES[type]!.map((row) => [...row]);
  return {
    type,
    shape,
    x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2),
    y: 0,
  };
}
