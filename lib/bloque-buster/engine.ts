// Motor del juego BLOQUE BUSTER. Sin dependencias de React: cada instancia lleva su
// propio estado, su bucle y sus listeners, y `destroy()` lo deja todo limpio.

import type { GameCallbacks, GameEngine } from "@/lib/playable";
import {
  BACKGROUND,
  BALL_COLOR,
  BALL_SIZE,
  BASE_BALL_VX,
  BASE_BALL_VY,
  BLOCKS_ORIGIN_X,
  BLOCKS_ORIGIN_Y,
  BLOCK_H,
  BLOCK_POINTS,
  BLOCK_W,
  BRICK_COLORS,
  EXPLOSION_DURATION,
  EXPLOSION_PHASES,
  H,
  INITIAL_LIVES,
  LAST_LEVEL,
  PADDLE_COLOR,
  PADDLE_H,
  PADDLE_SPEED,
  PADDLE_W,
  PADDLE_Y,
  W,
  buildLevels,
  type BrickColor,
} from "./entities";

const GAME_KEYS = new Set(["ArrowLeft", "ArrowRight"]);

/** Tope del dt entre fotogramas, en ms. */
const MAX_DT = 50;

type Block = {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BrickColor;
  alive: boolean;
};

type Explosion = {
  x: number;
  y: number;
  w: number;
  h: number;
  color: BrickColor;
  /** Ms transcurridos desde que se rompió el bloque. */
  elapsed: number;
};

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

export function createBloqueBusterGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine {
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const levels = buildLevels();

  // ── Estado ──────────────────────────────────────────────────────────────────
  const paddle = {
    x: (W - PADDLE_W) / 2,
    y: PADDLE_Y,
    w: PADDLE_W,
    h: PADDLE_H,
  };
  const ball = {
    x: 0,
    y: 0,
    w: BALL_SIZE,
    h: BALL_SIZE,
    vx: BASE_BALL_VX,
    vy: BASE_BALL_VY,
  };
  let blocks: Block[] = [];
  let explosions: Explosion[] = [];
  let score = 0;
  let lives = INITIAL_LIVES;
  let level = 1;
  let over = false;
  let started = false;
  const keys = { ArrowLeft: false, ArrowRight: false };

  /** Bucle, teclado y ratón activos solo mientras la partida corre (no en inicio ni en pausa). */
  let running = false;
  let raf: number | null = null;
  let lastTime: number | null = null;
  let destroyed = false;

  let lastStats: { score: number; lives: number; level: number } | null = null;

  function emitStats() {
    if (
      lastStats &&
      lastStats.score === score &&
      lastStats.lives === lives &&
      lastStats.level === level
    ) {
      return;
    }
    lastStats = { score, lives, level };
    callbacks.onStats({ ...lastStats });
  }

  // ── Reglas ──────────────────────────────────────────────────────────────────
  /** Pelota sobre la paleta, con la velocidad del nivel actual. */
  function initBall() {
    const speed = levels[level - 1].speed;
    ball.x = paddle.x + (paddle.w - ball.w) / 2;
    ball.y = paddle.y - ball.h;
    ball.vx = BASE_BALL_VX * speed;
    ball.vy = BASE_BALL_VY * speed;
  }

  function loadLevel(n: number) {
    level = n;
    blocks = levels[n - 1].blocks.map((b) => ({
      x: BLOCKS_ORIGIN_X + b.col * BLOCK_W,
      y: BLOCKS_ORIGIN_Y + b.row * BLOCK_H,
      w: BLOCK_W,
      h: BLOCK_H,
      color: b.color,
      alive: true,
    }));
    explosions = [];
    initBall();
  }

  function collideAABB(block: Block) {
    return (
      ball.x < block.x + block.w &&
      ball.x + ball.w > block.x &&
      ball.y < block.y + block.h &&
      ball.y + ball.h > block.y
    );
  }

  function endGame() {
    over = true;
    stopLoop();
    emitStats();
    callbacks.onGameOver(score);
  }

  /** `dt` en segundos. */
  function update(dt: number) {
    // Paleta
    if (keys.ArrowLeft) paddle.x = Math.max(0, paddle.x - PADDLE_SPEED * dt);
    if (keys.ArrowRight)
      paddle.x = Math.min(W - paddle.w, paddle.x + PADDLE_SPEED * dt);

    // Pelota
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Rebotes en paredes laterales y techo
    if (ball.x <= 0) {
      ball.x = 0;
      ball.vx = Math.abs(ball.vx);
    }
    if (ball.x + ball.w >= W) {
      ball.x = W - ball.w;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y <= 0) {
      ball.y = 0;
      ball.vy = Math.abs(ball.vy);
    }

    // Rebote en la paleta
    if (
      ball.vy > 0 &&
      ball.x + ball.w > paddle.x &&
      ball.x < paddle.x + paddle.w &&
      ball.y + ball.h >= paddle.y &&
      ball.y + ball.h <= paddle.y + paddle.h + 8
    ) {
      ball.y = paddle.y - ball.h;
      ball.vy = -Math.abs(ball.vy);
    }

    // Colisión con bloques: uno por fotograma, como el original.
    for (const block of blocks) {
      if (!block.alive) continue;
      if (!collideAABB(block)) continue;
      block.alive = false;
      explosions.push({
        x: block.x,
        y: block.y,
        w: block.w,
        h: block.h,
        color: block.color,
        elapsed: 0,
      });
      score += BLOCK_POINTS * level;
      ball.vy = -ball.vy;
      if (blocks.every((b) => !b.alive)) {
        if (level < LAST_LEVEL) {
          loadLevel(level + 1);
        } else {
          endGame();
          return;
        }
      }
      break;
    }

    // Explosiones
    for (const exp of explosions) exp.elapsed += dt * 1000;
    explosions = explosions.filter((exp) => exp.elapsed < EXPLOSION_DURATION);

    // Pelota perdida
    if (ball.y > H) {
      lives--;
      if (lives <= 0) {
        lives = 0;
        endGame();
      } else {
        initBall();
      }
    }
  }

  // ── Input ───────────────────────────────────────────────────────────────────
  function onKeyDown(e: KeyboardEvent) {
    if (!running || over || isTypingTarget(e.target)) return;
    if (!GAME_KEYS.has(e.code)) return;
    e.preventDefault(); // evita el scroll y activar botones con foco
    keys[e.code as keyof typeof keys] = true;
  }

  function onKeyUp(e: KeyboardEvent) {
    if (!GAME_KEYS.has(e.code)) return;
    keys[e.code as keyof typeof keys] = false;
  }

  function onMouseMove(e: MouseEvent) {
    if (!running || over) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const mouseX = ((e.clientX - rect.left) * W) / rect.width;
    paddle.x = Math.max(0, Math.min(W - paddle.w, mouseX - paddle.w / 2));
  }

  function clearKeys() {
    keys.ArrowLeft = false;
    keys.ArrowRight = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("mousemove", onMouseMove);

  // ── Dibujo ──────────────────────────────────────────────────────────────────
  function drawBlock(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
  ) {
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.fillRect(x + 1, y + 1, w - 2, 3);
  }

  /** Explosión de 4 fases: destello, y después un marco que se abre con esquirlas. */
  function drawExplosion(exp: Explosion) {
    const phase = Math.min(
      Math.floor((exp.elapsed / EXPLOSION_DURATION) * EXPLOSION_PHASES),
      EXPLOSION_PHASES - 1,
    );
    const color = BRICK_COLORS[exp.color];
    const grow = phase * 3;
    ctx.globalAlpha = 1 - phase * 0.22;
    if (phase === 0) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(exp.x + 1, exp.y + 1, exp.w - 2, exp.h - 2);
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(
        exp.x - grow,
        exp.y - grow,
        exp.w + grow * 2,
        exp.h + grow * 2,
      );
      const s = 7 - phase;
      const d = phase * 5;
      ctx.fillStyle = color;
      ctx.fillRect(exp.x - d, exp.y - d, s, s);
      ctx.fillRect(exp.x + exp.w + d - s, exp.y - d, s, s);
      ctx.fillRect(exp.x - d, exp.y + exp.h + d - s, s, s);
      ctx.fillRect(exp.x + exp.w + d - s, exp.y + exp.h + d - s, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, W, H);

    for (const block of blocks)
      if (block.alive)
        drawBlock(
          block.x,
          block.y,
          block.w,
          block.h,
          BRICK_COLORS[block.color],
        );

    for (const exp of explosions) drawExplosion(exp);

    // Paleta
    ctx.shadowColor = PADDLE_COLOR;
    ctx.shadowBlur = 12;
    ctx.fillStyle = PADDLE_COLOR;
    ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.fillRect(paddle.x, paddle.y, paddle.w, 3);

    // Pelota
    ctx.shadowColor = PADDLE_COLOR;
    ctx.shadowBlur = 14;
    ctx.fillStyle = BALL_COLOR;
    ctx.beginPath();
    ctx.arc(
      ball.x + ball.w / 2,
      ball.y + ball.h / 2,
      ball.w / 2,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // ── Bucle ───────────────────────────────────────────────────────────────────
  function frame(ts: number) {
    raf = null;
    if (!running) return;
    const dt = lastTime === null ? 0 : Math.min(ts - lastTime, MAX_DT) / 1000;
    lastTime = ts;
    update(dt);
    emitStats();
    draw();
    if (over) return;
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
    clearKeys();
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
  }

  function initGame() {
    score = 0;
    lives = INITIAL_LIVES;
    over = false;
    paddle.x = (W - paddle.w) / 2;
    clearKeys();
    loadLevel(1);
  }

  // Pantalla en negro hasta que empiece la partida.
  ctx.fillStyle = BACKGROUND;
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
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("mousemove", onMouseMove);
    },
  };
}
