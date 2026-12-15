# SPEC NN — Juego <TÍTULO> jugable con leaderboard

> **Status:** <palabra de borrador usada por las specs existentes>
> **Depends on:** SPEC 05, SPEC 06<, SPEC XX si el registro ya existe>
> **Date:** <fecha del contexto de la sesión>
> **Objective:** <UNA frase: portar/crear <TÍTULO> como juego jugable en `/juegos/<id>/jugar` con HUD, modal y puntuaciones en Supabase.>

---

## Por qué existe este spec

<Qué juego es, de dónde viene (`references/started-games/<carpeta>` o diseño nuevo), qué problemas tiene el original para vivir en React (globals, listeners, marcador propio, bucle sin parada…) y qué aporta a la plataforma.>

---

## Scope

**In:**

- <Fila nueva `<id>` en `games` (posición `sort_order = N`) | conversión del mock `<id>` en jugable>.
- Portada `cover-<id>` en CSS, con `/frontend-design`.
- Port/implementación a TypeScript en `lib/<id>/` sin dependencias de React.
- <Registro genérico: `lib/playable.ts`, `components/game-canvas.tsx`, `components/playable-games.ts`; migración de ASTEROIDES.> <!-- paso 0, solo si el registro no existe -->
- Entrada en el registro con controles y HUD (`lives`/`level` según el juego).
- 12 puntuaciones semilla en `scores`; la más alta igual a `best`.
- Guardado de la puntuación desde el modal FIN DEL JUEGO (ya implementado en el reproductor).
- Aviso de teclado en dispositivos táctiles.
- <Otros puntos específicos del juego.>

**Out of scope (para futuras specs):**

- Sonido <salvo decisión explícita>.
- Controles táctiles.
- Autenticación y anti-trampas.
- `best` y `plays` calculados.
- Tests automatizados.
- <Cambios de jugabilidad / otros juegos / lo que se descartó en las preguntas.>

---

## Data model

Fila en `games` (<insert | sin cambios>):

```ts
{
  id: "<id>",
  title: "<TÍTULO>",
  short: "<...>",
  long: "<...>",
  cat: "<ARCADE|PUZZLE|SHOOTER|VERSUS>",
  cover: "cover-<id>",
  color: "<cyan|magenta|yellow|green>",
  best: <N>,
  plays: "<N.NK>",
  // sort_order: <N>
}
```

API del motor, en `lib/<id>/engine.ts` (sin dependencias de React):

```ts
export function createXGame(
  canvas: HTMLCanvasElement,
  callbacks: GameCallbacks,
): GameEngine;
```

Entrada del registro:

```ts
"<id>": {
  create: createXGame,
  controls: [ { keys: ["←", "→"], action: "..." }, ... ],
  hud: { lives: <bool>, level: <bool> },
}
```

Convenciones: resolución lógica <W>×<H> (4:3); todo el estado dentro de la instancia; constantes del original conservadas; <reglas de puntuación>.

---

## Implementation plan

0. <Solo si el registro no existe> Crear `lib/playable.ts`, `components/game-canvas.tsx` y `components/playable-games.ts`; migrar ASTEROIDES y quitar `game.id === "asteroides"` de `game-player.tsx`. Verificación: `npx tsc --noEmit`, `npm run lint` y ASTEROIDES se comporta igual.
1. Migración en Supabase (`apply_migration`): <insert del juego> y semilla de 12 puntuaciones. Añadir `.cover-<id>` en `app/globals.css` con `/frontend-design`. Verificación: `execute_sql` (12 filas, `max(score) = best`), `get_advisors`; la tarjeta aparece en la biblioteca y `/juegos/<id>` muestra la ficha con 10 filas.
2. Crear `lib/<id>/entities.ts` con las clases del original portadas a TypeScript. Verificación: `npx tsc --noEmit` y `npm run lint`.
3. Crear `lib/<id>/engine.ts` con estado, bucle, teclado y callbacks; quitar marcador, GAME OVER y reinicio del canvas. Verificación: `npx tsc --noEmit` y `npm run lint`.
4. Registrar el juego en `components/playable-games.ts`. Verificación: jugar una partida completa, guardar y ver la fila en `/salon` y en el detalle.
5. Verificación final: `npm run build`, `npm run lint`, recorrido en el navegador y consola sin errores.

---

## Acceptance criteria

- [ ] `npm run build` termina sin errores y `npm run lint` no reporta errores.
- [ ] La biblioteca muestra <N> tarjetas; <ID> está en la posición <N> y aparece al filtrar por <CAT>.
- [ ] `/juegos/<id>` muestra la ficha y 10 filas de puntuaciones, y el #1 coincide con "Mejor global".
- [ ] `/salon` tiene la pestaña de <TÍTULO> con podio y 12 filas.
- [ ] `/juegos/<id>/jugar` muestra la pantalla de inicio con los controles, y nada se mueve ni se pierden vidas antes de pulsar Espacio.
- [ ] En la pantalla de inicio, PAUSA y FIN están desactivados.
- [ ] <Controles del juego> funcionan como en el original.
- [ ] Jugar con las teclas del juego no desplaza la página.
- [ ] Después de pulsar PAUSA o REANUDAR con el ratón, Espacio no vuelve a activar el botón.
- [ ] <Reglas de puntuación específicas del juego suman los puntos esperados en el HUD.>
- [ ] <El HUD muestra solo las estadísticas declaradas (vidas/nivel).>
- [ ] El canvas no muestra marcador, vidas, nivel ni texto de GAME OVER.
- [ ] El botón PAUSA y la tecla P detienen la partida y muestran "EN PAUSA"; ambos la reanudan.
- [ ] Cambiar de pestaña o de ventana pausa la partida, que no se reanuda sola.
- [ ] Al reanudar, el juego sigue donde estaba, sin saltos.
- [ ] <La condición de fin de partida> abre el modal con la puntuación final.
- [ ] El botón FIN abre el mismo modal con la puntuación actual.
- [ ] GUARDAR PUNTUACIÓN crea una fila en `scores` con `game_id = '<id>'`, el nombre y la puntuación del modal; un nombre vacío se guarda como `INVITADO`.
- [ ] Sin conexión, el modal muestra el error y permite reintentar; tras guardar no se puede guardar dos veces la misma partida.
- [ ] Tras guardar, `/salon` y el detalle muestran la puntuación sin recargar a mano.
- [ ] Escribir espacios o la letra P en el campo de iniciales no afecta al juego.
- [ ] JUGAR DE NUEVO empieza una partida con 0 puntos y el estado inicial.
- [ ] Salir y volver a entrar al reproductor muestra la pantalla de inicio, sin velocidad duplicada ni errores en la consola.
- [ ] En un móvil emulado aparece el aviso de que hace falta teclado.
- [ ] ASTEROIDES se comporta igual que antes y los demás juegos mantienen el reproductor simulado.
- [ ] <Paso 0: no queda `game.id === "asteroides"` ni `components/asteroids-game.tsx`.>

---

## Decisions

- **Sí / No:** <cada decisión del usuario, con justificación breve; incluir las descartadas.>
- **Sí:** motor en `lib/<id>/`, separado de React; el bucle queda fuera del ciclo de render.
- **No:** `<iframe>` o `game.js` desde `public/`; no integra HUD, pausa ni modal.
- **No:** reescribir el juego con estado de React; renderizaría en cada fotograma.
- **Sí:** HUD y modal de la plataforma sustituyen a los del canvas.
- **Sí:** registro genérico de juegos jugables en lugar de condiciones por `id`.
- **Sí:** puntuaciones en `scores` con insert anónimo, RLS y constraints (SPEC 06).
- **No:** cambiar `references/`.
- <Más decisiones específicas.>

---

## Risks

| Riesgo                                                                                                                                               | Mitigación                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Con `cacheComponents`, Next oculta la página con `<Activity>` en vez de desmontarla: los efectos se limpian y se repiten, pero el estado se conserva | Al limpiar el efecto, destruir el juego y devolver la fase a `ready` (ya en el reproductor). |
| El doble montaje en desarrollo crea dos bucles                                                                                                       | `destroy` cancela el `requestAnimationFrame` y quita todos los listeners.                    |
| Espacio activa el botón que tiene el foco                                                                                                            | `blur()` tras el clic y `preventDefault` en las teclas de juego.                             |
| Teclas atascadas al perder el foco                                                                                                                   | Vaciar el estado del teclado al pausar.                                                      |
| Salto de tiempo al reanudar                                                                                                                          | Reiniciar la marca de tiempo del bucle en `resume`.                                          |
| El id nuevo devuelve 404 o no aparece justo tras la migración (caché de `proxy.ts` de 5 min y `getGames` con `cacheLife("hours")`)                   | Reiniciar `next dev` o esperar; verificar en el paso 1.                                      |
| `best` fijo queda por debajo de una puntuación real y la ficha contradice al podio                                                                   | Se acepta (SPEC 06); el cálculo va en otra spec.                                             |
| <Riesgos propios del original: globals, sonido, tiempo fijo, sprites…>                                                                               | <Mitigación.>                                                                                |

---

## What is **not** in this spec

- Sonido <si aplica>.
- Controles táctiles.
- Autenticación y anti-trampas.
- `best` y `plays` calculados desde `scores`.
- Otros juegos jugables.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
