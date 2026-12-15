import { createPublicClient } from "@/lib/supabase/public";

export type ScoreRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // "DD/MM/YYYY"
};

const dateFmt = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Mejores puntuaciones de un juego, de mayor a menor, desde la tabla `scores`.
 * Sin caché: el leaderboard debe reflejar las partidas recién guardadas, así que
 * quien la llame debe hacerlo dentro de un límite `<Suspense>`.
 */
export async function getTopScores(
  gameId: string,
  limit: number,
): Promise<ScoreRow[]> {
  const { data, error } = await createPublicClient()
    .from("scores")
    .select("name, score, created_at")
    .eq("game_id", gameId)
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(limit);

  if (error)
    throw new Error(
      `No se pudo leer el leaderboard de ${gameId}: ${error.message}`,
    );

  return data.map((r, i) => ({
    rank: i + 1,
    name: r.name,
    score: r.score,
    date: dateFmt.format(new Date(r.created_at)),
  }));
}
