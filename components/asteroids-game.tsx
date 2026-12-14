"use client";

import { useEffect, useRef } from "react";
import {
  createAsteroidsGame,
  type AsteroidsGame as Engine,
  type AsteroidsStats,
} from "@/lib/asteroids/engine";

type Props = {
  /** Al cambiar, se destruye la instancia y se empieza una partida nueva. */
  runKey: number;
  /** El juego se detiene cuando está pausado o terminado. */
  paused: boolean;
  onStats: (stats: AsteroidsStats) => void;
  onGameOver: (score: number) => void;
};

export function AsteroidsGame({ runKey, paused, onStats, onGameOver }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const onStatsRef = useRef(onStats);
  const onGameOverRef = useRef(onGameOver);

  useEffect(() => {
    onStatsRef.current = onStats;
    onGameOverRef.current = onGameOver;
  });

  // Crear la instancia y empezar; al limpiar se destruye (también en el doble montaje de dev).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = createAsteroidsGame(canvas, {
      onStats: (s) => onStatsRef.current(s),
      onGameOver: (score) => onGameOverRef.current(score),
    });
    engineRef.current = engine;
    engine.start();
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [runKey]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (paused) engine.pause();
    else engine.resume();
  }, [paused, runKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Juego ASTEROIDES"
      className="absolute inset-0 block h-full w-full"
    />
  );
}
