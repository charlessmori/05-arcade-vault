// Tipos compartidos por todos los juegos jugables de la plataforma. Importable desde el cliente.

export type GameStats = { score: number; lives?: number; level?: number };

export type GameCallbacks = {
  /** Solo se llama cuando cambia algún valor. */
  onStats: (stats: GameStats) => void;
  /** Una vez por partida. */
  onGameOver: (score: number) => void;
};

export type GameEngine = {
  /** Partida nueva desde cero; sirve también para reiniciar. */
  start: () => void;
  pause: () => void;
  resume: () => void;
  /** Cancela el bucle y quita los listeners. */
  destroy: () => void;
};

export type CreateGame = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameEngine;
