"use client";

import { useEffect, useRef } from "react";
import type { CreateGame, GameEngine, GameStats } from "@/lib/playable";

type Props = {
  create: CreateGame;
  /** Al cambiar, se destruye la instancia y la siguiente partida empieza de cero. */
  runKey: number;
  /** true mientras se juega; al pasar a false el juego se detiene. */
  running: boolean;
  onStats: (stats: GameStats) => void;
  onGameOver: (score: number) => void;
  /** aria-label del canvas. */
  label: string;
};

export function GameCanvas({
  create,
  runKey,
  running,
  onStats,
  onGameOver,
  label,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const startedRef = useRef(false);
  const onStatsRef = useRef(onStats);
  const onGameOverRef = useRef(onGameOver);

  useEffect(() => {
    onStatsRef.current = onStats;
    onGameOverRef.current = onGameOver;
  });

  // Crear la instancia; al limpiar se destruye (doble montaje en dev y Activity de Next).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    startedRef.current = false;
    const engine = create(canvas, {
      onStats: (s) => onStatsRef.current(s),
      onGameOver: (score) => onGameOverRef.current(score),
    });
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [create, runKey]);

  // La primera vez que `running` es true se empieza; después se pausa y se reanuda.
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (!running) {
      engine.pause();
    } else if (!startedRef.current) {
      startedRef.current = true;
      engine.start();
    } else {
      engine.resume();
    }
  }, [running, runKey]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={label}
      className="absolute inset-0 block h-full w-full"
    />
  );
}
