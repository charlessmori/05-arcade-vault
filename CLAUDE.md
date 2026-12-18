# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Arcade Vault: plataforma online para jugar y competir por las puntuaciones más altas (ver `README.md`, en español). Next.js (App Router) + Supabase + Resend. El proyecto sigue Spec Driven Design: cada funcionalidad nace como una spec en `specs/` y se implementa con `/spec-impl`.

Estado actual: home/landing, biblioteca, detalle de juego, reproductor, salón de la fama, auth simulada, página "Acerca de" con formulario de contacto, catálogo y leaderboard en Supabase, y **4 juegos jugables** (ASTEROIDES, CAÍDA, BLOQUE BUSTER, SERPENTINA). El resto del catálogo son mocks con reproductor simulado.

No test runner is configured. Verificación = `npm run lint`, `npm run build` y prueba manual en el navegador (Playwright MCP).

## Commands

```bash
npm run dev      # dev server (http://localhost:3000)
npm run build    # production build
npm run start    # serve production build
npm run lint     # eslint (flat config, eslint.config.mjs)
npm run format   # prettier --write .
```

## Skills

- **Utiliza siempre `/frontend-design`** para diseñar la interfaz de usuario (incluidas las portadas `.cover-<id>` de cada juego).
- `/spec` — redacta una spec en `specs/NN-slug.md` (plantilla en `.claude/skills/spec/template.md`).
- `/spec-impl` — implementa una spec en una rama `spec-NN-slug`. `specs/.spec-config.yml` tiene `AutoCreateBranch: true` (crea la rama sin preguntar).
- `/nuevo-juego` — skill propio del proyecto (`.claude/skills/nuevo-juego/`, solo invocación manual). Diseña la spec para añadir un juego jugable con leaderboard, portando uno de `references/started-games/` o creándolo desde cero. Solo escribe el `.md` de la spec; la implementación la hace luego `/spec-impl`. Apoyo: `contract.md` (contrato técnico de un juego) y `spec-template.md`. **Léelo antes de tocar el sistema de juegos.**
- `spec` y `spec-impl` vienen de `npx skills@latest add Klerith/fernando-skills` (versiones fijadas en `skills-lock.json`; copia en `.agents/skills/` y `.claude/skills/`).

Flujo para un juego nuevo: `/nuevo-juego <carpeta|descripción>` → revisar spec → `/spec-impl NN-juego-<id>` → portada con `/frontend-design`.

## Hooks y MCP

- `.claude/settings.json`: hook `PostToolUse` (`Write|Edit|MultiEdit`) que ejecuta `.claude/hooks/format-and-lint.mjs`, pasando cada archivo editado por Prettier (`.prettierrc.json`: `semi`, comillas dobles, `trailingComma: all`) y ESLint. Si falla, corrige lo que reporta.
- `.mcp.json`: servidor **Supabase** (HTTP, `project_ref` del proyecto). Úsalo para inspeccionar tablas (`list_tables`, `execute_sql` con `SELECT`), aplicar migraciones (`apply_migration`) y revisar seguridad (`get_advisors`). No hay archivos SQL en el repo; el historial vive en `list_migrations`. Nunca uses ni menciones la clave `service_role` en la app.
- **Playwright MCP** para verificar la UI: guarda las capturas en `.playwright-mcp-screenshots/` (no en la raíz).

## Next.js version warning

Next 16.4.5 / React 19.3 — this has breaking changes versus common training data (see `AGENTS.md`). Before writing Next.js code, read the relevant guide in `node_modules/next/dist/docs/` (`01-app`, `02-pages`, `03-architecture`, `04-community`). Use the App Router (`app/`).

## Configuration notes

- `next.config.ts` enables `cacheComponents`, `partialPrefetching`, and `experimental.agentFeedback`. `cacheComponents` changes caching/dynamic-rendering semantics, so check the docs before using data fetching or request-time APIs (`"use cache"`, `cacheLife`, límites `<Suspense>`).
- Tailwind CSS v4 is wired through Turbopack rules in `next.config.ts` (`@tailwindcss/turbopack` loader for `*.css`), not PostCSS — there is no `postcss.config`. `app/globals.css` uses `@import "tailwindcss"` y contiene los estilos de la plataforma (neón, CRT, `.cover-<id>`, `.pixel`/`.mono`, toasts).
- Layout props use the globally generated `LayoutProps<"/">` type (see `app/layout.tsx`); lo mismo con `PageProps<"/ruta/[id]">`.
- Path alias: `@/*` maps to the repo root.
- `AGENTS.md` is rewritten by `next dev`; commit it rather than removing it.
- Fuentes (`next/font/google`): Press Start 2P, JetBrains Mono, Courier Prime. Idioma de la UI: español (`lang="es"`).

### Variables de entorno

Plantillas en `.env.example` / `.env.template`; los valores reales van en `.env.local` (no se commitea).

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` — valores públicos; los datos se protegen con RLS.
- `SUPABASE_DB_PASSWORD`.
- `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` — solo servidor (sin `NEXT_PUBLIC_`), usadas por el formulario de contacto.

## Arquitectura

### Rutas (`app/`)

| Ruta                 | Descripción                                                                                                        |
| -------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `/`                  | Landing (`components/home/*`, `lib/home.ts`)                                                                       |
| `/games`             | Biblioteca con filtros por categoría (`components/library.tsx`) busca  en                                          |
|                      | 'C:\Claude\ClaudeCode\05-arcade-vault\references\implemented-games.                                                |
| `/juegos/[id]`       | Detalle del juego + leaderboard                                                                                    |
| `/juegos/[id]/jugar` | Reproductor (`components/game-player.tsx`)                                                                         |
| `/salon`             | Salón de la fama (`components/hall-of-fame.tsx`)                                                                   |
| `/auth`              | Acceso simulado (`components/auth-form.tsx`)                                                                       |
| `/about`             | "Acerca de" + formulario de contacto (Server Action en `app/about/actions.ts`, envío con Resend, `lib/contact.ts`) |

`proxy.ts` (matcher `/juegos/:id` y `/juegos/:id/jugar`) valida el id contra la tabla `games` con caché en memoria de 5 min y responde 404 real (con `cacheComponents`, `notFound()` dentro de la página llegaría con 200). **Tras crear un juego nuevo en la BD, reinicia `next dev` o espera 5 min** para que su id no devuelva 404.

### Datos (Supabase)

- Tablas `games` (catálogo, ordenado por `sort_order`, que es `unique`) y `scores` (`game_id`, `name` 1–10 caracteres, `score`), ambas con RLS. Constraints: `cat` ∈ ARCADE/PUZZLE/SHOOTER/VERSUS; `color` ∈ cyan/magenta/yellow/green.
- `lib/supabase/{client,public,server}.ts`: cliente de navegador, cliente público sin cookies (para `"use cache"`) y cliente de servidor.
- `lib/catalog.ts` (**solo servidor**): `getGames()`/`getGame()` con `"use cache"` + `cacheLife("hours")`. `lib/games.ts` tiene los tipos y `CATS`, importables desde el cliente.
- `lib/scores.ts`: `getTopScores()` **sin caché** (el leaderboard debe reflejar partidas recién guardadas; llamarlo dentro de `<Suspense>`).
- `lib/session.ts`: sesión simulada en `localStorage` (`av_user`) vía `useSyncExternalStore`; `components/session-provider.tsx`.

### Sistema de juegos jugables

Contrato completo en `.claude/skills/nuevo-juego/contract.md`. Resumen:

- `lib/playable.ts`: tipos compartidos (`GameStats`, `GameCallbacks`, `GameEngine`, `CreateGame`).
- `lib/<id>/engine.ts` (+ `entities.ts`): motor sin React, `createXGame(canvas, callbacks) → { start, pause, resume, destroy }`. Sin globals de módulo, resolución lógica 4:3 fija, el canvas **solo dibuja la acción** (marcador, vidas, GAME OVER y reinicio los pone la plataforma), listeners de teclado solo mientras corre, `destroy()` idempotente.
- `components/game-canvas.tsx`: puente genérico React ↔ motor (`create`, `runKey`, `running`).
- `components/playable-games.ts`: registro `PLAYABLE` (`create`, `controls`, `hud`). **Un juego nuevo añade una entrada aquí; no se añaden condiciones por `id` en el reproductor.** Los juegos sin entrada usan el reproductor simulado.
- `components/game-player.tsx`: fases `ready|playing|paused|over`, HUD, pausa (P, `blur`, `visibilitychange`), modal de fin y guardado en `scores` con estados `idle|saving|saved|error`.
- Juegos implementados: `asteroides` (SPEC 05), `caida` (07), `bloque-buster` (08), `serpentina` (09; sprites en `references/sources-assets/snake-assets/`).

### Otros directorios

- `specs/` — specs `NN-slug.md` (01 MVP visual, 02 home, 03 about+Resend, 04 Supabase, 05 Asteroides, 06 leaderboard, 07 Caída, 08 Bloque Buster, 09 Serpentina). Estados: Borrador → Aprobado → Implementado (actualizar en la cabecera al terminar).
- `references/` — material de referencia (`started-games/`, `templates/`, `sources-assets/`). **Solo lectura: no modificar.**
- `demos/` — demos sueltas, fuera de la app.
- `public/games/<id>/` — assets de un juego, si los tiene.

## Convenciones de trabajo

- Una rama y un PR por spec (`spec-NN-slug`), con commits `feat:`/`fix:`/`docs:`.
- Al implementar una spec, marca su estado como `Implementado` en la cabecera.
- Texto de la UI, specs y commits de contenido en español.
