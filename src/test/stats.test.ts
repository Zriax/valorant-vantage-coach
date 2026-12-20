import { describe, expect, it } from "vitest";
import { buildAnalystStats, calcKd, compareRecent, summarize, type StatMatch } from "@/lib/stats";

function m(over: Partial<StatMatch>): StatMatch {
  const kills = over.kills ?? 10;
  const deaths = over.deaths ?? 10;
  return {
    id: crypto.randomUUID(),
    played_at: "2026-01-01T12:00:00.000Z",
    map: "Ascent",
    agent: "Jett",
    role: "duelist",
    game_mode: "competitive",
    result: "win",
    kills,
    deaths,
    assists: 0,
    kd: calcKd(kills, deaths),
    headshot_pct: null,
    acs: null,
    adr: null,
    ...over,
  };
}

describe("K/D", () => {
  it("divide abates por mortes com duas casas", () => {
    expect(calcKd(20, 10)).toBe(2);
    expect(calcKd(10, 3)).toBe(3.33);
  });
  it("com zero mortes vale o número de abates", () => {
    expect(calcKd(15, 0)).toBe(15);
    expect(calcKd(0, 0)).toBe(0);
  });
});

describe("resumo", () => {
  it("não inventa números quando não há partidas", () => {
    const s = summarize([]);
    expect(s.matches).toBe(0);
    expect(s.winRate).toBeNull();
    expect(s.avgKd).toBeNull();
    expect(s.avgHeadshot).toBeNull();
  });
  it("calcula taxa de vitória e médias", () => {
    const s = summarize([
      m({ result: "win", kills: 20, deaths: 10, headshot_pct: 30, acs: 300 }),
      m({ result: "loss", kills: 10, deaths: 10, headshot_pct: 20, acs: 200 }),
      m({ result: "loss", kills: 5, deaths: 10 }),
      m({ result: "draw", kills: 10, deaths: 0 }),
    ]);
    expect(s.matches).toBe(4);
    expect(s.wins).toBe(1);
    expect(s.losses).toBe(2);
    expect(s.draws).toBe(1);
    expect(s.winRate).toBe(25);
    expect(s.avgKd).toBe(3.38); // (2 + 1 + 0.5 + 10) / 4
    expect(s.avgHeadshot).toBe(25); // só as partidas que têm HS%
    expect(s.avgAcs).toBe(250);
  });
});

describe("tendência", () => {
  it("exige pelo menos 6 partidas", () => {
    expect(compareRecent([m({}), m({}), m({}), m({}), m({})])).toBeNull();
  });
  it("compara as partidas recentes com as anteriores", () => {
    const old = [1, 2, 3].map((d) => m({ played_at: `2026-01-0${d}T12:00:00.000Z`, kills: 10, deaths: 10, result: "loss" }));
    const recent = [4, 5, 6].map((d) => m({ played_at: `2026-01-0${d}T12:00:00.000Z`, kills: 20, deaths: 10, result: "win" }));
    const t = compareRecent([...recent, ...old]);
    expect(t?.sampleSize).toBe(3);
    expect(t?.delta.kd).toBe(1);
    expect(t?.delta.winRate).toBe(100);
  });
});

describe("dados para o analista", () => {
  it("sinaliza dados insuficientes", () => {
    const stats = buildAnalystStats([m({}), m({ agent: "Sova", role: "initiator" })]);
    expect(stats.sufficiency.enoughForAnalysis).toBe(false);
    expect(stats.byAgent.every((a) => !a.reliable)).toBe(true);
    expect(stats.trend).toBeNull();
  });
});
