// Motor del juego CAÍDA. Sin dependencias de React: cada instancia lleva su propio
// estado, su bucle y sus listeners, y `destroy()` lo deja todo limpio.

import type { GameCallbacks, GameEngine } from "@/lib/playable";
import {
  BLOCK,
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  COLORS,
  COLS,
  H,
  LINE_SCORES,
  NEXT_SIZE,
  NEXT_X,
  NEXT_Y,
  ROWS,
  W,
  createBoard,
  dropIntervalFor,
  levelFor,
  randomPiece,
  rotateCW,
  type Matrix,
  type Piece,
} from "./entities";

const GAME_KEYS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "KeyX",
  "Space",
]);

/** Intentos de desplazamiento al rotar pegado a una pared o a la pila. */
const KICKS = [0, -1, 1, -2, 2];
/** Tope del dt entre fotogramas, en ms. */
const MAX_DT = 50;

const GRID_LINE = "rgba(255, 255, 255, 0.06)";
const FRAME_LINE = "rgba(0, 245, 255, 0.45)";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

export function createCaidaGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // ── Estado ──────────────────────────────────────────────────────────────────
  let board: Matrix = createBoard();
  let current: Piece = randomPiece();
  let next: Piece = randomPiece();
  let score = 0;
  let lines = 0;
  let level = 1;
  let dropInterval = dropIntervalFor(1);
  let dropAccum = 0;
  let over = false;
  let started = false;

  /** Bucle y teclado activos solo mientras la partida corre (no en inicio ni en pausa). */
  let running = false;
  let raf: number | null = null;
  let lastTime: number | null = null;
  let destroyed = false;

  let lastStats: { score: number; level: number } | null = null;

  function emitStats() {
    if (lastStats && lastStats.score === score && lastStats.level === level) {
      return;
    }
    lastStats = { score, level };
    callbacks.onStats({ ...lastStats });
  }

  // ── Reglas ──────────────────────────────────────────────────────────────────
  function collide(shape: Matrix, ox: number, oy: number) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = ox + c;
        const ny = oy + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function tryRotate() {
    const rotated = rotateCW(current.shape);
    for (const kick of KICKS) {
      if (!collide(rotated, current.x + kick, current.y)) {
        current.shape = rotated;
        current.x += kick;
        return;
      }
    }
  }

  function merge() {
    for (let r = 0; r < current.shape.length; r++)
      for (let c = 0; c < current.shape[r].length; c++)
        if (current.shape[r][c])
          board[current.y + r][current.x + c] = current.shape[r][c];
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every((v) => v !== 0)) {
        board.splice(r, 1);
        board.unshift(new Array<number>(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      lines += cleared;
      score += (LINE_SCORES[cleared] ?? 0) * level;
      level = levelFor(lines);
      dropInterval = dropIntervalFor(level);
    }
  }

  function ghostY() {
    let gy = current.y;
    while (!collide(current.shape, current.x, gy + 1)) gy++;
    return gy;
  }

  function endGame() {
    over = true;
    stopLoop();
    emitStats();
    callbacks.onGameOver(score);
  }

  function spawn() {
    current = next;
    next = randomPiece();
    if (collide(current.shape, current.x, current.y)) endGame();
  }

  function lockPiece() {
    merge();
    clearLines();
    spawn();
  }

  function hardDrop() {
    const gy = ghostY();
    score += (gy - current.y) * 2;
    current.y = gy;
    lockPiece();
  }

  function softDrop() {
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      score += 1;
    } else {
      lockPiece();
    }
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    if (!running || over || isTypingTarget(e.target)) return;
    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault(); // evita el scroll y activar botones con foco
    switch (e.code) {
      case "ArrowLeft":
        if (!collide(current.shape, current.x - 1, current.y)) current.x--;
        break;
      case "ArrowRight":
        if (!collide(current.shape, current.x + 1, current.y)) current.x++;
        break;
      case "ArrowDown":
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        tryRotate();
        break;
      case "Space":
        // Un Espacio mantenido (el que empezó la partida) no encadena caídas.
        if (!e.repeat) hardDrop();
        break;
    }
    emitStats();
    if (!over) draw();
  }

  window.addEventListener("keydown", onKeyDown);

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  function drawBlock(
    x: number,
    y: number,
    type: number,
    size: number,
    alpha = 1,
  ) {
    const color = COLORS[type];
    if (!color) return;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fillRect(x + 1, y + 1, size - 2, 4);
    ctx.globalAlpha = 1;
  }

  function drawShape(shape: Matrix, ox: number, oy: number, alpha = 1) {
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c])
          drawBlock(
            BOARD_X + (ox + c) * BLOCK,
            BOARD_Y + (oy + r) * BLOCK,
            shape[r][c],
            BLOCK,
            alpha,
          );
  }

  function drawNext() {
    ctx.strokeStyle = FRAME_LINE;
    ctx.lineWidth = 1;
    ctx.strokeRect(NEXT_X + 0.5, NEXT_Y + 0.5, NEXT_SIZE - 1, NEXT_SIZE - 1);
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.font = "12px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("SIGUIENTE", NEXT_X + NEXT_SIZE / 2, NEXT_Y + 22);

    const shape = next.shape;
    const w = shape[0].length * BLOCK;
    const h = shape.length * BLOCK;
    const ox = NEXT_X + (NEXT_SIZE - w) / 2;
    const oy = NEXT_Y + 30 + (NEXT_SIZE - 30 - h) / 2;
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++)
        if (shape[r][c])
          drawBlock(ox + c * BLOCK, oy + r * BLOCK, shape[r][c], BLOCK);
  }

  function draw() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);

    // Tablero y rejilla.
    ctx.fillStyle = "rgba(255, 0, 110, 0.05)";
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    ctx.strokeStyle = GRID_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(BOARD_X + c * BLOCK + 0.5, BOARD_Y);
      ctx.lineTo(BOARD_X + c * BLOCK + 0.5, BOARD_Y + BOARD_H);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(BOARD_X, BOARD_Y + r * BLOCK + 0.5);
      ctx.lineTo(BOARD_X + BOARD_W, BOARD_Y + r * BLOCK + 0.5);
    }
    ctx.stroke();
    ctx.strokeStyle = FRAME_LINE;
    ctx.strokeRect(BOARD_X - 0.5, BOARD_Y - 0.5, BOARD_W + 1, BOARD_H + 1);

    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (board[r][c])
          drawBlock(
            BOARD_X + c * BLOCK,
            BOARD_Y + r * BLOCK,
            board[r][c],
            BLOCK,
          );

    drawShape(current.shape, current.x, ghostY(), 0.2); // fantasma
    drawShape(current.shape, current.x, current.y);
    drawNext();
  }

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function frame(ts: number) {
    raf = null;
    if (!running) return;
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT);
    lastTime = ts;
    dropAccum += dt;
    if (dropAccum >= dropInterval) {
      dropAccum = 0;
      if (!collide(current.shape, current.x, current.y + 1)) current.y++;
      else lockPiece();
      emitStats();
    }
    if (over) return;
    draw();
    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (destroyed || over || !started) return;
    running = true;
    lastTime = null; // sin salto de tiempo tras una pausa
    if (raf === null) raf = requestAnimationFrame(frame);
  }

  function stopLoop() {
    running = false;
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
  }

  function initGame() {
    board = createBoard();
    score = 0;
    lines = 0;
    level = 1;
    dropInterval = dropIntervalFor(1);
    dropAccum = 0;
    over = false;
    current = randomPiece();
    next = randomPiece();
  }

  // Pantalla en negro hasta que empiece la partida.
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);

  return {
    start() {
      if (destroyed) return;
      stopLoop();
      initGame();
      started = true;
      lastStats = null;
      emitStats();
      draw();
      startLoop();
    },
    pause() {
      stopLoop();
    },
    resume() {
      startLoop();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopLoop();
      window.removeEventListener("keydown", onKeyDown);
    },
  };
}
