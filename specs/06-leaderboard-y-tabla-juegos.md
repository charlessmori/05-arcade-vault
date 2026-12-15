# SPEC 06 — Leaderboard y tabla de juegos en Supabase

> **Status:** Implementado
> **Depends on:** SPEC 01, SPEC 04, SPEC 05
> **Date:** 2026-12-14
> **Objective:** Mover el catálogo de juegos y las puntuaciones a las tablas `games` y `scores` de Supabase, mostrar el leaderboard real en `/salon` y en el detalle del juego, y guardar en `scores` las puntuaciones de ASTEROIDES.

---

## Por qué existe este spec

Hoy el catálogo vive en el array `GAMES` de `lib/games.ts` y las tablas de puntuaciones son datos falsos generados por `seededScores`. La plataforma existe para competir por puntos, y SPEC 05 ya tiene un juego jugable cuya puntuación se pierde en `localStorage["av_scores"]`, donde nadie la ve. SPEC 04 dejó los clientes de Supabase listos y la base sin tablas. Este spec es el primer uso real de esa conexión.

---

## Scope

**In:**

- Tabla `games` en Supabase con los 9 juegos actuales, incluidos `best` y `plays` como columnas fijas.
- Tabla `scores` en Supabase con RLS, constraints y datos semilla.
- Migración aplicada con el MCP de Supabase (`apply_migration`).
- El catálogo se lee de `games` en la portada, la biblioteca, el detalle y el reproductor. El array `GAMES` se elimina.
- Cliente de lectura sin cookies en `lib/supabase/public.ts`, para poder leer en `generateStaticParams` y con `cacheComponents`.
- `/salon` muestra el podio y las 12 mejores puntuaciones reales de cada juego.
- `/juegos/[id]` muestra las 10 mejores puntuaciones reales.
- El modal FIN DEL JUEGO inserta la puntuación en `scores` desde el navegador, con estados de guardando, guardado y error con reintento.
- Se retira `av_scores`: `appendScore`, `saveScore`, `SCORES_KEY` y `SavedScore` desaparecen.
- Se elimina `seededScores` de `lib/scores.ts`.
- Estado vacío del salón y del detalle cuando un juego tiene menos de 3 puntuaciones.

**Out of scope (para futuras specs):**

- Autenticación real y asociar puntuaciones a un usuario; `av_user` y `SessionProvider` siguen igual.
- Anti-trampas: validar en servidor que la puntuación es legítima, Edge Functions o limitación de ritmo.
- Calcular `best` y `plays` desde `scores`; seguirán siendo columnas fijas.
- Realtime: el leaderboard no se actualiza solo.
- Paginación, filtros por fecha y vista "tu mejor marca".
- Hacer jugables otros juegos; solo ASTEROIDES guarda puntuaciones reales.
- Tipos generados desde la base de datos.
- Panel de administración del catálogo.
- Tests automatizados.

---

## Data model

Tablas nuevas en el esquema `public`:

```sql
games (
  id          text primary key,               -- "asteroides", "bloque-buster", ...
  title       text not null,
  short       text not null,
  long        text not null,
  cat         text not null check (cat in ('ARCADE','PUZZLE','SHOOTER','VERSUS')),
  cover       text not null,                  -- clase CSS, p. ej. "cover-asteroides"
  color       text not null check (color in ('cyan','magenta','yellow','green')),
  best        integer not null,               -- valor fijo, no calculado
  plays       text not null,                  -- texto fijo, p. ej. "12.4K"
  sort_order  integer not null unique         -- ASTEROIDES = 1; conserva el orden actual
)

scores (
  id          bigint generated always as identity primary key,
  game_id     text not null references games (id),
  name        text not null check (char_length(btrim(name)) between 1 and 10),
  score       integer not null check (score between 0 and 9999999),
  created_at  timestamptz not null default now()
)
-- índice: (game_id, score desc)
```

RLS activado en las dos tablas:

| Tabla    | Política                                                                     |
| -------- | ---------------------------------------------------------------------------- |
| `games`  | `SELECT` para `anon` y `authenticated`. Sin escritura.                       |
| `scores` | `SELECT` e `INSERT` para `anon` y `authenticated`. Sin `UPDATE` ni `DELETE`. |

Datos semilla:

- Los 9 juegos con los mismos valores que hoy tiene `lib/games.ts`.
- 12 puntuaciones por juego (108 filas) con los nombres de la lista `PLAYERS` de `lib/scores.ts` y fechas de 2026.
- La puntuación más alta de cada juego es igual a `games.best`, para que "Mejor global" y el puesto #1 coincidan.

Tipos TypeScript, escritos a mano:

```ts
// lib/games.ts (importable desde el cliente: solo tipos y CATS)
export type Game = {/* igual que hoy */};

// lib/catalog.ts (solo servidor, con "use cache")
export function getGames(): Promise<Game[]>; // ordenados por sort_order
export function getGame(id: string): Promise<Game | undefined>;

// lib/scores.ts
export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string;
}; // date "DD/MM/YYYY"
export function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]>;
```

Convenciones:

- Las lecturas usan `createPublicClient()` de `lib/supabase/public.ts`, sin cookies y con la clave publicable.
- La inserción usa `createClient()` de `lib/supabase/client.ts`.
- `CATS` y los tipos `GameCategory` y `GameColor` se quedan en `lib/games.ts`.
- Un nombre vacío en el modal se guarda como `INVITADO`.
- No se usa la clave `service_role` en el código de la app.

---

## Implementation plan

1. Aplicar con `apply_migration` la creación de `games` y `scores`, RLS, políticas, constraints e índice, y con una segunda migración los datos semilla. Verificación: `list_tables` muestra las dos tablas con RLS; `execute_sql` devuelve 9 juegos, 12 filas por juego y `max(score) = games.best` en cada uno; `get_advisors` (security) no reporta tablas sin RLS. La app no cambia.
2. Leer `node_modules/next/dist/docs/01-app` sobre `cacheComponents`, `use cache` y obtención de datos. Crear `lib/supabase/public.ts` con `createPublicClient()` y crear `lib/catalog.ts` con `getGames()` y `getGame()` asíncronas, dejando `GAMES` en `lib/games.ts`. Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
3. Migrar los consumidores del catálogo y eliminar el array `GAMES`:
   - `app/page.tsx`, `app/games/page.tsx` y `components/library.tsx` (recibe los juegos por props).
   - `app/juegos/[id]/page.tsx` y `app/juegos/[id]/jugar/page.tsx`, incluido `generateStaticParams`.
   - `components/hall-of-fame.tsx` (recibe los juegos por props).
   - `proxy.ts`: sustituye el `Set` de ids construido con `GAMES` por una consulta de los ids a `games` con `createPublicClient()`, guardados en memoria unos minutos. Mantiene el 404 para ids desconocidos.
     Verificación: `npm run build` pasa y la biblioteca muestra las mismas 9 tarjetas, ASTEROIDES primera.
4. Añadir `getTopScores` en `lib/scores.ts` y eliminar `seededScores`. En `/juegos/[id]` mostrar el top 10 real. En `/salon` cargar en el servidor el top 12 de cada juego y pasarlo a `HallOfFame`; eliminar el bloque mock "TU MEJOR MARCA" y añadir el estado vacío. Verificación: el detalle y el salón muestran los datos semilla y el #1 coincide con "Mejor global".
5. En `components/game-player.tsx`, sustituir `saveScore` por un insert en `scores` con estados `idle`, `saving`, `saved` y `error`. Eliminar `appendScore`, `saveScore`, `SCORES_KEY` y `SavedScore` de `lib/session.ts` y `components/session-provider.tsx`. Llamar a `router.refresh()` tras guardar. Usar `/frontend-design` para el mensaje de error y el estado del botón. Verificación: jugar una partida, guardar y ver la fila en `/salon` y en el detalle.
6. Comprobar que no quedan referencias a `GAMES`, `seededScores`, `av_scores` ni `saveScore`. Verificación: `npm run build` y `npm run lint` pasan.

---

## Acceptance criteria

- [ ] `npm run build` termina sin errores y `npm run lint` no reporta errores.
- [ ] La base de Supabase tiene las tablas `public.games` y `public.scores`, ambas con RLS activado.
- [ ] `games` tiene 9 filas y `scores` tiene al menos 108.
- [ ] `get_advisors` (security) no reporta tablas sin RLS ni políticas permisivas de `UPDATE` o `DELETE`.
- [ ] Un `UPDATE` o `DELETE` sobre `scores` con la clave publicable es rechazado.
- [ ] Un `INSERT` con nombre vacío, de más de 10 caracteres o con puntuación negativa es rechazado por la base de datos.
- [ ] Un `INSERT` en `games` con la clave publicable es rechazado.
- [ ] La biblioteca muestra 9 tarjetas y ASTEROIDES es la primera; los chips de categoría filtran igual que antes.
- [ ] La portada sigue mostrando sus 6 juegos de vista previa.
- [ ] `/juegos/asteroides` muestra 10 filas de puntuaciones, ordenadas de mayor a menor.
- [ ] En `/juegos/[id]`, el puesto #1 coincide con "Mejor global" en los 9 juegos.
- [ ] `/salon` muestra podio y 12 filas para cada una de las 9 pestañas, y la pestaña por defecto es ASTEROIDES.
- [ ] `/salon` ya no muestra el bloque "TU MEJOR MARCA".
- [ ] Un juego con menos de 3 puntuaciones muestra un mensaje de estado vacío en lugar del podio.
- [ ] GUARDAR PUNTUACIÓN en ASTEROIDES crea una fila en `scores` con `game_id = 'asteroides'`, el nombre y la puntuación del modal.
- [ ] Un nombre vacío en el modal se guarda como `INVITADO`.
- [ ] Mientras se guarda el botón está desactivado, y tras guardar no se puede guardar dos veces la misma partida.
- [ ] Sin conexión, el modal muestra un mensaje de error y el botón permite reintentar.
- [ ] Tras guardar una puntuación, `/salon` y el detalle de ASTEROIDES la muestran sin recargar a mano la página.
- [ ] `localStorage` ya no recibe la clave `av_scores` al guardar.
- [ ] Una búsqueda en el código no encuentra `GAMES`, `seededScores`, `SCORES_KEY` ni `saveScore`.
- [ ] Los otros 8 juegos mantienen el reproductor simulado.
- [ ] No hay errores en la consola al navegar por portada, biblioteca, detalle, salón y reproductor.

---

## Decisions

- **Sí:** tabla `games` en Supabase como fuente única del catálogo. Decisión del usuario. Con `scores` necesita clave foránea, y dos fuentes de verdad se desincronizarían.
- **No:** mantener `lib/games.ts` como catálogo y usar `games` solo para la clave foránea.
- **Sí:** `getGames()` y `getGame()` en `lib/catalog.ts`, solo servidor. Decisión del usuario durante la implementación. `lib/games.ts` lo importan Client Components (`CATS`, tipos) y un módulo que importa `next/cache` rompe el build en el cliente.
- **No:** mover `CATS` para dejar las funciones en `lib/games.ts`. Toca más archivos sin ganar nada.
- **Sí:** `proxy.ts` consulta los ids a `games` con caché en memoria. Decisión del usuario durante la implementación. Mantiene el 404 correcto sin duplicar la lista de juegos.
- **No:** lista fija de ids en el proxy (se desincroniza de la tabla) ni quitar la validación (vuelve el 200 en ids desconocidos).
- **No:** una "tabla de juegos" solo visual en la interfaz.
- **Sí:** leaderboard real en `/salon` y en el detalle del juego. Decisión del usuario.
- **Sí:** guardar la puntuación en Supabase desde el modal de ASTEROIDES. Decisión del usuario. Sin esto, retirar `av_scores` dejaría el juego sin ningún registro.
- **Sí:** insert anónimo con RLS y constraints, sin Edge Function. Decisión del usuario. Se acepta que un cliente manipulado pueda enviar puntuaciones falsas; el anti-trampas va con la autenticación.
- **No:** Edge Function de validación. Añade despliegue y no resuelve el problema de fondo sin una partida verificable.
- **Sí:** datos semilla en la base de datos y retirar `av_scores`. Decisión del usuario. El salón no queda vacío y no hay dos lugares donde guardar.
- **No:** mantener `av_scores` como respaldo. Duplica la lógica.
- **Sí:** `best` y `plays` como columnas fijas de `games`. Decisión del usuario. Evita vistas y agregados en esta spec.
- **Sí:** la puntuación semilla más alta de cada juego es igual a `best`. Así la ficha y el podio no se contradicen.
- **Sí:** cliente de lectura sin cookies en `lib/supabase/public.ts`. El cliente de `server.ts` usa `cookies()`, que no se puede llamar desde `generateStaticParams` y vuelve dinámica la página.
- **Sí:** el top 12 de los 9 juegos se carga en el servidor y se pasa a `HallOfFame`. Evita fetch en el cliente al cambiar de pestaña; son 9 consultas pequeñas en paralelo.
- **Sí:** eliminar el bloque mock "TU MEJOR MARCA". Es un dato inventado y sin identidad real no se puede calcular; vuelve con la spec de autenticación.
- **Sí:** nombre vacío se guarda como `INVITADO`, igual que el valor por defecto del reproductor.
- **Sí:** migraciones aplicadas con `apply_migration` y sin archivos SQL en el repositorio. El historial queda en Supabase (`list_migrations`).
- **Sí:** tipos escritos a mano. Los tipos generados quedan para otra spec.
- **No:** incrementar `plays` al guardar una puntuación. Es un texto fijo como "12.4K".

---

## Risks

| Riesgo                                                                                 | Mitigación                                                                                                                          |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Cualquiera puede insertar puntuaciones falsas con la clave publicable                  | Constraints de nombre y rango; sin `UPDATE` ni `DELETE`. El anti-trampas queda para la spec de autenticación.                       |
| `best` fijo queda por debajo de una puntuación real y la ficha contradice al podio     | Se acepta en esta spec. El cálculo desde `scores` va en otra.                                                                       |
| Con `cacheComponents`, la caché del router muestra un leaderboard antiguo tras guardar | `router.refresh()` tras guardar; verificar en el criterio de aceptación de guardado.                                                |
| El catálogo asíncrono rompe `generateStaticParams` o el prerenderizado en el build     | Cliente sin cookies; leer la documentación de `cacheComponents` antes de escribir código y comprobar `npm run build`.               |
| La base de datos no responde en la compilación o en la navegación                      | Los datos de `games` no tienen respaldo local, así que el build falla de forma visible. Revisar variables de entorno en el hosting. |
| El esquema no queda versionado en git                                                  | Historial en `list_migrations`. Si se adopta la CLI de Supabase, se exporta en otra spec.                                           |
| El podio se rompe con menos de 3 filas                                                 | Estado vacío explícito, con criterio de aceptación.                                                                                 |

---

## What is **not** in this spec

- Autenticación y puntuaciones asociadas a un usuario.
- Anti-trampas, Edge Functions o limitación de ritmo.
- `best` y `plays` calculados desde `scores`.
- Realtime, paginación y filtros del leaderboard.
- Otros juegos jugables.
- Tipos generados de la base de datos.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
