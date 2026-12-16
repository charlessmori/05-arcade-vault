// Motor del juego SERPENTINA. Sin dependencias de React: cada instancia lleva su propio
// estado, su bucle, su imagen y sus listeners, y `destroy()` lo deja todo limpio.

import type { GameCallbacks, GameEngine } from "@/lib/playable";
import {
  CELL,
  COLORS,
  COLS,
  DIRECTION_VECTORS,
  FRUIT_POINTS,
  FRUIT_SIZE,
  H,
  INITIAL_LENGTH,
  MAX_QUEUED_TURNS,
  OPPOSITE,
  ROWS,
  W,
  tickIntervalFor,
  type Cell,
  type Direction,
} from "./entities";
import { FRUIT_SPRITES, FRUITS_SRC, type FruitName } from "./sprites";

const KEY_DIRECTIONS: Record<string, Direction> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

const FRUIT_NAMES = Object.keys(FRUIT_SPRITES) as FruitName[];

/** Tope del dt entre fotogramas, en ms. */
const MAX_DT = 50;

type Fruit = Cell & { sprite: FruitName };

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

export function createSerpentinaGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // ── Estado ──────────────────────────────────────────────────────────────────
  /** Cuerpo de la serpiente: la cabeza va en la posición 0. */
  let snake: Cell[] = [];
  let direction: Direction = "right";
  let turnQueue: Direction[] = [];
  let fruit: Fruit = { x: 0, y: 0, sprite: FRUIT_NAMES[0] };
  let score = 0;
  let fruitsEaten = 0;
  let tickAccum = 0;
  let over = false;
  let started = false;

  /** Bucle y teclado activos solo mientras la partida corre (no en inicio ni en pausa). */
  let running = false;
  let raf: number | null = null;
  let lastTime: number | null = null;
  let destroyed = false;

  let lastScore: number | null = null;

  function emitStats() {
    if (lastScore === score) return;
    lastScore = score;
    callbacks.onStats({ score });
  }

  // ── Imagen de frutas (carga asíncrona con fallback) ─────────────────────────
  let image: HTMLImageElement | null = new Image();
  let imageFailed = false;
  image.onload = () => {
    if (!destroyed && started && !running) draw(); // repinta si está en pausa
  };
  image.onerror = () => {
    imageFailed = true;
    if (!destroyed && started && !running) draw();
  };
  image.src = FRUITS_SRC;

  function imageReady(img: HTMLImageElement | null): img is HTMLImageElement {
    return !!img && !imageFailed && img.complete && img.naturalWidth > 0;
  }

  // ── Reglas ──────────────────────────────────────────────────────────────────
  function placeFruit(): boolean {
    const occupied = new Set(snake.map((c) => c.y * COLS + c.x));
    const free: number[] = [];
    for (let i = 0; i < COLS * ROWS; i++) if (!occupied.has(i)) free.push(i);
    if (free.length === 0) return false;
    const idx = free[Math.floor(Math.random() * free.length)];
    fruit = {
      x: idx % COLS,
      y: Math.floor(idx / COLS),
      sprite: FRUIT_NAMES[Math.floor(Math.random() * FRUIT_NAMES.length)],
    };
    return true;
  }

  function endGame() {
    over = true;
    stopLoop();
    emitStats();
    callbacks.onGameOver(score);
  }

  function tick() {
    if (turnQueue.length) direction = turnQueue.shift()!;
    const v = DIRECTION_VECTORS[direction];
    const head = { x: snake[0].x + v.x, y: snake[0].y + v.y };
    const ate = head.x === fruit.x && head.y === fruit.y;

    // Si no come, la cola se libera en este mismo tick.
    const solid = ate ? snake : snake.slice(0, -1);
    const hitWall =
      head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS;
    if (hitWall || solid.some((c) => c.x === head.x && c.y === head.y)) {
      draw();
      endGame();
      return;
    }

    snake.unshift(head);
    if (!ate) {
      snake.pop();
      return;
    }
    fruitsEaten++;
    score += FRUIT_POINTS;
    if (!placeFruit()) {
      // Tablero lleno: no queda celda libre para la fruta.
      draw();
      endGame();
    }
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    if (!running || over || isTypingTarget(e.target)) return;
    const dir = KEY_DIRECTIONS[e.code];
    if (!dir) return;
    e.preventDefault(); // evita el scroll y activar botones con foco
    if (turnQueue.length >= MAX_QUEUED_TURNS) return;
    const last = turnQueue.length ? turnQueue[turnQueue.length - 1] : direction;
    if (dir === last || dir === OPPOSITE[last]) return;
    turnQueue.push(dir);
  }

  window.addEventListener("keydown", onKeyDown);

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  function drawGrid() {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(c * CELL + 0.5, 0);
      ctx.lineTo(c * CELL + 0.5, H);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(0, r * CELL + 0.5);
      ctx.lineTo(W, r * CELL + 0.5);
    }
    ctx.stroke();
  }

  function drawFruit() {
    const cx = fruit.x * CELL + CELL / 2;
    const cy = fruit.y * CELL + CELL / 2;
    if (imageReady(image)) {
      const s = FRUIT_SPRITES[fruit.sprite];
      const scale = Math.min(FRUIT_SIZE / s.w, FRUIT_SIZE / s.h);
      const dw = s.w * scale;
      const dh = s.h * scale;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        image,
        s.x,
        s.y,
        s.w,
        s.h,
        cx - dw / 2,
        cy - dh / 2,
        dw,
        dh,
      );
      return;
    }
    // Fallback: núcleo magenta neón.
    ctx.save();
    ctx.shadowColor = COLORS.core;
    ctx.shadowBlur = 12;
    ctx.fillStyle = COLORS.core;
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawSnake() {
    ctx.save();
    ctx.shadowColor = COLORS.glow;
    ctx.shadowBlur = 10;
    for (let i = snake.length - 1; i >= 0; i--) {
      const c = snake[i];
      ctx.fillStyle = i === 0 ? COLORS.head : COLORS.body;
      ctx.fillRect(c.x * CELL + 2, c.y * CELL + 2, CELL - 4, CELL - 4);
    }
    ctx.restore();

    // Ojos de la cabeza, según la dirección.
    const h = snake[0];
    const v = DIRECTION_VECTORS[direction];
    const cx = h.x * CELL + CELL / 2 + v.x * 8;
    const cy = h.y * CELL + CELL / 2 + v.y * 8;
    // Perpendicular a la dirección.
    const px = -v.y * 8;
    const py = v.x * 8;
    ctx.fillStyle = COLORS.eye;
    ctx.fillRect(cx + px - 3, cy + py - 3, 6, 6);
    ctx.fillRect(cx - px - 3, cy - py - 3, 6, 6);
  }

  function draw() {
    ctx.fillStyle = COLORS.background;
    ctx.fillRect(0, 0, W, H);
    drawGrid();
    drawFruit();
    drawSnake();
  }

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function frame(ts: number) {
    raf = null;
    if (!running) return;
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;
    tickAccum += dt;
    const interval = tickIntervalFor(fruitsEaten);
    if (tickAccum >= interval) {
      tickAccum -= interval; // máximo un tick por fotograma
      tick();
      emitStats();
    }
    if (over) return;
    draw();
    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (destroyed || over || !started) return;
    running = true;
    lastTime = null; // sin salto de tiempo tras una pausa; el acumulador se conserva
    if (raf === null) raf = requestAnimationFrame(frame);
  }

  function stopLoop() {
    running = false;
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
  }

  function initGame() {
    const row = Math.floor(ROWS / 2);
    const headX = Math.floor(COLS / 2);
    snake = Array.from({ length: INITIAL_LENGTH }, (_, i) => ({
      x: headX - i,
      y: row,
    }));
    direction = "right";
    turnQueue = [];
    score = 0;
    fruitsEaten = 0;
    tickAccum = 0;
    over = false;
    placeFruit();
  }

  // Pantalla en negro hasta que empiece la partida.
  ctx.fillStyle = COLORS.background;
  ctx.fillRect(0, 0, W, H);

  return {
    start() {
      if (destroyed) return;
      stopLoop();
      initGame();
      started = true;
      lastScore = null;
      emitStats();
      draw();
      startLoop();
    },
    pause() {
      stopLoop();
      turnQueue = [];
    },
    resume() {
      startLoop();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      window.removeEventListener("keydown", onKeyDown);
      if (image) {
        image.onload = null;
        image.onerror = null;
        image = null;
      }
    },
  };
}
