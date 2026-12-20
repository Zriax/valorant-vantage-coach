import { describe, expect, it } from "vitest";
import { mapHenrikMatch, type HenrikMatch } from "@/lib/henrikdev";

function sample(over: Partial<HenrikMatch["metadata"]> = {}): HenrikMatch {
  return {
    metadata: { match_id: "abc", map: { name: "Bind" }, started_at: "2026-12-18T19:42:53.983Z", is_completed: true, queue: { id: "competitive" }, ...over },
    players: [
      { name: "PROZ1N", tag: "Pro", team_id: "Blue", agent: { name: "Fade" }, stats: { score: 8819, kills: 31, deaths: 16, assists: 2, headshots: 28, bodyshots: 76, legshots: 7, damage: { dealt: 5141 } } },
      { name: "Outro", tag: "0001", team_id: "Red", agent: { name: "Jett" }, stats: { score: 5000, kills: 15, deaths: 20, assists: 3, headshots: 5, bodyshots: 40, legshots: 5, damage: { dealt: 3000 } } },
    ],
    teams: [
      { team_id: "Red", won: false, rounds: { won: 12, lost: 14 } },
      { team_id: "Blue", won: true, rounds: { won: 14, lost: 12 } },
    ],
  };
}

describe("partidas da HenrikDev", () => {
  it("calcula ACS, ADR e HS% a partir dos totais da partida", () => {
    const r = mapHenrikMatch(sample(), "proz1n", "PRO");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.match.result).toBe("win");
    expect(r.match.role).toBe("initiator");
    expect(r.match.acs).toBe(339.2); // 8819 / 26 rounds
    expect(r.match.adr).toBe(197.7); // 5141 / 26 rounds
    expect(r.match.headshot_pct).toBe(25.2); // 28 / 111 tiros
    expect(r.match.rounds_won).toBe(14);
    expect(r.match.rounds_lost).toBe(12);
  });
  it("marca derrota para a outra equipe e empate quando ninguém vence", () => {
    const loss = mapHenrikMatch(sample(), "Outro", "0001");
    expect(loss.ok && loss.match.result).toBe("loss");
    const m = sample();
    m.teams = m.teams.map((t) => ({ ...t, won: false }));
    const draw = mapHenrikMatch(m, "Outro", "0001");
    expect(draw.ok && draw.match.result).toBe("draw");
  });
  it("ignora partidas de outro jogador, incompletas ou sem equipes", () => {
    expect(mapHenrikMatch(sample(), "Ninguem", "000").ok).toBe(false);
    expect(mapHenrikMatch(sample({ is_completed: false }), "PROZ1N", "Pro").ok).toBe(false);
    expect(mapHenrikMatch(sample({ queue: { id: "deathmatch" } }), "PROZ1N", "Pro").ok).toBe(false);
  });
});
