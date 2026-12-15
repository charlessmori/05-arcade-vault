import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";

// Con cacheComponents, notFound() dentro de la página corre con el stream ya
// iniciado y la primera visita a un id desconocido respondería 200.
// Validamos el id aquí, antes de renderizar, para devolver siempre 404.
// Los ids salen de la tabla `games`; se guardan en memoria unos minutos.
const TTL_MS = 5 * 60 * 1000;
let cache: { ids: Set<string>; at: number } | null = null;

async function getGameIds(): Promise<Set<string> | null> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.ids;
  try {
    const { data, error } = await createPublicClient()
      .from("games")
      .select("id");
    if (error) throw error;
    cache = { ids: new Set(data.map((g) => g.id)), at: Date.now() };
    return cache.ids;
  } catch {
    // Si Supabase no responde, se usa la última lista conocida; sin ella no se valida
    // y la validación queda en manos de notFound() de la página.
    return cache?.ids ?? null;
  }
}

export async function proxy(request: NextRequest) {
  const id = request.nextUrl.pathname.split("/")[2];
  const ids = await getGameIds();
  if (!ids || ids.has(id)) return NextResponse.next();
  return NextResponse.rewrite(new URL("/_not-found", request.url), {
    status: 404,
  });
}

export const config = {
  matcher: ["/juegos/:id", "/juegos/:id/jugar"],
};
