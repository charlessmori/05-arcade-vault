# SPEC 05 — Juego ASTEROIDES jugable

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 02
> **Date:** 2026-12-08
> **Objective:** Portar el juego de `references/started-games/02-asteroids` a la plataforma como un juego nuevo llamado ASTEROIDES, jugable en `/juegos/asteroides/jugar` con el HUD y el modal de fin del reproductor.

---

## Por qué existe este spec

Es el primer juego real de Arcade Vault. El reproductor de SPEC 01 simula la partida, y este spec lo conecta con un juego de verdad. El original es un script global (`game.js`) que busca el canvas por `id`, registra teclas en `window` sin quitarlas, dibuja su propio marcador y nunca se detiene. Para vivir dentro de React tiene que poder crearse, pausarse, reiniciarse y destruirse.

---

## Scope

**In:**

- Entrada nueva `asteroides` en el catálogo, en primera posición. ROCAS no cambia.
- Portada nueva `cover-asteroides` en CSS, con el estilo del juego original.
- Port de `game.js` a TypeScript, sin cambiar la jugabilidad: nave, disparos, asteroides que se dividen, partículas, 3 vidas, invencibilidad al reaparecer, niveles y power-up de disparo triple.
- Aspecto original: vectores blancos sobre negro, llama naranja y power-up cian.
- Componente React que monta el juego en la pantalla CRT del reproductor.
- HUD de la plataforma (puntuación, vidas, nivel) alimentado por el juego.
- El canvas solo dibuja la acción y el contador del disparo triple.
- Pantalla de inicio con los controles; la partida empieza al pulsar Espacio.
- Pausa con el botón PAUSA, con la tecla P y automática al ocultar la pestaña o perder el foco la ventana.
- El botón FIN y la pérdida de la última vida abren el modal "FIN DEL JUEGO".
- La puntuación se guarda en `localStorage["av_scores"]`, como hasta ahora.
- Aviso en dispositivos táctiles: hace falta un teclado.
- Mejor puntuación, partidas y tablas de ASTEROIDES con datos mock.

**Out of scope (para futuras specs):**

- Puntuaciones en Supabase.
- Mostrar `av_scores` en el detalle o en el salón.
- Controles táctiles.
- Sonido.
- OVNIs, niveles nuevos u otros cambios de jugabilidad.
- Rediseño del juego con la paleta neón.
- Hacer jugables ROCAS u otros juegos.
- Tests automatizados.

---

## Data model

Entrada nueva en `lib/games.ts`, al principio de `GAMES`:

```ts
{
  id: "asteroides",
  title: "ASTEROIDES",
  short: "Rompe asteroides y sobrevive al campo de rocas.",
  long: "Pilota una nave en un espacio sin bordes. Dispara a los asteroides para partirlos en fragmentos más pequeños y rápidos. Recoge el disparo triple y aguanta con tus 3 vidas nivel tras nivel.",
  cat: "SHOOTER",
  cover: "cover-asteroides",
  color: "cyan",
  best: 32600,
  plays: "1.2K",
}
```

API del juego, en `lib/asteroids/engine.ts` (sin dependencias de React):

```ts
export type AsteroidsStats = { score: number; lives: number; level: number };

export type AsteroidsCallbacks = {
  onStats: (stats: AsteroidsStats) => void; // solo cuando cambia algún valor
  onGameOver: (score: number) => void; // una vez por partida
};

export type AsteroidsGame = {
  start: () => void; // partida nueva desde cero; sirve también para reiniciar
  pause: () => void;
  resume: () => void;
  destroy: () => void; // cancela el bucle y quita los listeners
};

export function createAsteroidsGame(
  canvas: HTMLCanvasElement,
  callbacks: AsteroidsCallbacks,
): AsteroidsGame;
```

Fases de la partida en el reproductor:

```ts
type Phase = "ready" | "playing" | "paused" | "over";
```

Convenciones:

- Resolución lógica fija de 800×600. El canvas se escala con CSS al 100 % de `.crt-screen`, que ya es 4:3.
- Todo el estado de la partida vive dentro de cada instancia. No hay variables globales de módulo.
- Se conservan las constantes del original. Puntos: grande 20, mediano 50, pequeño 100.
- No cambia el formato de `av_scores`; las entradas usan `game: "asteroides"`.

---

## Implementation plan

1. Añadir la entrada `asteroides` en `lib/games.ts` y la clase `cover-asteroides` en `app/globals.css`, usando la skill `/frontend-design`. Verificación: la tarjeta sale primera y `/juegos/asteroides` muestra la ficha. El reproductor sigue simulado.
2. Crear `lib/asteroids/entities.ts` con las clases `Bullet`, `Asteroid`, `PowerUp`, `Ship` y `Particle` portadas a TypeScript; `draw` recibe el contexto 2D. Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
3. Crear `lib/asteroids/engine.ts` con el estado, el bucle, el teclado y los callbacks. Se quitan el marcador y el GAME OVER del canvas, y el reinicio con Espacio. Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
4. Crear `components/asteroids-game.tsx`, un Client Component que crea el juego en un efecto y lo destruye al limpiar. En `components/game-player.tsx`, usarlo cuando `game.id === "asteroides"`, conectar HUD y modal y desactivar la puntuación simulada para ese juego. Verificación: se puede jugar una partida completa y guardar la puntuación.
5. Añadir las fases en `components/game-player.tsx`: pantalla de inicio, pausa con botón, tecla P y pérdida de foco, y reinicio desde JUGAR DE NUEVO. Usar `/frontend-design` para la pantalla de inicio. Verificación: cada transición funciona y la partida no avanza en `ready`, `paused` ni `over`.
6. Añadir el aviso para dispositivos táctiles con la media query `(hover: none) and (pointer: coarse)`. Verificación: aparece al emular un móvil, no aparece en escritorio y `npm run build` pasa.

---

## Acceptance criteria

- [ ] `npm run build` termina sin errores y `npm run lint` no reporta errores.
- [ ] La biblioteca muestra 9 tarjetas y ASTEROIDES es la primera; con el chip SHOOTER aparece junto a INVASORES y ROCAS.
- [ ] ASTEROIDES aparece en los juegos de la portada y es la pestaña por defecto de `/salon`.
- [ ] `/juegos/asteroides` muestra la ficha y 10 filas de puntuaciones.
- [ ] `/juegos/asteroides/jugar` muestra la pantalla de inicio con los controles, y nada se mueve ni se pierden vidas antes de pulsar Espacio.
- [ ] En la pantalla de inicio, PAUSA y FIN están desactivados.
- [ ] Las flechas izquierda y derecha rotan la nave, la flecha arriba propulsa y Espacio dispara.
- [ ] Jugar con las flechas y Espacio no desplaza la página.
- [ ] Después de pulsar PAUSA o REANUDAR con el ratón, Espacio dispara y no vuelve a activar el botón.
- [ ] Destruir un asteroide grande, mediano o pequeño suma 20, 50 o 100 puntos en el HUD.
- [ ] El HUD resta una vida al chocar y sube el nivel al limpiar todos los asteroides.
- [ ] El disparo triple aparece como máximo una vez por nivel y dura 5 segundos.
- [ ] El canvas no muestra marcador, vidas, nivel ni texto de GAME OVER.
- [ ] El botón PAUSA y la tecla P detienen la partida y muestran "EN PAUSA"; ambos la reanudan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, que no se reanuda sola.
- [ ] Al reanudar, nave y asteroides siguen donde estaban, sin saltos.
- [ ] Al perder la tercera vida se abre el modal con la puntuación final.
- [ ] El botón FIN abre el mismo modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN añade a `av_scores` una entrada con `game: "asteroides"`.
- [ ] Escribir espacios o la letra P en el campo de iniciales no afecta al juego.
- [ ] JUGAR DE NUEVO empieza una partida con 0 puntos, 3 vidas y nivel 1.
- [ ] Salir y volver a entrar al reproductor muestra la pantalla de inicio, sin velocidad duplicada ni errores en la consola.
- [ ] En un móvil emulado aparece el aviso de que hace falta teclado.
- [ ] Los otros 8 juegos mantienen el reproductor simulado.

---

## Decisions

- **Sí:** juego nuevo `asteroides`. Decisión del usuario.
- **No:** reutilizar o renombrar ROCAS. Decisión del usuario.
- **Sí:** port a TypeScript en `lib/asteroids/`, separado de React. El bucle queda fuera del ciclo de render.
- **No:** `<iframe>` o `game.js` desde `public/`. No permite integrar bien el HUD, la pausa ni el modal.
- **No:** reescribir el juego con estado de React. Renderizaría en cada fotograma.
- **Sí:** `lib/asteroids/` y no `lib/games/`. Ya existe `lib/games.ts` y los nombres se confundirían.
- **Sí:** el HUD y el modal de la plataforma sustituyen a los del canvas. Decisión del usuario.
- **Sí:** aspecto original. Decisión del usuario.
- **Sí:** solo teclado, con aviso en táctil. Decisión del usuario.
- **Sí:** puntuaciones en `av_scores`. Decisión del usuario; Supabase va en otro spec.
- **Sí:** datos mock en detalle y salón, como los demás juegos. Evita diseñar estados vacíos.
- **Sí:** pantalla de inicio y pausa por botón, tecla P y pérdida de foco. Decisión del usuario.
- **Sí:** JUGAR DE NUEVO arranca directamente, sin volver a la pantalla de inicio. El clic ya indica que el jugador está listo.
- **Sí:** condición por `id` en `game-player.tsx`. Con un solo juego real, un registro de juegos sería prematuro.
- **No:** cambiar `references/`. Queda como referencia del original.

---

## Risks

| Riesgo                                                                                                                                               | Mitigación                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Con `cacheComponents`, Next oculta la página con `<Activity>` en vez de desmontarla: los efectos se limpian y se repiten, pero el estado se conserva | Al limpiar el efecto, destruir el juego y devolver la fase a `ready`. Leer `node_modules/next/dist/docs/01-app/02-guides/preserving-ui-state.md`. |
| El doble montaje en desarrollo crea dos bucles                                                                                                       | `destroy` cancela el `requestAnimationFrame` y quita todos los listeners.                                                                         |
| Espacio activa el botón que tiene el foco                                                                                                            | Quitar el foco al botón tras el clic y llamar a `preventDefault` mientras se juega.                                                               |
| Teclas atascadas al perder el foco                                                                                                                   | Vaciar el estado del teclado al pausar.                                                                                                           |
| Salto de tiempo al reanudar                                                                                                                          | Reiniciar la marca de tiempo del bucle en `resume`.                                                                                               |

---

## What is **not** in this spec

- Puntuaciones reales ni Supabase.
- Controles táctiles y sonido.
- Cambios de jugabilidad o de diseño del juego.
- Otros juegos jugables.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
