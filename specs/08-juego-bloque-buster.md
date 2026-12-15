# SPEC 08 — Juego BLOQUE BUSTER jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-15
> **Objective:** Portar `references/started-games/04-arkanoid` como el juego BLOQUE BUSTER, jugable en `/juegos/bloque-buster/jugar` con HUD (puntuación, vidas y nivel), modal de fin y puntuaciones en Supabase.

---

## Por qué existe este spec

BLOQUE BUSTER es hoy un mock del catálogo (ARCADE, cyan, `sort_order = 2`) con reproductor simulado. El original (`04-arkanoid`) es un script global (`game.js`) que busca el canvas por `id` (`game`), mantiene todo el estado en variables globales de módulo (`blocks`, `explosions`, `lives`, `score`, `gameState`, `currentLevel`, `isPaused`, `keys`, `lastTime`), registra `keydown`/`keyup` en `document` y `click`/`mousemove` en el canvas sin quitarlos, y arranca un `requestAnimationFrame` que nunca se cancela. Además dibuja en el canvas el marcador, las vidas, el nivel, el overlay de PAUSA (con un selector de nivel 1–5), GAME OVER y «¡Completaste el juego!», carga un spritesheet PNG d  e forma asíncrona (`loadSpritesheet`) y reproduce dos mp3 con `new Audio`.

Para vivir en React tiene que poder crearse, pausarse, reiniciarse y destruirse, y debe dibujar solo la acción. SPEC 07 ya dejó el registro genérico de juegos jugables (`lib/playable.ts`, `components/game-canvas.tsx`, `components/playable-games.ts`), así que este spec **no** incluye el paso 0: basta con añadir una entrada.

Hay un desajuste de datos que este spec corrige: el original da 10 puntos por bloque y el juego completo tiene 208 bloques (máximo 2 080), mientras que la semilla actual de BLOQUE BUSTER llega a 28 450. Con el original tal cual, nadie podría entrar al ranking jugando de verdad. Por eso se cambia la puntuación a 100 × nivel por bloque y se reescala la semilla.

---

## Scope

**In:**

- Conversión del mock `bloque-buster` en jugable. Sin fila nueva: se conservan `id`, `sort_order`, `title`, `short`, `long`, `cat`, `color` y `plays`. Cambian `cover` (a `cover-bloque-buster`) y `best` (a 24 600).
- Portada nueva `cover-bloque-buster` en CSS, con `/frontend-design`; la fila pasa de `cover-bricks` a `cover-bloque-buster`.
- Port a TypeScript en `lib/bloque-buster/` sin dependencias de React.
- Jugabilidad del original: paleta de 81×14 que se mueve con ← → (400 px/s) y con el ratón, pelota de 16×16, rebotes en paredes y techo, rebote en la paleta, 3 vidas, 5 niveles con sus patrones de bloques y velocidades ×1.00 / 1.10 / 1.21 / 1.33 / 1.46, un bloque por fotograma como máximo y animación de explosión de 4 fases (150 ms).
- Puntuación nueva: **100 × nivel por bloque** (el original daba 10 fijos).
- Fin de partida: se pierde la última vida **o** se limpia el nivel 5; ambos llaman a `onGameOver(score)` una sola vez.
- Aspecto neón dibujado en el canvas con la paleta de la plataforma, sobre fondo negro, resolución lógica 800×600, sin spritesheet.
- HUD de la plataforma: puntuación, vidas y nivel.
- Entrada en el registro con controles y HUD.
- Migración de datos: portada, `best` y reescalado de las 12 puntuaciones semilla existentes.
- Guardado de la puntuación desde el modal FIN DEL JUEGO (ya implementado en el reproductor).
- Aviso de teclado en dispositivos táctiles.

**Out of scope (para futuras specs):**

- Sonido y assets externos (los dos mp3 y el spritesheet del original no se portan).
- Controles táctiles.
- Selector de nivel del overlay de pausa (atajo de desarrollo que permitiría puntuar saltando niveles) y el clic sobre el canvas.
- Tecla Escape como pausa (la pausa la gestiona la plataforma con P y el botón).
- Cambios de jugabilidad: ángulo de rebote según el punto de la paleta, colisión por lado del bloque, power-ups, bloques de varios golpes, espera de lanzamiento tras perder una vida, niveles infinitos tras el 5.
- Mostrar el nivel o las vidas dentro del canvas.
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
  id: "bloque-buster",
  title: "BLOQUE BUSTER",
  short: "Rebota la pelota y destruye muros de neón.",
  long: "Pilota una nave-paleta y rebota un núcleo de plasma para pulverizar muros de bloques cromáticos. Cada nivel reorganiza la grilla en patrones imposibles. ¿Hasta dónde llegará tu racha?",
  cat: "ARCADE",
  cover: "cover-bloque-buster", // antes "cover-bricks"
  color: "cyan",
  best: 24600, // antes 28450
  plays: "12.4K",
  // sort_order: 2 (sin cambios)
}
```

Semilla de `scores` (**update** de las 12 filas existentes de `bloque-buster`, conservando `name` y `created_at`; solo cambia `score`). La más alta es igual a `games.best`:

| name      | score antes | score nuevo |
| --------- | ----------- | ----------- |
| BIT_LORD  | 28450       | 24600       |
| JOY_STK   | 27312       | 22400       |
| ATARI_KID | 26743       | 20900       |
| RGB_QUEEN | 25605       | 19500       |
| Z3R0COOL  | 25036       | 17800       |
| SCANLINE  | 23898       | 16200       |
| VECTORX   | 23329       | 14700       |
| GLITCHA   | 22191       | 13100       |
| DROID_X   | 21622       | 11600       |
| NEONFOX   | 20484       | 9900        |
| MAGENTA88 | 19915       | 8400        |
| RETROVIRA | 18777       | 6200        |

Tipos compartidos: los de `lib/playable.ts` (SPEC 07), sin cambios.

API del motor, en `lib/bloque-buster/engine.ts` (sin dependencias de React):

```ts
export function createBloqueBusterGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

`lib/bloque-buster/entities.ts`: constantes del original (`PADDLE_SPEED = 400`, `BLOCK_COLS = 10`, `BLOCK_ROWS = 6`, `BLOCK_W = 64`, `BLOCK_H = 24`, `BLOCKS_ORIGIN_X = 80`, `BLOCKS_ORIGIN_Y = 80`, `BASE_BALL_VX = 200`, `BASE_BALL_VY = -300`, `EXPLOSION_DURATION = 150`, `INITIAL_LIVES = 3`, `LAST_LEVEL = 5`), `BLOCK_POINTS = 100`, la función `buildLevels()` que reproduce los 5 patrones de `levels.js` (parrilla 10×6, pirámide, tablero de ajedrez, filas con huecos, marco + cruz) con su `speed`, y la paleta neón que sustituye a los nombres de color del original (red, yellow, cyan, magenta, hotpink, green, gray → colores de la plataforma). `lib/bloque-buster/engine.ts` contiene `loadLevel`, `initBall`, `collideAABB`, `update`, `draw` y el bucle, todos dentro de la instancia.

Entrada del registro, en `components/playable-games.ts`:

```ts
"bloque-buster": {
  create: createBloqueBusterGame,
  controls: [
    { keys: ["←", "→"], action: "Mover la paleta" },
    { keys: ["Ratón"], action: "Mover la paleta" },
    { keys: ["P"], action: "Pausar" },
  ],
  hud: { lives: true, level: true },
},
```

Convenciones:

- Resolución lógica 800×600 (4:3), asignada a `canvas.width/height`. Paleta en `y = 560`; bloques de 64×24 desde `y = 80`.
- Todo el estado vive dentro de cada instancia: sin variables globales de módulo y sin buscar el canvas por `id`.
- Sin `Audio`, `Image` ni `fetch`: nada se carga, así que el motor no tiene estado de «cargando».
- Puntuación: cada bloque roto suma `100 × nivel` (nivel 1 → 100, nivel 5 → 500). Máximo teórico de la partida: 58 100.
- Tiempo: `dt` en segundos, limitado a 50 ms (el original no lo limitaba) y `resume()` reinicia la marca de tiempo del bucle. El tiempo de las explosiones avanza con `dt`, no con el reloj, así que no avanza en pausa.
- Entrada: `keydown`/`keyup` en `window` solo con `running`, con `preventDefault` en `ArrowLeft` y `ArrowRight`. `mousemove` en `window` solo con `running`; la posición se convierte a coordenadas lógicas con `canvas.getBoundingClientRect()` y se limita a `[0, 800 − 81]` (paleta centrada en el cursor). `P` y `Escape` no los gestiona el motor.
- `pause()` vacía el estado del teclado. El ratón no deja estado persistente.
- Al limpiar el nivel `n < 5` se carga `n + 1` (bloques nuevos, explosiones vaciadas, pelota sobre la paleta con la velocidad del nivel) y la partida sigue sin pausa. Al limpiar el nivel 5 se llama a `onGameOver(score)`.
- Al caer la pelota (`ball.y > 600`) se resta una vida; con 0 vidas → `onGameOver(score)`, si no, la pelota vuelve sobre la paleta y sale de inmediato, como en el original.
- `onStats` emite `{ score, lives, level }` solo cuando cambia alguno. Estado inicial: `{ score: 0, lives: 3, level: 1 }`.
- Una bandera `over` en la instancia asegura que `onGameOver` se llame una sola vez y que el bucle se detenga.
- Colisión con bloque: AABB y `vy = −vy`, un bloque por fotograma, sin distinguir lados (comportamiento del original).
- En el canvas solo hay: bloques, explosiones, paleta y pelota. Ningún texto.

---

## Implementation plan

1. **Base de datos y portada.** Con `apply_migration`: `update games set cover = 'cover-bloque-buster', best = 24600 where id = 'bloque-buster'` y el `update scores` de las 12 filas por `name` y `game_id` según la tabla anterior. Sin cambios de esquema ni de políticas. Añadir `.cover-bloque-buster` en `app/globals.css` con `/frontend-design` (muro de bloques neón cyan con pelota y paleta); retirar `.cover-bricks` si ya nada lo usa. Verificación: `execute_sql` (la fila tiene `cover = 'cover-bloque-buster'`, 12 filas de `bloque-buster` en `scores`, `max(score) = 24600 = games.best`), `get_advisors` (security) sin tablas sin RLS ni políticas de UPDATE/DELETE; la tarjeta y `/juegos/bloque-buster` muestran la portada nueva con 10 filas.
2. **Entidades.** Crear `lib/bloque-buster/entities.ts` (constantes, `buildLevels()`, paleta neón). Verificación: `npx tsc --noEmit`, `npm run lint` y comprobar que los 5 niveles suman 60, 40, 30, 39 y 39 bloques (208 en total).
3. **Motor.** Crear `lib/bloque-buster/engine.ts` con estado de instancia, bucle `requestAnimationFrame`, teclado y ratón en `window` solo con `running`, `start/pause/resume/destroy` idempotentes y callbacks. Quitar del canvas: marcador, vidas, nivel, overlays de PAUSA/GAME OVER/victoria, selector de nivel y clic; sustituir spritesheet y sonidos por dibujo neón. Verificación: `npx tsc --noEmit` y `npm run lint`; búsqueda en `lib/bloque-buster/` sin `document.`, `getElementById`, `Audio`, `Image` ni `localStorage`.
4. **Registro.** Añadir la entrada `bloque-buster` en `components/playable-games.ts`. Verificación: jugar una partida completa, guardar y ver la fila en `/salon` y en el detalle.
5. **Verificación final.** `npm run build`, `npm run lint`, recorrido en el navegador (biblioteca, detalle, salón, reproductor de BLOQUE BUSTER, de CAÍDA y de ASTEROIDES) y consola sin errores. Reiniciar `next dev` si `proxy.ts` o `getGames` sirven un catálogo en caché.

---

## Acceptance criteria

- [ ] `npm run build` termina sin errores y `npm run lint` no reporta errores.
- [ ] La biblioteca sigue mostrando 9 tarjetas; BLOQUE BUSTER sigue en la posición 2, aparece al filtrar por ARCADE y muestra la portada `cover-bloque-buster`.
- [ ] `/juegos/bloque-buster` muestra la ficha y 10 filas de puntuaciones, y el #1 (24 600) coincide con "Mejor global".
- [ ] `/salon` tiene la pestaña de BLOQUE BUSTER con podio y 12 filas.
- [ ] `/juegos/bloque-buster/jugar` muestra la pantalla de inicio con los controles, y nada se mueve (ni pelota ni paleta) antes de pulsar Espacio.
- [ ] En la pantalla de inicio, PAUSA y FIN están desactivados.
- [ ] ← y → mueven la paleta a 400 px/s sin salir del canvas.
- [ ] El ratón mueve la paleta con la partida en marcha y no la mueve en inicio, en pausa ni tras el fin.
- [ ] La pelota rebota en las paredes laterales y el techo, y en la paleta; al pasar el borde inferior se pierde una vida.
- [ ] Jugar con las flechas no desplaza la página.
- [ ] Después de pulsar PAUSA o REANUDAR con el ratón, Espacio no vuelve a activar el botón.
- [ ] Romper un bloque en el nivel 1 suma 100 en el HUD y en el nivel 3 suma 300.
- [ ] Los 5 niveles tienen 60, 40, 30, 39 y 39 bloques respectivamente y los patrones de `levels.js`.
- [ ] Al limpiar el nivel 1 el HUD pasa a nivel 2, aparecen los bloques de la pirámide y la pelota sale de la paleta a velocidad ×1.10; las vidas y la puntuación se conservan.
- [ ] El HUD muestra jugador, puntuación, vidas (empieza en 3) y nivel (empieza en 1).
- [ ] El canvas no muestra marcador, vidas, nivel, texto de PAUSA, de GAME OVER ni de victoria; solo bloques, explosiones, paleta y pelota.
- [ ] Al romper un bloque se ve una animación de 4 fases de unos 150 ms en su posición.
- [ ] El botón PAUSA y la tecla P detienen la partida y muestran "EN PAUSA"; ambos la reanudan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, que no se reanuda sola.
- [ ] Al reanudar, la pelota sigue donde estaba y no salta de posición (sin salto de dt).
- [ ] Perder la tercera vida abre el modal con la puntuación final, una sola vez.
- [ ] Limpiar el nivel 5 abre el modal con la puntuación final, una sola vez, sin texto de victoria en el canvas.
- [ ] El botón FIN abre el mismo modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'bloque-buster'`, el nombre y la puntuación del modal; un nombre vacío se guarda como `INVITADO`.
- [ ] Sin conexión, el modal muestra el error y permite reintentar; tras guardar no se puede guardar dos veces la misma partida.
- [ ] Tras guardar, `/salon` y el detalle muestran la puntuación sin recargar a mano.
- [ ] Escribir espacios, la letra P o flechas en el campo de iniciales no afecta al juego.
- [ ] Mover el ratón con el modal abierto no mueve la paleta.
- [ ] JUGAR DE NUEVO empieza una partida con 0 puntos, 3 vidas, nivel 1 y el muro del nivel 1 completo.
- [ ] Salir y volver a entrar al reproductor muestra la pantalla de inicio, sin velocidad duplicada ni errores en la consola.
- [ ] En un móvil emulado aparece el aviso de que hace falta teclado.
- [ ] ASTEROIDES y CAÍDA se comportan igual que antes y los otros 6 juegos mantienen el reproductor simulado.
- [ ] Una búsqueda en `lib/bloque-buster/` no encuentra `document.`, `getElementById`, `localStorage`, `new Audio` ni `new Image`.
- [ ] No existen archivos nuevos en `public/games/bloque-buster/`.

---

## Decisions

- **Sí:** convertir el mock `bloque-buster` en lugar de crear una fila nueva. Decisión del usuario. Ya es ARCADE con paleta y pelota y evita un duplicado.
- **No:** fila nueva al final. Dejaría BLOQUE BUSTER como un mock duplicado.
- **Sí:** conservar `title`, `short`, `long` y `plays`. Decisión del usuario; los textos ya describen el juego.
- **Sí:** portada nueva `cover-bloque-buster` con `/frontend-design`. Decisión del usuario.
- **No:** reutilizar `cover-bricks` ni reescribir los textos.
- **Sí:** puntuación de 100 × nivel por bloque y semilla reescalada con `best = 24 600`. Decisión del usuario. El máximo del original (2 080) hacía inalcanzable el ranking existente.
- **No:** mantener 10 puntos y la semilla de 28 450, ni mantener 10 puntos y reducir la semilla. Descartadas por el usuario: la primera deja el ranking inalcanzable y la segunda deja puntuaciones de 3 o 4 cifras sin margen.
- **Sí:** ← → y ratón como controles, con P para pausar. Decisión del usuario; el ratón se escucha en `window` (no en el canvas) porque `.crt-screen` puede tener capas encima del canvas.
- **No:** Escape como pausa ni clic en el canvas. La pausa es de la plataforma.
- **Sí:** tanto perder la última vida como limpiar el nivel 5 abren el modal FIN DEL JUEGO. Decisión del usuario.
- **No:** repetir niveles tras el 5 con velocidad creciente; cambia la jugabilidad.
- **Sí:** HUD de puntuación, vidas y nivel. Decisión del usuario.
- **Sí:** aspecto neón dibujado en el canvas, sin spritesheet. Decisión del usuario; evita la carga asíncrona de una imagen y un asset binario.
- **No:** copiar `spritesheet-breakout.png` ni `spritesheet.js`.
- **Sí:** sin sonido. Decisión del usuario; abre riesgos de autoplay y de audios solapados que merecen su propia spec.
- **Sí:** conservar la animación de explosión de 4 fases (150 ms), redibujada en neón. Decisión del usuario.
- **No:** conservar el selector de nivel del overlay de pausa. Decisión del usuario; permitiría puntuar saltando niveles.
- **Sí:** solo teclado y ratón, con aviso en táctil. Decisión del usuario.
- **Sí:** conservar el comportamiento del original en colisiones (AABB, `vy = −vy`, un bloque por fotograma) y en el reinicio de la pelota tras perder una vida (sale de inmediato).
- **Sí:** puntuaciones en `scores` con insert anónimo, RLS y constraints (SPEC 06). La semilla se actualiza con una migración (no se añaden ni se borran filas).
- **Sí:** motor en `lib/bloque-buster/`, separado de React; el bucle queda fuera del ciclo de render.
- **No:** `<iframe>` o `game.js` desde `public/`; no integra HUD, pausa ni modal.
- **No:** reescribir el juego con estado de React; renderizaría en cada fotograma.
- **No:** cambiar `references/`.

---

## Risks

| Riesgo                                                                                                                                               | Mitigación                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Con `cacheComponents`, Next oculta la página con `<Activity>` en vez de desmontarla: los efectos se limpian y se repiten, pero el estado se conserva | Al limpiar el efecto, destruir el juego y devolver la fase a `ready` (ya en el reproductor).                                                |
| El doble montaje en desarrollo crea dos bucles                                                                                                       | `destroy` cancela el `requestAnimationFrame` y quita todos los listeners; es idempotente.                                                   |
| Espacio activa el botón que tiene el foco                                                                                                            | `blur()` tras el clic y `preventDefault` en las teclas de juego.                                                                            |
| Teclas atascadas al perder el foco                                                                                                                   | Vaciar el estado del teclado al pausar.                                                                                                     |
| Salto de tiempo al reanudar                                                                                                                          | Reiniciar la marca de tiempo del bucle en `resume`.                                                                                         |
| El id no cambia, pero la portada tarda en actualizarse (caché de `proxy.ts` de 5 min y `getGames` con `cacheLife("hours")`)                          | Reiniciar `next dev` o esperar; verificar en el paso 1.                                                                                     |
| `best` fijo queda por debajo de una puntuación real y la ficha contradice al podio                                                                   | Se acepta (SPEC 06); con 24 600 es improbable pero posible (máximo teórico 58 100). El cálculo va en otra spec.                             |
| Globals del original (`blocks`, `explosions`, `lives`, `score`, `gameState`, `isPaused`, `keys`, `lastTime`) se vuelven estado compartido            | Todo dentro del cierre de `createBloqueBusterGame`; criterio de aceptación sin `document.`/`getElementById`/`localStorage` en `lib/`.       |
| El original nunca cancela su `requestAnimationFrame` y deja `keydown`/`keyup` en `document` y `click`/`mousemove` en el canvas                       | `destroy` cancela el bucle y quita los 3 listeners de `window` (teclado y ratón); criterio de salir y volver sin velocidad duplicada.       |
| El `mousemove` en `window` se dispara con el modal abierto o en pausa y mueve la paleta                                                              | Solo se procesa con `running`; criterio de aceptación explícito.                                                                            |
| Con `dt` sin tope el original puede atravesar la paleta o bloques (tunneling) tras una pausa larga o una pestaña en segundo plano                    | `dt` limitado a 50 ms: a ×1.46 la pelota recorre unos 22 px por fotograma, menor que el alto de un bloque (24 px).                          |
| La velocidad de la pelota a ×1.46 con `vy = −vy` en cada bloque puede dejarla atrapada en un bucle horizontal sin que baje                           | Se conserva el original; verificación manual en los niveles 4 y 5. Si ocurre, se trata en otra spec de jugabilidad (no se inventan reglas). |
| Al cargar el nivel siguiente la pelota sale de la paleta sin pausa, sin dar tiempo a reaccionar                                                      | Se conserva el original; se evalúa una espera de lanzamiento en otra spec.                                                                  |
| Reescalar la semilla con `update` sobre `scores`: `anon` no tiene UPDATE por RLS y la migración corre como administrador                             | Solo `apply_migration`; no se añaden políticas de UPDATE ni se usa `service_role`; `get_advisors` lo confirma en el paso 1.                 |
| Sustituir los nombres de color del original (hotpink, gray…) por la paleta neón deja dos filas con el mismo color                                    | Paleta de 6–7 tonos definida en `entities.ts`; se verifica visualmente en el nivel 2 (fila gris).                                           |

---

## What is **not** in this spec

- Sonido y assets (spritesheet y mp3 del original).
- Controles táctiles.
- Selector de nivel en la pausa y Escape como pausa.
- Cambios de jugabilidad (ángulo de rebote, power-ups, bloques resistentes, niveles infinitos).
- Autenticación y anti-trampas.
- `best` y `plays` calculados desde `scores`.
- Otros juegos jugables.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
