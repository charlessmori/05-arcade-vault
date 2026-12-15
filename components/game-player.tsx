"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { GameCanvas } from "@/components/game-canvas";
import { PLAYABLE } from "@/components/playable-games";
import { useSession } from "@/components/session-provider";
import type { Game } from "@/lib/games";
import type { GameStats } from "@/lib/playable";
import { createClient } from "@/lib/supabase/client";

const LIVES = 3;

type Phase = "ready" | "playing" | "paused" | "over";
type SaveState = "idle" | "saving" | "saved" | "error";

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-6 items-center justify-center rounded-sm border border-white/30 bg-white/5 px-1.5 py-0.5 text-(--ink)">
      {children}
    </kbd>
  );
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

export function GamePlayer({ game }: { game: Game }) {
  const { user } = useSession();
  const router = useRouter();
  // Solo los juegos del registro son jugables; el resto mantiene la puntuación simulada, sin pantalla de inicio.
  const playable = PLAYABLE[game.id];
  const real = !!playable;
  const initialPhase: Phase = real ? "ready" : "playing";
  const [phase, setPhase] = useState<Phase>(initialPhase);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(LIVES);
  const [realLevel, setRealLevel] = useState(1);
  const [runKey, setRunKey] = useState(0);
  // null = aún no editado: se usa el usuario de la sesión (o INVITADO).
  const [editedName, setEditedName] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  // Partida en curso: descarta la respuesta de un guardado si ya se empezó otra.
  const runRef = useRef(0);

  const name = editedName ?? user?.name ?? "INVITADO";
  const level = real ? realLevel : 1 + Math.floor(score / 2500);
  const paused = phase === "paused";
  const over = phase === "over";

  // Con cacheComponents Next oculta la página en vez de desmontarla (Activity): al
  // ocultarse se limpia el efecto y la partida vuelve a la pantalla de inicio.
  useLayoutEffect(() => {
    return () => {
      setPhase(initialPhase);
      setScore(0);
      setLives(LIVES);
      setRealLevel(1);
      runRef.current += 1;
      setSaveState("idle");
    };
  }, [initialPhase]);

  // Puntuación simulada (resto de juegos).
  useEffect(() => {
    if (real || phase !== "playing") return;
    const t = setInterval(
      () => setScore((s) => s + Math.floor(10 + Math.random() * 90)),
      220,
    );
    return () => clearInterval(t);
  }, [real, phase]);

  // Teclado del reproductor: Espacio empieza, P pausa y reanuda.
  useEffect(() => {
    if (!real) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isTypingTarget(e.target)) return;
      if (e.code === "Space" && phase === "ready") {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur();
        setPhase("playing");
      } else if (e.code === "KeyP") {
        if (phase === "playing") setPhase("paused");
        else if (phase === "paused") setPhase("playing");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [real, phase]);

  // Pausa automática al ocultar la pestaña o perder el foco la ventana; no se reanuda sola.
  useEffect(() => {
    if (!real) return;
    const autoPause = () => setPhase((p) => (p === "playing" ? "paused" : p));
    const onVisibility = () => {
      if (document.hidden) autoPause();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", autoPause);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", autoPause);
    };
  }, [real]);

  const handleStats = (s: GameStats) => {
    setScore(s.score);
    setLives(s.lives ?? LIVES);
    setRealLevel(s.level ?? 1);
  };

  // JUGAR DE NUEVO arranca directamente, sin volver a la pantalla de inicio.
  const restart = () => {
    setScore(0);
    setLives(LIVES);
    setRealLevel(1);
    setRunKey((k) => k + 1);
    setPhase("playing");
    runRef.current += 1;
    setSaveState("idle");
  };

  const save = async () => {
    if (saveState === "saving" || saveState === "saved") return;
    const run = runRef.current;
    setSaveState("saving");
    const { error } = await createClient()
      .from("scores")
      .insert({ game_id: game.id, name: name.trim() || "INVITADO", score });
    if (run !== runRef.current) return;
    if (error) {
      setSaveState("error");
      return;
    }
    setSaveState("saved");
    // Actualiza el salón y el detalle ya cargados en la caché del router.
    router.refresh();
  };

  const btnOff = "disabled:pointer-events-none disabled:opacity-40";

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v text-(--ink)">{name}</div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{score.toLocaleString("es-ES")}</div>
          </div>
          {(!playable || playable.hud.lives) && (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">
                {lives > 0 ? "♥ ".repeat(lives).trim() : "—"}
              </div>
            </div>
          )}
          {(!playable || playable.hud.level) && (
            <div className="hud-stat level">
              <div className="l">Nivel</div>
              <div className="v">{String(level).padStart(2, "0")}</div>
            </div>
          )}
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className={`btn yellow ${btnOff}`}
            disabled={phase === "ready" || over}
            onClick={(e) => {
              e.currentTarget.blur(); // Espacio no debe volver a activar el botón
              setPhase((p) => (p === "playing" ? "paused" : "playing"));
            }}
          >
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className={`btn magenta ${btnOff}`}
            disabled={phase === "ready"}
            onClick={(e) => {
              e.currentTarget.blur();
              setPhase("over");
            }}
          >
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {playable ? (
            <GameCanvas
              create={playable.create}
              label={`Juego ${game.title}`}
              runKey={runKey}
              running={phase === "playing"}
              onStats={handleStats}
              onGameOver={() => setPhase("over")}
            />
          ) : (
            <div className="game-arena">
              <div className="grid-floor"></div>
              <div className="enemy e1"></div>
              <div className="enemy e2"></div>
              <div className="enemy e3"></div>
              <div className="player-ship"></div>
            </div>
          )}
          {phase === "ready" && (
            <div className="crt-content z-5 bg-black/85">
              <div className="flex flex-col items-center gap-4 px-4 sm:gap-6">
                <div className="pixel neon-cyan text-[16px] sm:text-[22px]">
                  {game.title}
                </div>
                <dl className="mono grid grid-cols-[auto_auto] items-center gap-x-4 gap-y-1.5 text-left text-[10px] text-(--ink-dim) sm:gap-x-6 sm:gap-y-2.5 sm:text-[12px]">
                  {playable?.controls.map((c) => (
                    <Fragment key={`${c.keys.join("+")}:${c.action}`}>
                      <dt className="flex gap-1">
                        {c.keys.map((k) => (
                          <Key key={k}>{k}</Key>
                        ))}
                      </dt>
                      <dd>{c.action}</dd>
                    </Fragment>
                  ))}
                </dl>
                <div className="pixel neon-yellow text-[10px] motion-safe:animate-pulse sm:text-[12px]">
                  PULSA ESPACIO PARA EMPEZAR
                </div>
              </div>
            </div>
          )}
          {paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-(--ink-dim)">
                  {real
                    ? "PULSA P O REANUDAR PARA CONTINUAR"
                    : "PULSA REANUDAR PARA CONTINUAR"}
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {real && (
        <p
          role="note"
          className="mono mt-4 hidden rounded-sm border border-(--magenta) bg-black/40 px-4 py-3 text-center text-[12px] text-(--ink-dim) [@media(hover:none)_and_(pointer:coarse)]:block"
        >
          {game.title} se juega con teclado. Ábrelo en un ordenador para jugar.
        </p>
      )}

      {over && (
        <div className="modal-bd">
          <div className="modal">
            <h2>FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{score.toLocaleString("es-ES")}</div>
            {real && saveState !== "saved" && (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) =>
                    setEditedName(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="TUS INICIALES"
                />
                <button
                  type="button"
                  className={"btn yellow " + btnOff}
                  disabled={saveState === "saving"}
                  onClick={save}
                >
                  {saveState === "saving"
                    ? "GUARDANDO…"
                    : saveState === "error"
                      ? "REINTENTAR"
                      : "GUARDAR PUNTUACIÓN"}
                </button>
              </div>
            )}
            {real && saveState === "error" && (
              <div className="toast-error" role="alert">
                ▸ NO SE PUDO GUARDAR. COMPRUEBA TU CONEXIÓN E INTÉNTALO DE
                NUEVO.
              </div>
            )}
            {real && saveState === "saved" && (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
