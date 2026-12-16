# SPEC 09 — Juego SERPENTINA jugable con leaderboard

> **Status:** Implementado
> **Depends on:** SPEC 05, SPEC 06, SPEC 07
> **Date:** 2026-12-15
> **Objective:** Crear el juego SERPENTINA (Snake clásico con frutas pixel-art como comida), jugable en `/juegos/serpentina/jugar` con HUD (solo puntuación), modal de fin y puntuaciones en Supabase.

---

## Por qué existe este spec

SERPENTINA es hoy un mock del catálogo (ARCADE, verde, `sort_order = 4`) con reproductor simulado. A diferencia de CAÍDA (SPEC 07) y BLOQUE BUSTER (SPEC 08), **no hay código de referencia** en `references/started-games/`: el juego se diseña desde cero como una implementación del género Snake. Lo único que existe son los sprites de frutas de `references/sources-assets/snake-assets/` (`fruits.png`, 3790×442, tres filas de 22 frutas: vector plano, pixel-art y fotográfica; y `sprites.js`, un atlas `window.SPRITE_ATLAS` con los recortes de la fila pixel-art, `y = 136–295`).

Al ser un motor nuevo, nace ya con la estructura del contrato (instancia con estado propio, bucle cancelable, listeners en `window` solo con `running`, sin marcador en el canvas). SPEC 07 ya dejó el registro genérico (`lib/playable.ts`, `components/game-canvas.tsx`, `components/playable-games.ts`), así que este spec **no** incluye el paso 0.

La novedad respecto a los dos juegos anteriores es el **asset externo**: una imagen PNG que el motor carga de forma asíncrona. El contrato lo permite solo por decisión explícita (usuario), con ruta `public/games/serpentina/`. Como además el juego pausa y destruye la instancia, la carga debe ser tolerante: si la imagen aún no cargó, o falla, la fruta se dibuja como un núcleo magenta neón y la partida no se bloquea.

---

## Scope

**In:**

- Conversión del mock `serpentina` en jugable. Sin fila nueva: se conservan `id`, `sort_order`, `title`, `short`, `long`, `cat`, `color` y `plays`. Cambian `cover` (a `cover-serpentina`) y `best` (a 1 200).
- Portada nueva `cover-serpentina` en CSS, con `/frontend-design`; la fila pasa de `cover-snake` a `cover-serpentina` y se retira `.cover-snake` de `app/globals.css` si nada más lo usa.
- Diseño e implementación en TypeScript en `lib/serpentina/` sin dependencias de React.
- Jugabilidad Snake clásica en cuadrícula de 20×15 celdas de 40 px (800×600, 4:3): la serpiente avanza una celda por tick, come fruta y crece una celda, y la fruta reaparece en una celda libre.
- Controles: ↑ ↓ ← → y W A S D. P pausa (lo gestiona la plataforma). No se permite el giro de 180°; se encolan hasta 2 giros por tick para no perder pulsaciones rápidas.
- Longitud inicial 3, hacia la derecha, centrada en la fila media. Ticks de 140 ms al inicio, −8 ms cada 5 frutas, mínimo 70 ms.
- Puntuación: **10 por fruta**. Máximo teórico 2 970 (297 frutas: 300 celdas − 3 de la serpiente inicial).
- Fin de partida: chocar con un muro, con el propio cuerpo, **o** llenar el tablero (sin celda libre para la fruta). Los tres llaman a `onGameOver(score)` una sola vez.
- Frutas: la fila pixel-art de `fruits.png` (22 sprites), una al azar por aparición, dibujada dentro de su celda manteniendo la proporción. Se copia `fruits.png` a `public/games/serpentina/fruits.png` y el atlas se porta a `lib/serpentina/sprites.ts` (constante tipada, sin `window`).
- Fallback sin imagen: núcleo magenta neón dibujado en el canvas, sin bloquear el juego.
- Aspecto neón de la plataforma (serpiente verde con cabeza más brillante y ojos, rejilla tenue) sobre fondo negro.
- HUD de la plataforma: solo puntuación (`hud: { lives: false, level: false }`).
- Entrada en el registro con controles y HUD.
- Migración de datos: portada, `best` y reescalado de las 12 puntuaciones semilla existentes.
- Guardado de la puntuación desde el modal FIN DEL JUEGO (ya implementado en el reproductor).
- Aviso de teclado en dispositivos táctiles.

**Out of scope (para futuras specs):**

- Sonido.
- Controles táctiles (swipe, cruceta).
- Autenticación y anti-trampas.
- `best` y `plays` calculados desde `scores`.
- Vidas, niveles y nivel en el HUD; mostrar el número de frutas o la longitud.
- Variantes de jugabilidad: bordes que atraviesan (wrap), obstáculos, frutas especiales o con valor distinto, modos de dificultad.
- Las filas vectorial y fotográfica de `fruits.png` (el archivo se copia entero, pero solo se usa la pixel-art).
- Reescribir `title`, `short` o `long` de la fila.
- Otros juegos jugables.
- Tests automatizados.

---

## Data model

Fila en `games` (**update** de la fila existente; el resto de campos no cambia):

```ts
{
  id: "serpentina",
  title: "SERPENTINA",
  short: "Crece sin morder tu propia cola.",
  long: "Una serpiente de luz recorre la grilla buscando núcleos magenta. Cada bocado la alarga y la hace más veloz. Un movimiento en falso y se devora a sí misma.",
  cat: "ARCADE",
  cover: "cover-serpentina", // antes "cover-snake"
  color: "green",
  best: 1200, // antes 7820
  plays: "9.1K",
  // sort_order: 4 (sin cambios)
}
```

> Nota: el `long` habla de «núcleos magenta»; con las frutas del spec el texto queda ligeramente desfasado. Se conserva por decisión de alcance (no se reescriben textos); si se quiere alinear, va en otra spec.

Semilla de `scores` (**update** de las 12 filas existentes de `serpentina`, conservando `name` y `created_at`; solo cambia `score`). La más alta es igual a `games.best`:

| name      | score antes | score nuevo |
| --------- | ----------- | ----------- |
| Z3R0COOL  | 7820        | 1200        |
| SCANLINE  | 7507        | 1110        |
| VECTORX   | 7351        | 1040        |
| GLITCHA   | 7038        | 960         |
| DROID_X   | 6882        | 890         |
| NEONFOX   | 6569        | 820         |
| MAGENTA88 | 6412        | 740         |
| RETROVIRA | 6100        | 670         |
| VAULT_07  | 5943        | 590         |
| ARKADYA   | 5630        | 520         |
| PX_KAI    | 5474        | 440         |
| CYBER_LU  | 5161        | 360         |

Todas son múltiplos de 10 (alcanzables jugando) y no superan 2 970.

Tipos compartidos: los de `lib/playable.ts` (SPEC 07), sin cambios. `GameStats` se emite como `{ score }` (sin `lives` ni `level`).

API del motor, en `lib/serpentina/engine.ts` (sin dependencias de React):

```ts
export function createSerpentinaGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

`lib/serpentina/entities.ts`: constantes (`COLS = 20`, `ROWS = 15`, `CELL = 40`, `INITIAL_LENGTH = 3`, `FRUIT_POINTS = 10`, `INITIAL_TICK_MS = 140`, `TICK_STEP_MS = 8`, `FRUITS_PER_SPEEDUP = 5`, `MIN_TICK_MS = 70`, `MAX_QUEUED_TURNS = 2`), tipos `Cell = { x: number; y: number }` y `Direction`, y la paleta neón (cuerpo verde, cabeza más clara, rejilla tenue, núcleo magenta del fallback). `lib/serpentina/sprites.ts`: `FRUIT_SPRITES` (mapa nombre → `{ x, y, w, h }` con las 22 entradas del atlas original) y la ruta `FRUITS_SRC = "/games/serpentina/fruits.png"`. `lib/serpentina/engine.ts` contiene la carga de la imagen, el avance por tick, la colocación de fruta, la colisión, el dibujo y el bucle, todo dentro de la instancia.

Entrada del registro, en `components/playable-games.ts`:

```ts
serpentina: {
  create: createSerpentinaGame,
  controls: [
    { keys: ["↑", "↓", "←", "→"], action: "Girar la serpiente" },
    { keys: ["W", "A", "S", "D"], action: "Girar la serpiente" },
    { keys: ["P"], action: "Pausar" },
  ],
  hud: { lives: false, level: false },
},
```

Convenciones:

- Resolución lógica 800×600 (4:3), asignada a `canvas.width/height`. Celdas de 40×40 px; origen en (0, 0), tablero a pantalla completa.
- Todo el estado vive dentro de cada instancia: sin variables globales de módulo y sin buscar el canvas por `id`. La imagen (`new Image()`) se crea en `start()` o en la creación de la instancia y se descarta en `destroy()` (`onload`/`onerror` anulados); su resultado nunca escribe en una instancia destruida.
- Tiempo: el bucle `requestAnimationFrame` acumula `dt` (limitado a 50 ms); un tick se ejecuta cuando el acumulador alcanza el intervalo actual. `resume()` reinicia la marca de tiempo y **no** vacía el acumulador, así que no hay salto ni tick extra tras pausar. Máximo un tick por fotograma.
- Intervalo de tick: `max(70, 140 − 8 × floor(frutas / 5))` ms.
- Entrada: `keydown` en `window` solo con `running`; `preventDefault` en flechas y WASD; se ignoran eventos con objetivo `INPUT`, `TEXTAREA`, `SELECT` o `contentEditable`. Cada giro válido se añade a una cola de máx. 2 elementos; un giro es válido si no es igual ni opuesto a la última dirección (la que quedó al final de la cola o la actual). Al ejecutar un tick se consume un giro de la cola.
- `pause()` vacía la cola de giros. `P` no la gestiona el motor.
- `onStats` emite `{ score }` solo cuando cambia. Estado inicial: `{ score: 0 }`.
- Una bandera `over` en la instancia asegura que `onGameOver` se llame una sola vez y que el bucle se detenga.
- Colisión: tras mover la cabeza, si sale del tablero o coincide con una celda del cuerpo → fin. La cola **se libera** en ese mismo tick si no se comió fruta, de modo que moverse a la celda que deja la cola no mata.
- Fruta: se elige una celda aleatoria entre las celdas libres (sin serpiente) y un sprite aleatorio de los 22. Si no hay celdas libres (tablero lleno) → `onGameOver(score)`.
- Dibujo de la fruta: el sprite se escala para caber en 36×36 px dentro de la celda, centrado y con proporción conservada (`imageSmoothingEnabled = false` para mantener el aspecto pixel-art). Si la imagen no está `complete` o dio error, se dibuja el núcleo magenta.
- En el canvas solo hay: rejilla, serpiente y fruta. Ningún texto.

---

## Implementation plan

1. **Base de datos, assets y portada.** Copiar `references/sources-assets/snake-assets/fruits.png` a `public/games/serpentina/fruits.png` (copia, sin tocar `references/`). Con `apply_migration`: `update games set cover = 'cover-serpentina', best = 1200 where id = 'serpentina'` y el `update scores` de las 12 filas por `name` y `game_id` según la tabla anterior. Sin cambios de esquema ni de políticas. Añadir `.cover-serpentina` en `app/globals.css` con `/frontend-design` (serpiente neón verde con una fruta pixel-art); retirar `.cover-snake` si ya nada lo usa. Verificación: `execute_sql` (la fila tiene `cover = 'cover-serpentina'`, 12 filas de `serpentina` en `scores`, `max(score) = 1200 = games.best`), `get_advisors` (security) sin tablas sin RLS ni políticas de UPDATE/DELETE; la tarjeta y `/juegos/serpentina` muestran la portada nueva con 10 filas; `/games/serpentina/fruits.png` responde 200.
2. **Entidades y sprites.** Crear `lib/serpentina/entities.ts` (constantes, tipos, paleta) y `lib/serpentina/sprites.ts` (`FRUIT_SPRITES` portado de `sprites.js` sin `window`, y `FRUITS_SRC`). Verificación: `npx tsc --noEmit`, `npm run lint` y comprobar que `FRUIT_SPRITES` tiene 22 entradas con `y = 136` y `h = 160`.
3. **Motor.** Crear `lib/serpentina/engine.ts` con estado de instancia, acumulador de tick, bucle `requestAnimationFrame`, cola de giros, teclado en `window` solo con `running`, carga de imagen con fallback, `start/pause/resume/destroy` idempotentes y callbacks. Sin texto en el canvas. Verificación: `npx tsc --noEmit` y `npm run lint`; búsqueda en `lib/serpentina/` sin `document.`, `getElementById`, `localStorage`, `new Audio` ni `window.SPRITE_ATLAS`.
4. **Registro.** Añadir la entrada `serpentina` en `components/playable-games.ts`. Verificación: jugar una partida completa, guardar y ver la fila en `/salon` y en el detalle.
5. **Verificación final.** `npm run build`, `npm run lint`, recorrido en el navegador (biblioteca, detalle, salón, reproductor de SERPENTINA, de BLOQUE BUSTER, de CAÍDA y de ASTEROIDES) y consola sin errores. Reiniciar `next dev` si `proxy.ts` o `getGames` sirven un catálogo en caché.

---

## Acceptance criteria

- [ ] `npm run build` termina sin errores y `npm run lint` no reporta errores.
- [ ] La biblioteca sigue mostrando 9 tarjetas; SERPENTINA sigue en la posición 4, aparece al filtrar por ARCADE y muestra la portada `cover-serpentina`.
- [ ] `/juegos/serpentina` muestra la ficha y 10 filas de puntuaciones, y el #1 (1 200) coincide con "Mejor global".
- [ ] `/salon` tiene la pestaña de SERPENTINA con podio y 12 filas.
- [ ] `/juegos/serpentina/jugar` muestra la pantalla de inicio con los controles, y nada se mueve antes de pulsar Espacio.
- [ ] En la pantalla de inicio, PAUSA y FIN están desactivados.
- [ ] Las flechas y W A S D giran la serpiente; pulsar la dirección contraria a la actual no tiene efecto.
- [ ] Dos giros rápidos dentro de un mismo tick se ejecutan ambos, en orden, en ticks consecutivos.
- [ ] Jugar con las flechas, W A S D no desplaza la página.
- [ ] Después de pulsar PAUSA o REANUDAR con el ratón, Espacio no vuelve a activar el botón.
- [ ] La serpiente empieza con 3 celdas, hacia la derecha, y crece una celda por fruta comida.
- [ ] Comer una fruta suma 10 en el HUD; la fruta nueva aparece siempre en una celda libre.
- [ ] La fruta se dibuja con un sprite pixel-art de `fruits.png`, sin deformarse y sin suavizado; fruta distinta entre apariciones.
- [ ] Si `fruits.png` no está disponible (bloqueado en la pestaña de red), la fruta se dibuja como un núcleo magenta y la partida funciona igual.
- [ ] El intervalo de tick baja a 132 ms tras 5 frutas y no baja de 70 ms.
- [ ] El HUD muestra solo jugador y puntuación; no aparecen vidas ni nivel.
- [ ] El canvas no muestra marcador, texto de PAUSA ni de GAME OVER; solo rejilla, serpiente y fruta.
- [ ] El botón PAUSA y la tecla P detienen la partida y muestran "EN PAUSA"; ambos la reanudan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, que no se reanuda sola.
- [ ] Al reanudar, la serpiente sigue donde estaba, sin tick extra ni salto.
- [ ] Chocar con un muro abre el modal con la puntuación final, una sola vez.
- [ ] Chocar con el propio cuerpo abre el modal con la puntuación final, una sola vez.
- [ ] Moverse a la celda que acaba de dejar la cola no termina la partida.
- [ ] Llenar las 300 celdas abre el modal con 2 970 puntos, una sola vez.
- [ ] El botón FIN abre el mismo modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = 'serpentina'`, el nombre y la puntuación del modal; un nombre vacío se guarda como `INVITADO`.
- [ ] Sin conexión, el modal muestra el error y permite reintentar; tras guardar no se puede guardar dos veces la misma partida.
- [ ] Tras guardar, `/salon` y el detalle muestran la puntuación sin recargar a mano.
- [ ] Escribir espacios, la letra P, W A S D o flechas en el campo de iniciales no afecta al juego.
- [ ] JUGAR DE NUEVO empieza una partida con 0 puntos, 3 celdas y tick de 140 ms.
- [ ] Salir y volver a entrar al reproductor muestra la pantalla de inicio, sin velocidad duplicada ni errores en la consola.
- [ ] En un móvil emulado aparece el aviso de que hace falta teclado.
- [ ] ASTEROIDES, CAÍDA y BLOQUE BUSTER se comportan igual que antes y los otros 5 juegos mantienen el reproductor simulado.
- [ ] Una búsqueda en `lib/serpentina/` no encuentra `document.`, `getElementById`, `localStorage`, `new Audio` ni `window.SPRITE_ATLAS`.
- [ ] Existe solo `public/games/serpentina/fruits.png` como asset nuevo y `references/` no cambia.

---

## Decisions

- **Sí:** convertir el mock `serpentina` en lugar de crear una fila nueva. Decisión del usuario. Ya es ARCADE, verde, con textos que describen el juego, y evita un duplicado.
- **No:** fila nueva al final. Dejaría SERPENTINA como mock duplicado.
- **Sí:** conservar `title`, `short`, `long` y `plays`; portada nueva `cover-serpentina` con `/frontend-design`.
- **No:** reutilizar `cover-snake` ni reescribir los textos.
- **Sí:** juego diseñado desde cero siguiendo la estructura de CAÍDA y BLOQUE BUSTER. Sin referencia, el motor nace con el contrato.
- **Sí:** sprites de la fila pixel-art de `fruits.png`, una fruta al azar por aparición, con fallback neón. Decisión del usuario; es el único asset y entra por decisión explícita, en `public/games/serpentina/`.
- **No:** las filas vectorial y fotográfica; solo se usa la pixel-art, coherente con el estilo arcade.
- **No:** una sola fruta fija (manzana); descartada por el usuario por falta de variedad.
- **No:** solo neón sin sprites; descartada, los sprites son la razón de la spec.
- **Sí:** muros mortales. Decisión del usuario; encaja con «un movimiento en falso y se devora a sí misma» y con el Snake clásico.
- **No:** bordes que atraviesan (wrap).
- **Sí:** flechas y WASD, con P para pausar. Decisión del usuario; cola de 2 giros y sin giro de 180° para evitar muertes por pulsaciones rápidas.
- **Sí:** HUD solo de puntuación. Decisión del usuario; una sola vida y sin niveles. La velocidad sube internamente cada 5 frutas.
- **No:** vidas o nivel en el HUD, ni frutas/longitud.
- **Sí:** 10 puntos por fruta y semilla reescalada con `best = 1 200`. Decisión del usuario. El máximo real (2 970) hacía inalcanzable la semilla actual (7 820).
- **No:** puntos crecientes con la velocidad; se aleja del Snake clásico.
- **Sí:** cuadrícula 20×15 de 40 px, tick inicial 140 ms, −8 ms cada 5 frutas, mínimo 70 ms. Valores propuestos por la spec y aceptados junto con la puntuación.
- **Sí:** llenar el tablero también abre el modal. No hay celda libre para la fruta, la partida no puede continuar.
- **Sí:** sin sonido y solo aviso de teclado en táctil. Decisión del usuario; cada uno merece su propia spec.
- **Sí:** puntuaciones en `scores` con insert anónimo, RLS y constraints (SPEC 06). La semilla se actualiza con una migración (no se añaden ni se borran filas).
- **Sí:** motor en `lib/serpentina/`, separado de React; el bucle queda fuera del ciclo de render.
- **No:** `<iframe>` o script global desde `public/`; no integra HUD, pausa ni modal.
- **No:** reescribir el juego con estado de React; renderizaría en cada fotograma.
- **No:** cambiar `references/`; el PNG se copia, no se mueve.

---

## Risks

| Riesgo                                                                                                                                               | Mitigación                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Con `cacheComponents`, Next oculta la página con `<Activity>` en vez de desmontarla: los efectos se limpian y se repiten, pero el estado se conserva | Al limpiar el efecto, destruir el juego y devolver la fase a `ready` (ya en el reproductor).                                                                    |
| El doble montaje en desarrollo crea dos bucles                                                                                                       | `destroy` cancela el `requestAnimationFrame` y quita todos los listeners; es idempotente.                                                                       |
| Espacio activa el botón que tiene el foco                                                                                                            | `blur()` tras el clic y `preventDefault` en las teclas de juego.                                                                                                |
| Teclas atascadas al perder el foco                                                                                                                   | Vaciar la cola de giros al pausar.                                                                                                                              |
| Salto de tiempo al reanudar                                                                                                                          | Reiniciar la marca de tiempo del bucle en `resume`; `dt` limitado a 50 ms; máximo un tick por fotograma.                                                        |
| El id no cambia, pero la portada tarda en actualizarse (caché de `proxy.ts` de 5 min y `getGames` con `cacheLife("hours")`)                          | Reiniciar `next dev` o esperar; verificar en el paso 1.                                                                                                         |
| `best` fijo queda por debajo de una puntuación real y la ficha contradice al podio                                                                   | Se acepta (SPEC 06); con 1 200 es posible (máximo teórico 2 970). El cálculo va en otra spec.                                                                   |
| La imagen carga de forma asíncrona: si el motor se destruye antes de `onload`, escribiría en una instancia muerta, o la imagen falla                 | `destroy` anula `onload`/`onerror`; el dibujo comprueba `complete` y `naturalWidth` y cae al fallback neón.                                                     |
| Los sprites proceden de The Spriters Resource (juego Snake de Google); el arte es de un tercero y puede no tener licencia de uso comercial           | Los aporta el usuario y quedan registrados aquí; antes de publicar, revisar los derechos de uso o sustituirlos por arte propio (cambiar `sprites.ts` y el PNG). |
| Las frutas ocupan una celda de 40 px y los sprites tienen proporciones distintas (110–170 × 160)                                                     | Escalado con proporción conservada dentro de 36×36 px y centrado; verificación visual con las 22 frutas.                                                        |
| Giros rápidos que revierten la dirección en un tick (↑ y luego ← estando en →) matan a la serpiente contra sí misma                                  | Cola de giros validada contra la última dirección encolada; criterio de aceptación explícito.                                                                   |
| Posición de la fruta aleatoria cerca del final de la partida: elegir celdas al azar hasta acertar puede tardar                                       | Elegir entre la lista de celdas libres (no reintentos); llenar el tablero cierra la partida.                                                                    |
| Reescalar la semilla con `update` sobre `scores`: `anon` no tiene UPDATE por RLS y la migración corre como administrador                             | Solo `apply_migration`; no se añaden políticas de UPDATE ni se usa `service_role`; `get_advisors` lo confirma en el paso 1.                                     |
| El texto `long` menciona «núcleos magenta» pero la comida son frutas                                                                                 | Se acepta; alinear los textos va en otra spec.                                                                                                                  |

---

## What is **not** in this spec

- Sonido.
- Controles táctiles.
- Vidas, niveles y estadísticas extra en el HUD.
- Variantes de jugabilidad (wrap, obstáculos, frutas especiales).
- Autenticación y anti-trampas.
- `best` y `plays` calculados desde `scores`.
- Otros juegos jugables.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
