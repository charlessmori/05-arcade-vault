// Constantes, tipos y paleta de SERPENTINA.
// Sin estado de módulo mutable ni dependencias de React o del DOM.

export const COLS = 20;
export const ROWS = 15;
export const CELL = 40;

/** Resolución lógica del canvas (4:3): el tablero ocupa todo el canvas. */
export const W = COLS * CELL;
export const H = ROWS * CELL;

export const INITIAL_LENGTH = 3;
export const FRUIT_POINTS = 10;

/** Intervalo de tick: `max(MIN, INITIAL − STEP × floor(frutas / FRUITS_PER_SPEEDUP))`. */
export const INITIAL_TICK_MS = 140;
export const TICK_STEP_MS = 8;
export const FRUITS_PER_SPEEDUP = 5;
export const MIN_TICK_MS = 70;

/** Giros que se pueden encolar entre dos ticks. */
export const MAX_QUEUED_TURNS = 2;

/** Lado máximo del sprite de fruta dentro de su celda. */
export const FRUIT_SIZE = 36;

export type Cell = { x: number; y: number };

export type Direction = "up" | "down" | "left" | "right";

/** Paleta neón de la plataforma. */
export const COLORS = {
  background: "#000000",
  grid: "rgba(255, 255, 255, 0.05)",
  body: "#00ff88",
  head: "#b8ffd9",
  eye: "#04040c",
  glow: "rgba(0, 255, 136, 0.6)",
  /** Núcleo del fallback cuando la imagen de frutas no está disponible. */
  core: "#ff006e",
} as const;

/** Intervalo de tick (ms) según las frutas comidas. */
export function tickIntervalFor(fruitsEaten: number) {
  return Math.max(
    MIN_TICK_MS,
    INITIAL_TICK_MS -
      TICK_STEP_MS * Math.floor(fruitsEaten / FRUITS_PER_SPEEDUP),
  );
}

export const DIRECTION_VECTORS: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export const OPPOSITE: Record<Direction, Direction> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};
