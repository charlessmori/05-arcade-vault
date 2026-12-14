import { Suspense } from "react";
import { HallOfFame } from "@/components/hall-of-fame";
import { getGames } from "@/lib/catalog";
import { getTopScores } from "@/lib/scores";

// Las puntuaciones no se cachean: se leen en cada visita, dentro de <Suspense>.
async function Hall() {
  const games = await getGames();
  const tops = await Promise.all(games.map((g) => getTopScores(g.id, 12)));
  const scores = Object.fromEntries(games.map((g, i) => [g.id, tops[i]]));
  return <HallOfFame games={games} scores={scores} />;
}

export default function SalonPage() {
  return (
    <Suspense
      fallback={
        <div className="av-hall">
          <div className="hall-head">
            <h1>SALÓN DE LA FAMA</h1>
            <p className="pixel text-[10px]">
              CARGANDO PUNTUACIONES<span className="blink">_</span>
            </p>
          </div>
        </div>
      }
    >
      <Hall />
    </Suspense>
  );
}
