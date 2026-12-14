import { createClient } from "@supabase/supabase-js";

/**
 * Cliente de Supabase de solo lectura pública, sin cookies ni sesión.
 * Usa la clave publicable, así que solo ve lo que RLS permite al rol `anon`.
 * No depende de la petición: se puede llamar desde `generateStaticParams` y
 * desde funciones con `"use cache"`.
 */
export function createPublicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
