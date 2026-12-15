import { createAsteroidsGame } from "@/lib/asteroids/engine";
import type { CreateGame } from "@/lib/playable";

export type PlayableGame = {
  create: CreateGame;
  /** Controles de la pantalla de inicio. */
  controls: { keys: string[]; action: string }[];
  /** Estadísticas que muestra el HUD además de la puntuación. */
  hud: { lives: boolean; level: boolean };
};

// Archivo cliente (importa los motores). Un juego nuevo añade una entrada aquí.
export const PLAYABLE: Record<string, PlayableGame> = {
  asteroides: {
    create: createAsteroidsGame,
    controls: [
      { keys: ["←", "→"], action: "Girar la nave" },
      { keys: ["↑"], action: "Propulsar" },
      { keys: ["Espacio"], action: "Disparar" },
      { keys: ["P"], action: "Pausar" },
    ],
    hud: { lives: true, level: true },
  },
};
