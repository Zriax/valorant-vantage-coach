import { describe, expect, it } from "vitest";
import { duplicateKey, markDuplicates, parseCsv, parseCsvImport, parseJsonImport, validateImportFile } from "@/lib/import-matches";

const HEADER = "data,mapa,agente,resultado,abates,mortes,assistencias,hs,acs,adr";

describe("CSV", () => {
  it("lê aspas e ponto e vírgula", () => {
    expect(parseCsv('a;b\n"x;1";"diz ""oi"""\n')).toEqual([["a", "b"], ["x;1", 'diz "oi"']]);
  });
  it("importa uma linha válida e deduz a função pelo agente", () => {
    const r = parseCsvImport(`${HEADER}\n15/01/2026,ascent,jett,vitoria,22,14,5,"24,5",265,172\n`);
    expect(r.fileError).toBeNull();
    const row = r.rows[0];
    expect(row?.errors).toEqual([]);
    expect(row?.value?.map).toBe("Ascent");
    expect(row?.value?.agent).toBe("Jett");
    expect(row?.value?.role).toBe("duelist");
    expect(row?.value?.result).toBe("win");
    expect(row?.value?.headshot_pct).toBe(24.5);
  });
  it("recusa arquivo sem coluna obrigatória", () => {
    const r = parseCsvImport("data,mapa,agente,abates,mortes,assistencias\n2026-01-15,Bind,Sova,1,2,3\n");
    expect(r.missingColumns).toEqual(["result"]);
    expect(r.fileError).toContain("resultado");
  });
  it("aponta o campo inválido de cada linha", () => {
    const r = parseCsvImport(`${HEADER}\n31/02/2026,Bind,Sova,ganhei,abc,-2,3,150,,\n`);
    const fields = r.rows[0]?.errors.map((e) => e.field);
    expect(fields).toContain("played_at");
    expect(fields).toContain("result");
    expect(fields).toContain("kills");
    expect(r.rows[0]?.value).toBeNull();
  });
  it("recusa valores fora do limite", () => {
    const r = parseCsvImport(`${HEADER}\n2026-01-15,Bind,Sova,derrota,10,-2,3,150,,\n`);
    const fields = r.rows[0]?.errors.map((e) => e.field);
    expect(fields).toContain("deaths");
    expect(fields).toContain("headshot_pct");
  });
});

describe("JSON", () => {
  it("aceita lista ou objeto com partidas", () => {
    const item = { data: "2026-01-15", mapa: "Haven", agente: "Omen", resultado: "empate", abates: 10, mortes: 0, assistencias: 4 };
    expect(parseJsonImport(JSON.stringify([item])).rows[0]?.value?.result).toBe("draw");
    expect(parseJsonImport(JSON.stringify({ partidas: [item] })).rows[0]?.value?.role).toBe("controller");
  });
  it("recusa JSON inválido", () => {
    expect(parseJsonImport("{oops").fileError).toContain("JSON válido");
  });
});

describe("duplicadas", () => {
  it("detecta partida já salva e repetida no arquivo", () => {
    const line = "2026-01-15,Bind,Sova,vitoria,10,8,3,,,";
    const r = parseCsvImport(`${HEADER}\n${line}\n${line}\n2026-01-16,Bind,Sova,vitoria,10,8,3,,,\n`);
    const existing = new Set([duplicateKey(r.rows[2]!.value!)]);
    const marked = markDuplicates(r.rows, existing);
    expect(marked.map((x) => x.duplicate)).toEqual(["none", "file", "existing"]);
  });
});

describe("arquivo", () => {
  it("valida extensão e tamanho", () => {
    expect(validateImportFile({ name: "a.txt", size: 10 })).toHaveProperty("error");
    expect(validateImportFile({ name: "a.csv", size: 0 })).toHaveProperty("error");
    expect(validateImportFile({ name: "a.JSON", size: 10 })).toEqual({ type: "json" });
  });
});
