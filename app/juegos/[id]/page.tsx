import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getGame, getGames } from "@/lib/catalog";
import { getTopScores } from "@/lib/scores";

async function Leaderboard({ gameId }: { gameId: string }) {
  const scores = await getTopScores(gameId, 10);

  if (scores.length === 0) {
    return (
      <div className="p-6 text-center text-(--ink-faint)">
        <div className="pixel mb-2 text-[10px] text-(--magenta)">AÚN NO HAY PUNTUACIONES</div>
        <div className="text-sm">Sé el primero en el marcador.</div>
      </div>
    );
  }

  return scores.map((r, i) => (
    <div
      key={r.rank}
      className={"lb-row" + (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")}
    >
      <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
      <div className="pl">
        {r.name}
        <div className="text-[10px] tracking-widest text-(--ink-faint)">{r.date}</div>
      </div>
      <div className="sc">{r.score.toLocaleString("es-ES")}</div>
    </div>
  ));
}

export async function generateStaticParams() {
  return (await getGames()).map((g) => ({ id: g.id }));
}

export default async function GameDetailPage({ params }: PageProps<"/juegos/[id]">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover}></div>
        </div>
        <div className="detail-info mt-5">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">{game.plays}</div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              <div className="v text-(--magenta) [text-shadow:0_0_6px_rgba(255,0,110,0.5)]">
                {game.best.toLocaleString("es-ES")}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div className="v text-(--yellow) [text-shadow:0_0_6px_rgba(245,255,0,0.5)]">
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/juegos/${game.id}/jugar`} className="btn xl pulse">
              ▶&nbsp; JUGAR AHORA
            </Link>
            <Link href="/games" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          <Suspense
            fallback={
              <div className="pixel p-6 text-center text-[10px] text-(--ink-faint)">
                CARGANDO PUNTUACIONES<span className="blink">_</span>
              </div>
            }
          >
            <Leaderboard gameId={game.id} />
          </Suspense>
        </div>
      </aside>
    </div>
  );
}
