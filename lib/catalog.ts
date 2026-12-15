import { cacheLife } from "next/cache";
import type { Game } from "@/lib/games";
import { createPublicClient } from "@/lib/supabase/public";

// Solo servidor: usa `next/cache`, así que ningún Client Component puede importarlo.
// Los tipos y `CATS` viven en `lib/games.ts`, que sí es importable desde el cliente.

/** Catálogo desde la tabla `games` de Supabase, ordenado por `sort_order`. */
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheLife("hours");

  const { data, error } = await createPublicClient()
    .from("games")
    .select("id, title, short, long, cat, cover, color, best, plays")
    .order("sort_order");

  if (error) throw new Error(`No se pudo leer el catálogo: ${error.message}`);
  return data as Game[];
}

export async function getGame(id: string): Promise<Game | undefined> {
  const games = await getGames();
  return games.find((g) => g.id === id);
}
