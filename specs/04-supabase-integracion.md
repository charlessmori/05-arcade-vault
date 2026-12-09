# SPEC 04 — Integración de Supabase

> **Status:** Implementado
> **Depends on:** SPEC 01
> **Date:** 2026-12-08
> **Objective:** Integrar Supabase en el proyecto Next.js, con dependencias, variables de entorno y clientes de navegador y servidor, sin crear esquemas ni autenticación.

---

## Por qué existe este spec

Las próximas specs (autenticación, puntuaciones, Realtime y Edge Functions) necesitan la conexión a Supabase ya resuelta. Este spec solo la prepara y no cambia nada visible en la aplicación.

---

## Scope

**In:**

- Dependencias `@supabase/supabase-js` y `@supabase/ssr`.
- Cliente de navegador en `lib/supabase/client.ts`.
- Cliente de servidor en `lib/supabase/server.ts`.
- Variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en `.env.local` y documentadas en `.env.example`.
- Comprobación manual de que la URL y la clave responden.

**Out of scope (para futuras specs):**

- Tablas, esquemas, políticas RLS y migraciones.
- Tipos TypeScript generados desde la base de datos.
- Autenticación; `/auth`, `av_user` y `SessionProvider` siguen igual.
- Refresco de sesión en `proxy.ts`.
- Puntuaciones en Supabase.
- Realtime y Edge Functions.
- Tests automatizados.

---

## Data model

Esta feature no introduce estructuras de datos ni cambia la base de datos.

Variables de entorno:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
```

Convenciones:

- Los dos archivos de cliente exportan una función `createClient()`. La del servidor es `async`.
- Cada llamada crea un cliente nuevo; no se guarda en una variable global.
- No se usa la clave `service_role` ni `SUPABASE_DB_PASSWORD` en el código de la app.

---

## Implementation plan

1. Instalar `@supabase/supabase-js` y `@supabase/ssr`. Verificación: `npm run build` pasa.
2. Añadir las dos variables a `.env.example` (sin valores) y a `.env.local` con los valores que devuelve el MCP (`get_project_url`, `get_publishable_keys`). Verificación: `GET <url>/auth/v1/health` con la clave en la cabecera `apikey` responde 200.
3. Crear `lib/supabase/client.ts` con `createBrowserClient`. Verificación: `npx tsc --noEmit` y `npm run lint` pasan.
4. Crear `lib/supabase/server.ts` con `createServerClient` y las cookies de `next/headers`. `setAll` ignora el error de escritura desde un Server Component. Verificación: `npx tsc --noEmit`, `npm run lint` y `npm run build` pasan.

---

## Acceptance criteria

- [ ] `package.json` incluye `@supabase/supabase-js` y `@supabase/ssr`.
- [ ] Existen `lib/supabase/client.ts` y `lib/supabase/server.ts`, y cada uno exporta `createClient`.
- [ ] `.env.example` documenta las dos variables sin valores reales y `.env.local` no está versionado.
- [ ] La petición a `<url>/auth/v1/health` con la clave pública responde 200.
- [ ] `npm run build` termina sin errores y `npm run lint` no reporta errores.
- [ ] El proyecto de Supabase sigue sin tablas en `public`.
- [ ] `proxy.ts`, `app/` y `components/` no tienen cambios.

---

## Decisions

- **Sí:** solo la integración. Decisión del usuario.
- **No:** autenticación, tablas ni esquemas en este spec. Decisión del usuario.
- **Sí:** `@supabase/ssr`. Deja los clientes listos para cuando llegue la autenticación.
- **No:** solo `supabase-js`. Habría que rehacer los clientes más adelante.
- **No:** tocar `proxy.ts`. Sin usuarios no hay sesión que refrescar.
- **Sí:** comprobar la conexión con una petición manual. No deja código de prueba en el repositorio.
- **No:** página o ruta de diagnóstico.

---

## Risks

| Riesgo                                                                           | Mitigación                                                                                    |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Los clientes no se usan todavía y un fallo de configuración aparecería más tarde | La petición manual valida la URL y la clave; la primera spec que los use valida los clientes. |
| Faltan las variables en el despliegue                                            | Documentarlas en `.env.example` y configurarlas en el hosting.                                |

---

## What is **not** in this spec

- Tablas, esquemas y migraciones.
- Autenticación.
- Puntuaciones, Realtime y Edge Functions.
- Tests automatizados.

Cada uno de esos puntos, si se hace, va en su propia spec.
