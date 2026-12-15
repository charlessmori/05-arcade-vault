import { createAsteroidsGame } from "@/lib/asteroids/engine";
import { createBloqueBusterGame } from "@/lib/bloque-buster/engine";
import { createCaidaGame } from "@/lib/caida/engine";
import type { CreateGame } from "@/lib/playable";
import { createSerpentinaGame } from "@/lib/serpentina/engine";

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
  "bloque-buster": {
    create: createBloqueBusterGame,
    controls: [
      { keys: ["←", "→"], action: "Mover (teclado)" },
      { keys: ["Ratón"], action: "Mover (ratón)" },
      { keys: ["P"], action: "Pausar" },
    ],
    hud: { lives: true, level: true },
  },
  caida: {
    create: createCaidaGame,
    controls: [
      { keys: ["←", "→"], action: "Mover" },
      { keys: ["↑", "X"], action: "Rotar" },
      { keys: ["↓"], action: "Bajar" },
      { keys: ["Espacio"], action: "Caída instantánea" },
      { keys: ["P"], action: "Pausar" },
    ],
    hud: { lives: false, level: true },
  },
  serpentina: {
    create: createSerpentinaGame,
    controls: [
      { keys: ["↑", "↓", "←", "→"], action: "Girar la serpiente" },
      { keys: ["W", "A", "S", "D"], action: "Girar la serpiente" },
      { keys: ["P"], action: "Pausar" },
    ],
    hud: { lives: false, level: false },
  },
};
