# Contrato técnico de un juego en Arcade Vault

Destilado de SPEC 05 (juego ASTEROIDES) y SPEC 06 (leaderboard en Supabase) y del código actual. Toda spec de juego debe respetarlo. Modelo de referencia: `lib/asteroids/engine.ts`, `lib/asteroids/entities.ts`, `components/asteroids-game.tsx` y `components/game-player.tsx`.

## 1. Tipos compartidos — `lib/playable.ts` (importable desde el cliente)

```ts
export type GameStats = { score: number; lives?: number; level?: number };

export type GameCallbacks = {
  onStats: (stats: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: (score: number) => void; // una vez por partida
};

export type GameEngine = {
  start: () => void; // partida nueva desde cero; sirve también para reiniciar
  pause: () => void;
  resume: () => void;
  destroy: () => void; // cancela el bucle y quita los listeners
};

export type CreateGame = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameEngine;
```

## 2. Motor — `lib/<id>/engine.ts` (+ `entities.ts` si hace falta)

Sin dependencias de React. Cada instancia lleva su propio estado, bucle y listeners.

- Sin variables globales de módulo. Nada de buscar el canvas por `id`: recibe el `canvas`.
- Resolución lógica fija (se asigna a `canvas.width/height`); el canvas se escala por CSS al 100 % de `.crt-screen` (4:3). El tamaño lógico respeta 4:3 (p. ej. 800×600).
- El canvas **solo dibuja la acción**. Sin marcador, vidas, nivel, texto GAME OVER ni reinicio con tecla; eso lo hace la plataforma (HUD y modal). Se permite un indicador propio de la mecánica (p. ej. el contador del disparo triple).
- `onStats` solo al cambiar un valor (comparar con el último emitido). `onGameOver` una sola vez por partida.
- Teclado: listeners en `window` activos **solo** con `running` (no en inicio ni en pausa). `preventDefault` en las teclas de juego (flechas, Espacio…) para evitar el scroll y activar botones con foco. Ignorar eventos cuyo objetivo sea `INPUT`, `TEXTAREA`, `SELECT` o `contentEditable` (campo de iniciales del modal).
- `pause()` vacía el estado del teclado (sin teclas atascadas). `resume()` reinicia la marca de tiempo del bucle (sin salto de dt). dt limitado (p. ej. 50 ms).
- `start()` hace `stopLoop`, reinicia todo el estado, emite stats iniciales y arranca el bucle.
- `destroy()` cancela el `requestAnimationFrame` y quita todos los listeners. Debe ser idempotente.
- Pantalla en negro (o fondo del juego) hasta que empiece la partida.
- Si el original usa sonido, sprites o niveles externos: fuera de alcance salvo decisión explícita; assets en `public/games/<id>/`.

## 3. Componente genérico — `components/game-canvas.tsx`

Generalización de `components/asteroids-game.tsx`. Props: `create: CreateGame`, `runKey`, `running`, `onStats`, `onGameOver`, `label` (aria-label).

- Callbacks guardados en refs actualizados en un efecto.
- Efecto que crea la instancia con `[runKey]` y la destruye al limpiar (doble montaje en dev y `<Activity>` de Next con `cacheComponents`).
- Efecto de `running`: la primera vez que es `true` → `start()`; después, `pause()`/`resume()`.
- `<canvas className="absolute inset-0 block h-full w-full">`.

## 4. Registro — `components/playable-games.ts`

```ts
export const PLAYABLE: Record<string, {
  create: CreateGame;
  controls: { keys: string[]; action: string }[]; // pantalla de inicio
  hud: { lives: boolean; level: boolean };         // qué stats muestra el HUD
}> = { asteroides: { ... }, "<id>": { ... } };
```

Es un archivo cliente (importa los motores). Un juego nuevo añade una entrada; no se tocan condiciones por `id` en el reproductor.

## 5. Reproductor — `components/game-player.tsx`

`const playable = PLAYABLE[game.id]; const real = !!playable;`. Los juegos sin entrada mantienen el reproductor simulado.

Se conserva el comportamiento de ASTEROIDES:

- Fases `"ready" | "playing" | "paused" | "over"`. En `ready`, nada se mueve y PAUSA y FIN están desactivados; Espacio empieza.
- P pausa/reanuda (ignorando campos de texto). Pausa automática por `visibilitychange` y `blur`, sin reanudar sola.
- Botones PAUSA y FIN llaman a `blur()` tras el clic.
- `useLayoutEffect` de limpieza que devuelve la fase a `ready` y resetea stats al ocultarse la página por `<Activity>`.
- HUD: jugador, puntuación y, según `playable.hud`, vidas y nivel.
- Pantalla de inicio con los controles del registro (`<Key>`), tipografía `.pixel`/`.mono` y neón de la plataforma.
- Aviso de teclado para `(hover: none) and (pointer: coarse)`.
- JUGAR DE NUEVO: `runKey + 1`, stats a cero, fase `playing`, `runRef + 1`, `saveState = "idle"`.
- Guardado: `createClient().from("scores").insert({ game_id, name: name.trim() || "INVITADO", score })`, estados `idle|saving|saved|error`, `runRef` para descartar respuestas de partidas anteriores, `router.refresh()` al guardar, botón REINTENTAR y `.toast-error`/`.toast-saved`.

### Paso 0 — solo si el registro aún no existe

1. Crear `lib/playable.ts`, `components/game-canvas.tsx` y `components/playable-games.ts`.
2. Migrar ASTEROIDES: sus tipos `AsteroidsStats`/`AsteroidsGame` pasan a los compartidos (`lives` y `level` siempre presentes), eliminar `components/asteroids-game.tsx` y la condición `game.id === "asteroides"` en `game-player.tsx`.
3. Criterio: ASTEROIDES se comporta **idéntico** (todos los criterios de SPEC 05 siguen pasando).

## 6. Base de datos (Supabase, vía MCP `apply_migration`)

Sin archivos SQL en el repositorio; el historial queda en `list_migrations`. No usar `service_role` en la app.

- **Fila nueva en `games`:** `insert` con los campos `id, title, short, long, cat, cover, color, best, plays, sort_order`. `sort_order` es `unique`: si el juego va en medio, desplazar las filas existentes con cuidado (una migración que respete la restricción). Constraints: `cat` ∈ ARCADE/PUZZLE/SHOOTER/VERSUS; `color` ∈ cyan/magenta/yellow/green.
- **Mock convertido:** sin cambios de esquema; solo se ajustan textos si se acordó. El resto del catálogo no cambia.
- **Semilla de `scores`:** 12 filas del juego (nombres de `PLAYERS` en `lib/scores.ts`, fechas de 2026, `name` 1–10 caracteres, `score` 0–9 999 999). La más alta = `games.best`.
- **Verificación:** `execute_sql` (12 filas del juego, `max(score) = best`), `get_advisors` (security) sin tablas sin RLS ni políticas de UPDATE/DELETE.
- Las tablas ya tienen RLS; no se tocan las políticas.

## 7. Portada y catálogo

- Clase `.cover-<id>` en `app/globals.css`, junto a `.cover-asteroides`, diseñada con `/frontend-design` (estilo del juego original).
- Las páginas leen de `getGames()`/`getGame()` (`lib/catalog.ts`, `"use cache"`, `cacheLife("hours")`); `proxy.ts` valida ids contra `games` con caché en memoria de 5 minutos. Tras la migración, reiniciar `next dev` o esperar para que el id nuevo no devuelva 404.
- No se modifican rutas: `/juegos/<id>` y `/juegos/<id>/jugar` ya funcionan por id.

## 8. Fuera de alcance por defecto

Sonido, controles táctiles, anti-trampas, realtime, `best`/`plays` calculados, autenticación, tests automatizados y cambios en `references/`. Cada uno, si se hace, va en su propia spec.
