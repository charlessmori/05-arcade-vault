# SPEC 07 — Juego CAÍDA jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06
> **Date:** 2026-12-15
> **Objective:** Portar `references/started-games/03-tetris` como el juego CAÍDA, jugable en `/juegos/caida/jugar` con HUD (puntuación y nivel), modal de fin y puntuaciones en Supabase, e introducir el registro genérico de juegos jugables.

---

## Por qué existe este spec

CAÍDA es hoy un mock del catálogo (PUZZLE, magenta, `sort_order = 3`) con reproductor simulado. El original (`03-tetris`) es un script global (`game.js`) que busca dos canvas por `id` (`board` y `next-canvas`), escribe en el DOM (`#score`, `#lines`, `#level`, overlay de PAUSA y GAME OVER), registra un `keydown` en `document` que no se quita, mantiene todo el estado en variables globales de módulo, cambia el tema claro/oscuro con `localStorage` y reinicia con un botón del DOM. Para vivir en React tiene que poder crearse, pausarse, reiniciarse y destruirse, y debe dibujar solo la acción.

Además, SPEC 05 resolvió el reproductor con una condición `game.id === "asteroides"`, algo que ya no escala con un segundo juego. Este spec introduce el **registro genérico** (paso 0 del contrato) y migra ASTEROIDES a él sin cambiar su comportamiento.

---

## Scope

**In:**

- Conversión del mock `caida` en jugable. Sin fila nueva: se conservan `id`, `sort_order`, `title`, `short`, `long`, `cat`, `color`, `best` y `plays`.
- Portada nueva `cover-caida` en CSS, con `/frontend-design`; la fila `caida` pasa de `cover-tetro` a `cover-caida`.
- Registro genérico: `lib/playable.ts`, `components/game-canvas.tsx`, `components/playable-games.ts`; migración de ASTEROIDES y eliminación de `components/asteroids-game.tsx` y de la condición `game.id === "asteroides"`.
- Port a TypeScript en `lib/caida/` sin dependencias de React.
- Jugabilidad del original: las 8 piezas (I, O, T, S, Z, J, L y la **N «tuerca»** 3×3), rotación horaria con wall kicks `[0, -1, 1, -2, 2]`, pieza fantasma, siguiente pieza, soft drop (+1 por fila), hard drop (+2 por celda), líneas 100/300/500/800 × nivel, nivel cada 10 líneas, velocidad `max(100, 1000 − (nivel − 1) × 90)` ms.
- Fin de partida: la pieza nueva colisiona al aparecer.
- Aspecto con la paleta neón de la plataforma sobre fondo negro, resolución lógica 800×600.
- HUD de la plataforma: puntuación y nivel (sin vidas).
- En el canvas: tablero, rejilla, pieza actual, fantasma y recuadro «SIGUIENTE» (indicador propio de la mecánica).
- Entrada en el registro con controles y HUD.
- Guardado de la puntuación desde el modal FIN DEL JUEGO (ya implementado en el reproductor).
- Aviso de teclado en dispositivos táctiles.

**Out of scope (para futuras specs):**

- Sonido y assets externos (el original no tiene ninguno).
- Controles táctiles.
- Tema claro/oscuro del original y la clave `tetris-theme` de `localStorage`.
- Mostrar el contador de líneas (ni en HUD ni en canvas) y ampliar `GameStats` con `lines`.
- Cambios de jugabilidad: SRS, hold, bolsa de 7 piezas, lock delay, repetición de teclas propia, pausa de la caída al bajar.
- Autenticación y anti-trampas.
- `best` y `plays` calculados desde `scores`.
- Reescribir `title`, `short` o `long` de la fila.
- Otros juegos jugables.
- Tests automatizados.

---

## Data model

Fila en `games` (**update** de la fila existente; el resto de campos no cambia):

```ts
{
  id: "caida",
  title: "CAÍDA",
  short: "Encaja las piezas antes de que el techo te aplaste.",
  long: "Piezas geométricas descienden desde la oscuridad. Rótalas, encástralas y limpia líneas para sobrevivir. La velocidad aumenta sin piedad cada 10 líneas.",
  cat: "PUZZLE",
  cover: "cover-caida", // antes "cover-tetro"
  color: "magenta",
  best: 184220,
  plays: "31.8K",
  // sort_order: 3 (sin cambios)
}
```

Tipos compartidos, en `lib/playable.ts` (importable desde el cliente), tal como define el contrato:

```ts
export type GameStats = { score: number; lives?: number; level?: number };
export type GameCallbacks = {
  onStats: (stats: GameStats) => void; // solo cuando cambia algún valor
  onGameOver: (score: number) => void; // una vez por partida
};
export type GameEngine = {
  start: () => void;
  pause: () => void;
  resume: () => void;
  destroy: () => void;
};
export type CreateGame = (
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
) => GameEngine;
```

API del motor, en `lib/caida/engine.ts` (sin dependencias de React):

```ts
export function createCaidaGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

`lib/caida/entities.ts`: constantes `COLS = 10`, `ROWS = 20`, `LINE_SCORES = [0, 100, 300, 500, 800]`, definición de las 8 piezas como matrices, `rotateCW`, `randomPiece` y la paleta neón indexada 1–8. `lib/caida/engine.ts` contiene `collide`, `tryRotate`, `merge`, `clearLines`, `ghostY`, `hardDrop`, `softDrop`, `lockPiece`, `spawn` y el bucle, todos dentro de la instancia.

Entrada del registro, en `components/playable-games.ts`:

```ts
caida: {
  create: createCaidaGame,
  controls: [
    { keys: ["←", "→"], action: "Mover" },
    { keys: ["↑", "X"], action: "Rotar" },
    { keys: ["↓"], action: "Bajar" },
    { keys: ["Espacio"], action: "Caída instantánea" },
    { keys: ["P"], action: "Pausa" },
  ],
  hud: { lives: false, level: true },
},
asteroides: { /* migrado desde game-player.tsx; hud: { lives: true, level: true } */ },
```

Convenciones:

- Resolución lógica 800×600 (4:3). Tablero 10×20 con bloque de 28 px (280×560), centrado verticalmente; recuadro «SIGUIENTE» a su derecha. Las medidas exactas se fijan en la implementación sin cambiar la lógica.
- Todo el estado vive dentro de cada instancia: sin variables globales de módulo y sin buscar el canvas por `id`.
- El motor lee `canvas.getContext("2d")` del canvas recibido; no usa `document.getElementById` ni `getComputedStyle(document.body)`.
- Tiempo: el original acumula `dt` sin tope. En el port, `dt` se limita a 50 ms y `resume()` reinicia la marca de tiempo del bucle.
- Una caída automática por fotograma como máximo (`dropAccum` se pone a 0 al caer, como en el original).
- `onStats` emite `{ score, level }` solo cuando cambia alguno; `lives` no se emite.
- Teclas de juego con `preventDefault`: `ArrowLeft`, `ArrowRight`, `ArrowDown`, `ArrowUp`, `KeyX`, `Space`. `KeyP` lo gestiona el reproductor.
- La pieza aparece centrada en la fila 0; si colisiona al aparecer → `onGameOver(score)`, una sola vez, y el bucle se detiene.
- Piezas aleatorias con `Math.random()` uniforme entre las 8 (como el original).

---

## Implementation plan

0. **Registro genérico (no existe todavía).** Crear `lib/playable.ts`, `components/game-canvas.tsx` y `components/playable-games.ts`. Migrar ASTEROIDES: `AsteroidsStats`/`AsteroidsGame` pasan a los tipos compartidos (`lives` y `level` siempre presentes), eliminar `components/asteroids-game.tsx` y la condición `game.id === "asteroides"` de `components/game-player.tsx` (`const playable = PLAYABLE[game.id]; const real = !!playable;`). Verificación: `npx tsc --noEmit`, `npm run lint` y ASTEROIDES se comporta idéntico (criterios de SPEC 05 siguen pasando).
1. **Base de datos y portada.** Con `apply_migration`: `update games set cover = 'cover-caida' where id = 'caida'`. Sin cambios de esquema. Añadir `.cover-caida` en `app/globals.css` con `/frontend-design` (piezas cayendo sobre neón magenta; se puede retirar `.cover-tetro` si ya nada lo usa). Verificación: `execute_sql` (la fila `caida` tiene `cover = 'cover-caida'`; sigue habiendo 12 filas en `scores` con `max(score) = 184220 = games.best`), `get_advisors` (security) sin tablas sin RLS; la tarjeta y `/juegos/caida` muestran la portada nueva con 10 filas.
2. **Entidades.** Crear `lib/caida/entities.ts` (constantes, piezas, `rotateCW`, `randomPiece`, paleta neón). Verificación: `npx tsc --noEmit` y `npm run lint`.
3. **Motor.** Crear `lib/caida/engine.ts` con estado de instancia, bucle `requestAnimationFrame`, teclado en `window` solo con `running`, `start/pause/resume/destroy` idempotentes y callbacks. Quitar del canvas: marcador, líneas, nivel, overlay de PAUSA/GAME OVER, botón de reiniciar, temas y el canvas `next-canvas` (la siguiente pieza se dibuja en el mismo canvas). Verificación: `npx tsc --noEmit` y `npm run lint`.
4. **Registro.** Añadir la entrada `caida` en `components/playable-games.ts`. Verificación: jugar una partida completa, guardar y ver la fila en `/salon` y en el detalle.
5. **Verificación final.** `npm run build`, `npm run lint`, recorrido en el navegador (biblioteca, detalle, salón, reproductor de CAÍDA y de ASTEROIDES) y consola sin errores. Reiniciar `next dev` si `proxy.ts` o `getGames` sirven un catálogo en caché.

---

## Acceptance criteria

- [ ] `npm run build` termina sin errores y `npm run lint` no reporta errores.
- [ ] La biblioteca sigue mostrando 9 tarjetas; CAÍDA sigue en la posición 3, aparece al filtrar por PUZZLE y muestra la portada `cover-caida`.
- [ ] `/juegos/caida` muestra la ficha y 10 filas de puntuaciones, y el #1 (184 220) coincide con "Mejor global".
- [ ] `/salon` tiene la pestaña de CAÍDA con podio y 12 filas.
- [ ] `/juegos/caida/jugar` muestra la pantalla de inicio con los controles, y nada se mueve ni cae ninguna pieza antes de pulsar Espacio.
- [ ] En la pantalla de inicio, PAUSA y FIN están desactivados.
- [ ] ← y → mueven la pieza una columna sin salir del tablero ni atravesar bloques.
- [ ] ↑ y X rotan la pieza en sentido horario, con wall kicks ±1 y ±2 junto a las paredes.
- [ ] ↓ baja la pieza una fila y suma 1 punto; con la pieza apoyada, ↓ la fija.
- [ ] Espacio deja caer la pieza al instante y suma 2 puntos por celda recorrida.
- [ ] Aparecen las 8 piezas, incluida la tuerca 3×3, y la pieza fantasma muestra dónde aterrizará.
- [ ] El recuadro «SIGUIENTE» del canvas coincide con la pieza que aparece después.
- [ ] Jugar con flechas y Espacio no desplaza la página.
- [ ] Después de pulsar PAUSA o REANUDAR con el ratón, Espacio hace caída instantánea y no vuelve a activar el botón.
- [ ] Completar 1, 2, 3 o 4 líneas a la vez suma 100, 300, 500 u 800 × nivel en el HUD.
- [ ] El nivel sube cada 10 líneas y el intervalo de caída pasa a `max(100, 1000 − (nivel − 1) × 90)` ms.
- [ ] El HUD muestra jugador, puntuación y nivel; no muestra vidas.
- [ ] El canvas no muestra marcador, nivel, líneas, texto de PAUSA ni de GAME OVER; solo tablero, fantasma y «SIGUIENTE».
- [ ] El botón PAUSA y la tecla P detienen la partida y muestran "EN PAUSA"; ambos la reanudan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, que no se reanuda sola.
- [ ] Al reanudar, la pieza sigue donde estaba y no cae de golpe (sin salto de dt).
- [ ] Cuando la pieza nueva no cabe se abre el modal con la puntuación final, una sola vez.
- [ ] El botón FIN abre el mismo modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'caida'`, el nombre y la puntuación del modal; un nombre vacío se guarda como `INVITADO`.
- [ ] Sin conexión, el modal muestra el error y permite reintentar; tras guardar no se puede guardar dos veces la misma partida.
- [ ] Tras guardar, `/salon` y el detalle muestran la puntuación sin recargar a mano.
- [ ] Escribir espacios, la letra P o la X en el campo de iniciales no afecta al juego.
- [ ] JUGAR DE NUEVO empieza una partida con 0 puntos, nivel 1 y tablero vacío.
- [ ] Salir y volver a entrar al reproductor muestra la pantalla de inicio, sin caída duplicada ni errores en la consola.
- [ ] En un móvil emulado aparece el aviso de que hace falta teclado.
- [ ] ASTEROIDES se comporta igual que antes (3 vidas, nivel, disparo triple, pausa, modal) y los otros 7 juegos mantienen el reproductor simulado.
- [ ] No queda `game.id === "asteroides"` en `components/` ni existe `components/asteroids-game.tsx`.
- [ ] Una búsqueda en `lib/caida/` no encuentra `document.`, `localStorage` ni `getElementById`.

---

## Decisions

- **Sí:** convertir el mock `caida` en lugar de crear una fila nueva. Decisión del usuario. Ya es PUZZLE con piezas que caen y evita dos juegos de bloques.
- **No:** fila nueva al final. Dejaría CAÍDA como un mock duplicado.
- **Sí:** conservar `title`, `short`, `long`, `best` y `plays`. Decisión del usuario. Los textos ya describen el juego y `best` coincide con la semilla de `scores`.
- **Sí:** portada nueva `cover-caida` con `/frontend-design`. Decisión del usuario.
- **No:** reutilizar `cover-tetro` ni reescribir los textos.
- **Sí:** jugabilidad del original completa, incluida la pieza N «tuerca». Decisión del usuario. El código la incluye aunque el README solo cuente 7 piezas.
- **No:** quitar la tuerca ni añadir mecánicas modernas (SRS, hold, bolsa, lock delay).
- **Sí:** HUD de puntuación y nivel, sin vidas. Decisión del usuario.
- **No:** contador de líneas visible ni `lines` en `GameStats`. Decisión del usuario; evita tocar el contrato compartido.
- **Sí:** «SIGUIENTE» dibujado en el mismo canvas. El contrato permite indicadores propios de la mecánica y evita un segundo canvas buscado por `id`.
- **Sí:** paleta neón de la plataforma. Decisión del usuario.
- **No:** colores pastel del original ni tema claro/oscuro con `localStorage`. Decisión del usuario; el motor no debe tocar `document` ni `localStorage`.
- **Sí:** sin sonido ni assets. Decisión del usuario; el original no los usa.
- **Sí:** solo teclado, con aviso en táctil. Decisión del usuario.
- **Sí:** registro genérico de juegos jugables en lugar de condiciones por `id`. SPEC 05 lo aplazó con «un solo juego real»; con el segundo juego ya se justifica.
- **Sí:** puntuaciones en `scores` con insert anónimo, RLS y constraints (SPEC 06). La semilla existente de 12 filas de `caida` se conserva; no se añaden filas.
- **Sí:** motor en `lib/caida/`, separado de React; el bucle queda fuera del ciclo de render.
- **No:** `<iframe>` o `game.js` desde `public/`; no integra HUD, pausa ni modal.
- **No:** reescribir el juego con estado de React; renderizaría en cada fotograma.
- **No:** cambiar `references/`.

---

## Risks

| Riesgo                                                                                                                                                | Mitigación                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Con `cacheComponents`, Next oculta la página con `<Activity>` en vez de desmontarla: los efectos se limpian y se repiten, pero el estado se conserva  | Al limpiar el efecto, destruir el juego y devolver la fase a `ready` (ya en el reproductor).                                         |
| El doble montaje en desarrollo crea dos bucles                                                                                                        | `destroy` cancela el `requestAnimationFrame` y quita todos los listeners; es idempotente.                                            |
| Espacio activa el botón que tiene el foco (aquí Espacio es la caída instantánea)                                                                      | `blur()` tras el clic y `preventDefault` en las teclas de juego.                                                                     |
| Teclas atascadas al perder el foco                                                                                                                    | Vaciar el estado del teclado al pausar.                                                                                              |
| Salto de tiempo al reanudar: `dropAccum` acumula y la pieza cae de golpe                                                                              | Reiniciar la marca de tiempo en `resume` y limitar `dt` a 50 ms.                                                                     |
| El id nuevo devuelve 404 o la portada no cambia justo tras la migración (caché de `proxy.ts` de 5 min y `getGames` con `cacheLife("hours")`)          | Reiniciar `next dev` o esperar; verificar en el paso 1.                                                                              |
| `best` fijo queda por debajo de una puntuación real y la ficha contradice al podio                                                                    | Se acepta (SPEC 06); con 184 220 es poco probable. El cálculo va en otra spec.                                                       |
| Migrar ASTEROIDES al registro rompe su comportamiento (vidas, nivel, disparo triple)                                                                  | Paso 0 con criterio explícito de comportamiento idéntico y verificación manual antes de seguir.                                      |
| Globals del original (`board`, `current`, `next`, `score`, `paused`, `gameOver`, `animId`…) se vuelven estado compartido entre instancias             | Todo dentro del cierre de `createCaidaGame`; criterio de aceptación sin `document.`/`localStorage`/`getElementById` en `lib/caida/`. |
| `endGame()` del original puede dispararse varias veces (el bucle sigue tras `lockPiece` y `spawn` llama a `endGame`) o mientras hay una tecla pulsada | Bandera `over` en la instancia: `onGameOver` una sola vez y los handlers de teclado ignoran la entrada tras el fin.                  |
| El original hace `hardDrop` y `softDrop` con `lockPiece`/`spawn` fuera del control de pausa; la tecla P aún llega al motor                            | La pausa la controla el reproductor (`pause`/`resume`); con `running = false` el motor no procesa teclas.                            |
| Pieza N 3×3 con huecos: wall kicks y fantasma pueden comportarse distinto a las demás                                                                 | Se conserva el algoritmo del original; verificación manual con la tuerca junto a las paredes.                                        |
| `getComputedStyle` del original lee `--grid-line` del `body`                                                                                          | El color de la rejilla pasa a ser una constante del motor.                                                                           |

---

## What is **not** in this spec

- Sonido y assets.
- Controles táctiles.
- Tema claro/oscuro del original.
- Contador de líneas en el HUD.
- Autenticación y anti-trampas.
- `best` y `plays` calculados desde `scores`.
- Otros juegos jugables.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
