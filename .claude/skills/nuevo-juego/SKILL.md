---
name: nuevo-juego
description: Diseña la spec para añadir un juego jugable con leaderboard a Arcade Vault, portando uno de references/started-games o creándolo desde cero. Hace preguntas y guarda specs/NN-juego-<id>.md. No escribe código.
disable-model-invocation: true
argument-hint: "carpeta de references/started-games (p. ej. 03-tetris) o descripción del juego"
allowed-tools: Read, Glob, Grep, Write, AskUserQuestion, Bash(ls:*), Bash(date:*), mcp__supabase__list_tables, mcp__supabase__execute_sql
---

# /nuevo-juego — Spec para integrar un juego en Arcade Vault

## Contexto de la sesión

Fecha de hoy (úsala en la cabecera de la spec, nunca la adivines):
!`date +%F`

Specs existentes:
!`ls specs/ 2>/dev/null || echo "La carpeta specs/ no existe"`

Juegos de referencia disponibles:
!`ls references/started-games/ 2>/dev/null || echo "No hay references/started-games/"`

---

Este skill produce **una spec** para añadir un juego jugable con su leaderboard a la plataforma. **No escribes código, ni migraciones, ni modificas nada salvo el `.md` final.** La implementación la hace después `/spec-impl`.

Archivos de apoyo en esta carpeta (léelos en la Fase 1):

- `contract.md`: contrato técnico que toda spec de juego debe respetar (motor, registro, reproductor, base de datos).
- `spec-template.md`: esqueleto de la spec con criterios de aceptación y riesgos estándar.

Responde en el mismo idioma del prompt inicial (normalmente español).

## Fase 1 — Contexto

1. Lee `CLAUDE.md`, `specs/05-juego-asteroides.md`, `specs/06-leaderboard-y-tabla-juegos.md`, las dos specs más recientes (si son otras) y `contract.md`. Copia el idioma, los nombres de estado y los encabezados de las specs existentes.
2. Detecta si el **registro genérico de juegos** ya existe: busca `lib/playable.ts` y `components/playable-games.ts`, y comprueba con Grep si `components/game-player.tsx` aún contiene `game.id === "asteroides"`. Si no existe, la spec debe incluir el **paso 0** de `contract.md` (crear el registro y migrar ASTEROIDES). Si existe, no lo incluyas.
3. Consulta el catálogo real con `execute_sql` (**solo `SELECT`**):
   `select id, title, cat, sort_order, best from games order by sort_order;`
   Sirve para conocer los ids ocupados, los mocks convertibles y el `max(sort_order)`.
4. Si `$ARGUMENTS` apunta a una carpeta de `references/started-games/`:
   - Lee `game.js`, `index.html`, `README.md`, `CLAUDE.md`, sus specs (si hay), `levels.js`/assets y cualquier otro archivo relevante.
   - Inventaría: variables globales, listeners en `window`/`document` que no se quitan, búsqueda del canvas por `id`, marcador/GAME OVER/reinicio dibujados en el canvas, bucle (`requestAnimationFrame`/`setInterval`), manejo del tiempo, sonidos, sprites y dependencias externas.
   - **No modifiques nada en `references/`.**
5. Si no hay carpeta de referencia, pide una descripción de **una sola frase**. Si no cabe en una frase, propón dividirlo. Debe ser un juego original o de un género, no la recreación de un juego existente concreto (nombre, personajes, arte, música, niveles) aunque se renombre.
6. Si `$ARGUMENTS` está vacío, enseña la lista de `references/started-games/` y pregunta cuál portar o si se crea desde cero.

## Fase 2 — Preguntas

Haz las preguntas en bloques de 3 a 5 con `AskUserQuestion`, recomendación primero y marcada. No avances sin respuesta. Categorías **obligatorias**:

- **Catálogo:** ¿fila nueva en `games` o convertir en jugable un mock existente? Muestra los juegos de la consulta. Si es fila nueva: posición (`sort_order`; por defecto al final). Si es un mock: cuál y si se cambian sus textos.
- **Metadatos:** `id` (kebab-case, libre), `title`, `short`, `long`, `cat` (ARCADE/PUZZLE/SHOOTER/VERSUS), `color` (cyan/magenta/yellow/green), `best`, `plays`. Propón tú los valores.
- **Jugabilidad:** controles exactos, qué se conserva y qué cambia del original, condición de fin de partida.
- **HUD:** qué estadísticas muestra la plataforma (`score` siempre; `lives` y `level` si tienen sentido; ¿alguna extra?). Qué texto, si hay alguno, queda en el canvas.
- **Aspecto:** original o paleta neón de la plataforma. La portada `cover-<id>` se hará con `/frontend-design`.
- **Assets y sonido:** por defecto fuera de alcance. Si entran, ruta `public/games/<id>/` y qué hacer con la pausa.
- **Táctil:** por defecto solo aviso de teclado; los controles táctiles van en otra spec.

Si una respuesta abre otra caja de Pandora (multijugador, sonido complejo, anti-trampas…), señala que merece su propia spec y pregunta si queda fuera.

**Para de preguntar** cuando puedas responder sin suponer: (1) qué archivos aparecen o cambian, (2) cuál es el primer y el último paso, (3) cómo se verifica.

## Fase 3 — Escribir la spec

Usa `spec-template.md` y respeta `contract.md`. Si tienes toda la información, escribe la spec completa de una vez, sin pedir confirmación sección por sección. Solo si falta información, desarrolla sección a sección.

Reglas de contenido:

- El objetivo cabe en **una frase**.
- La sección Scope separa explícitamente lo que **no** entra.
- Data model: campos exactos de la fila de `games`, API del motor del juego y fases. Sin inventar nombres no confirmados.
- Plan de implementación: pasos numerados, cada uno deja el sistema funcional y con verificación. Incluye el paso 0 solo si el registro no existe.
- Criterios de aceptación booleanos y verificables (parte de los estándar de la plantilla, ajustados al juego). Nada de "funciona bien".
- Decisiones tomadas **y descartadas**, con justificación breve.
- Riesgos: los estándar de la plantilla más los propios del juego (globals del original, sonidos, tiempo fijo vs variable, etc.).
- Datos semilla: 12 puntuaciones, nombres de `PLAYERS` en `lib/scores.ts`, fechas de 2026, la más alta igual a `best`.

## Fase 4 — Guardar

1. Número: el mayor de `specs/` + 1, con dos dígitos. Nombre: `specs/NN-juego-<id>.md`.
2. Estado: la misma palabra de borrador que usen las specs existentes (no marques como aprobada ni implementada). Fecha: la del contexto de la sesión.
3. `Depends on`: SPEC 05 y SPEC 06, más la spec que introdujo el registro si ya existe. Comprueba que cada una existe en `specs/`.
4. Escribe el archivo directamente, sin pedir permiso. Solo pregunta si ya existe.
5. Confirma al usuario: ruta creada, estado de borrador, y que el siguiente paso es revisarla y ejecutar `/spec-impl NN-juego-<id>`. **Detente ahí.**

## Reglas duras

- Nunca escribas código, migraciones SQL ni cambios en la app. Solo el `.md` de la spec.
- `execute_sql` solo para `SELECT`. Nada de `INSERT`, `UPDATE`, `DELETE` ni DDL.
- Nunca modifiques `references/`.
- Nunca propongas implementar la spec tras guardarla.
- No asumas decisiones que el usuario no confirmó.
- No vuelvas a preguntar en la Fase 3 lo ya respondido en la Fase 2.
- No uses la clave `service_role` ni la menciones como solución.
