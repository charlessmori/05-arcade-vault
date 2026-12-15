"use client";

import Link from "next/link";
import { useState } from "react";
import type { Game } from "@/lib/games";
import type { ScoreRow } from "@/lib/scores";

const fmt = (n: number) => n.toLocaleString("es-ES");

type Props = {
  games: Game[];
  /** Top de cada juego, indexado por `game.id`. */
  scores: Record<string, ScoreRow[]>;
};

export function HallOfFame({ games, scores }: Props) {
  const [tab, setTab] = useState(games[0].id);
  const rows = scores[tab] ?? [];

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">
          LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA
        </p>
      </div>

      <div className="hall-tabs">
        {games.map((g) => (
          <button
            key={g.id}
            type="button"
            className={"chip" + (tab === g.id ? " active" : "")}
            onClick={() => setTab(g.id)}
          >
            {g.title}
          </button>
        ))}
      </div>

      {rows.length >= 3 ? (
        <div className="podium">
          <div className="podium-slot silver">
            <div className="rank-num">02</div>
            <div className="name">{rows[1].name}</div>
            <div className="score">{fmt(rows[1].score)}</div>
            <div className="date">{rows[1].date}</div>
          </div>
          <div className="podium-slot gold">
            <div className="pixel text-[9px] tracking-[0.18em] text-(--gold)">
              CAMPEÓN
            </div>
            <div className="rank-num mt-1 text-[36px]">01</div>
            <div className="name">{rows[0].name}</div>
            <div className="score text-xl">{fmt(rows[0].score)}</div>
            <div className="date">{rows[0].date}</div>
          </div>
          <div className="podium-slot bronze">
            <div className="rank-num">03</div>
            <div className="name">{rows[2].name}</div>
            <div className="score">{fmt(rows[2].score)}</div>
            <div className="date">{rows[2].date}</div>
          </div>
        </div>
      ) : (
        <div className="p-12 text-center text-(--ink-faint)">
          <div className="pixel mb-3 text-sm text-(--magenta)">
            AÚN NO HAY PUNTUACIONES
          </div>
          <div>
            Este juego necesita al menos 3 partidas guardadas para formar el
            podio.
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div className="hall-table">
          <div className="th">
            <div>RANGO</div>
            <div>JUGADOR</div>
            <div>PUNTUACIÓN</div>
            <div>FECHA</div>
          </div>
          {rows.map((r, i) => (
            <div
              key={r.rank}
              className={
                "tr" +
                (i === 0 ? " top1" : i === 1 ? " top2" : i === 2 ? " top3" : "")
              }
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
              <div className="pl">{r.name}</div>
              <div className="sc">{fmt(r.score)}</div>
              <div className="dt">{r.date}</div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}
