import { describe, expect, it } from "vitest";
import { agruparPorDia, chaveDia, ehRefeicao, parseHistorico, podarAntigas } from "../historico";
import { dimensoesRedimensionadas } from "../imagem";
import type { Refeicao } from "../tipos";

function refeicao(id: string, data: Date, kcal: number): Refeicao {
  const t = { kcal, proteina_g: 10, carbo_g: 20, gordura_g: 5 };
  return {
    id,
    criadaEm: data.toISOString(),
    itens: [{ nome: "Prato", porcao_g: 300, ...t }],
    totais: t,
    faixa: { min: { ...t, kcal: kcal * 0.8 }, max: { ...t, kcal: kcal * 1.2 } },
  };
}

describe("histórico", () => {
  it("chaveDia usa o fuso local", () => {
    expect(chaveDia(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("parseHistorico descarta lixo e entradas corrompidas", () => {
    const boa = refeicao("a", new Date(2026, 11, 17, 12), 500);
    expect(parseHistorico(null)).toEqual([]);
    expect(parseHistorico("{quebrado")).toEqual([]);
    expect(parseHistorico('{"a":1}')).toEqual([]);
    expect(parseHistorico(JSON.stringify([boa, { id: "x" }, null]))).toEqual([boa]);
    expect(ehRefeicao({ ...boa, criadaEm: "ontem" })).toBe(false);
  });

  it("agrupa por dia (mais recente primeiro) e soma totais e faixas", () => {
    const dias = agruparPorDia([
      refeicao("1", new Date(2026, 11, 16, 12), 600),
      refeicao("2", new Date(2026, 11, 17, 8), 300),
      refeicao("3", new Date(2026, 11, 17, 13), 700),
    ]);
    expect(dias.map((d) => d.chave)).toEqual(["2026-12-17", "2026-12-16"]);
    expect(dias[0].refeicoes.map((r) => r.id)).toEqual(["2", "3"]);
    expect(dias[0].totais.kcal).toBe(1000);
    expect(dias[0].faixa.min.kcal).toBe(800);
    expect(dias[0].faixa.max.kcal).toBe(1200);
  });

  it("poda refeições mais antigas que N dias", () => {
    const agora = new Date(2026, 11, 17, 10);
    const lista = [
      refeicao("velha", new Date(2026, 10, 1, 12), 500),
      refeicao("limite", new Date(2026, 11, 11, 0, 30), 500),
      refeicao("hoje", new Date(2026, 11, 17, 9), 500),
    ];
    expect(podarAntigas(lista, agora, 7).map((r) => r.id)).toEqual(["limite", "hoje"]);
  });
});

describe("dimensoesRedimensionadas", () => {
  it("limita o lado maior a 1024 mantendo a proporção", () => {
    expect(dimensoesRedimensionadas(4032, 3024, 1024)).toEqual({ largura: 1024, altura: 768 });
    expect(dimensoesRedimensionadas(3024, 4032, 1024)).toEqual({ largura: 768, altura: 1024 });
  });

  it("não aumenta imagens pequenas", () => {
    expect(dimensoesRedimensionadas(800, 600, 1024)).toEqual({ largura: 800, altura: 600 });
  });
});
