// Datos y utilidades puras de BLOQUE BUSTER: constantes, niveles y paleta.
// Sin estado de módulo mutable ni dependencias de React o del DOM.

/** Resolución lógica del canvas (4:3). */
export const W = 800;
export const H = 600;

export const PADDLE_SPEED = 400;
export const PADDLE_W = 81;
export const PADDLE_H = 14;
export const PADDLE_Y = 560;
export const BALL_SIZE = 16;

export const BLOCK_COLS = 10;
export const BLOCK_ROWS = 6;
export const BLOCK_W = 64;
export const BLOCK_H = 24;
export const BLOCKS_ORIGIN_X = (W - BLOCK_COLS * BLOCK_W) / 2;
export const BLOCKS_ORIGIN_Y = 80;

/** Velocidad base de la pelota (px/s); cada nivel la multiplica por su `speed`. */
export const BASE_BALL_VX = 200;
export const BASE_BALL_VY = -300;

export const INITIAL_LIVES = 3;
export const LAST_LEVEL = 5;

/** Puntos por bloque roto, multiplicados por el nivel. */
export const BLOCK_POINTS = 100;

/** Duración de la animación de explosión (ms) y número de fases. */
export const EXPLOSION_DURATION = 150;
export const EXPLOSION_PHASES = 4;

/** Nombres de color del original, conservados para trazar cada nivel. */
export type BrickColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";

/** Paleta neón de la plataforma que sustituye a los colores del spritesheet. */
export const BRICK_COLORS: Readonly<Record<BrickColor, string>> = {
  red: "#ff7700",
  yellow: "#f5ff00",
  cyan: "#00f5ff",
  magenta: "#ff006e",
  hotpink: "#ff7ad9",
  green: "#00ff88",
  gray: "#8a93b8",
};

export const BALL_COLOR = "#ffffff";
export const PADDLE_COLOR = "#00f5ff";
export const BACKGROUND = "#000000";

export type BrickDef = { col: number; row: number; color: BrickColor };

export type LevelDef = {
  /** Multiplicador de la velocidad base de la pelota. */
  speed: number;
  blocks: BrickDef[];
};

/** Los 5 niveles del original (`levels.js`). Función pura: cada llamada crea datos nuevos. */
export function buildLevels(): LevelDef[] {
  const rowColors1: BrickColor[] = [
    "red",
    "yellow",
    "cyan",
    "magenta",
    "hotpink",
    "green",
  ];
  const rowColors2: BrickColor[] = [
    "gray",
    "cyan",
    "hotpink",
    "yellow",
    "magenta",
    "green",
  ];
  const rowColors4: BrickColor[] = [
    "cyan",
    "magenta",
    "green",
    "yellow",
    "hotpink",
    "red",
  ];

  // 1 — parrilla completa 10×6
  const l1: BrickDef[] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++)
      l1.push({ col, row, color: rowColors1[row] });

  // 2 — pirámide centrada
  const l2: BrickDef[] = [];
  const pyStart = [4, 3, 2, 1, 0, 0];
  const pyEnd = [5, 6, 7, 8, 9, 9];
  for (let row = 0; row < 6; row++)
    for (let col = pyStart[row]; col <= pyEnd[row]; col++)
      l2.push({ col, row, color: rowColors2[row] });

  // 3 — tablero de ajedrez
  const l3: BrickDef[] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++)
      if ((col + row) % 2 === 0)
        l3.push({ col, row, color: row < 3 ? "yellow" : "magenta" });

  // 4 — filas con huecos
  const gaps4 = [
    [2, 5, 8],
    [0, 4, 7, 9],
    [1, 3, 6],
    [2, 5, 8, 9],
    [0, 4, 7],
    [1, 3, 6, 9],
  ];
  const l4: BrickDef[] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++)
      if (!gaps4[row].includes(col))
        l4.push({ col, row, color: rowColors4[row] });

  // 5 — marco + cruz central
  const l5: BrickDef[] = [];
  for (let row = 0; row < 6; row++)
    for (let col = 0; col < 10; col++) {
      const isFrame = col === 0 || col === 9 || row === 0 || row === 5;
      const isCross = col === 4 || row === 2;
      if (isFrame || isCross)
        l5.push({ col, row, color: isCross && !isFrame ? "hotpink" : "cyan" });
    }

  return [
    { speed: 1.0, blocks: l1 },
    { speed: 1.1, blocks: l2 },
    { speed: 1.21, blocks: l3 },
    { speed: 1.33, blocks: l4 },
    { speed: 1.46, blocks: l5 },
  ];
}
