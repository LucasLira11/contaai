import { describe, expect, it } from "vitest";
import {
  arredondar,
  calcularFaixa,
  distribuicaoKcal,
  fatoresDeFaixa,
  formatarFaixa,
  recalcularItem,
  somarFaixas,
  somarTotais,
} from "../nutricao";
import type { ItemNutricional } from "../tipos";

const arroz: ItemNutricional = {
  nome: "Arroz branco",
  porcao_g: 100,
  kcal: 128,
  proteina_g: 2.5,
  carbo_g: 28.1,
  gordura_g: 0.2,
};

const frango: ItemNutricional = {
  nome: "Filé de frango grelhado",
  porcao_g: 120,
  kcal: 191,
  proteina_g: 38.4,
  carbo_g: 0,
  gordura_g: 3.0,
};

describe("recalcularItem", () => {
  it("dobra todos os valores quando a porção dobra", () => {
    expect(recalcularItem(arroz, 200)).toEqual({
      nome: "Arroz branco",
      porcao_g: 200,
      kcal: 256,
      proteina_g: 5,
      carbo_g: 56.2,
      gordura_g: 0.4,
    });
  });

  it("escala proporcionalmente para porções fracionadas", () => {
    const r = recalcularItem(frango, 90); // 0,75×
    expect(r.porcao_g).toBe(90);
    expect(r.kcal).toBe(143); // 143,25 → 143
    expect(r.proteina_g).toBe(28.8);
    expect(r.gordura_g).toBe(2.3); // 2,25 → 2,3
  });

  it("mantém os valores na porção original", () => {
    expect(recalcularItem(arroz, 100)).toEqual(arroz);
  });

  it("zera tudo com porção 0, negativa ou NaN", () => {
    for (const p of [0, -50, Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = recalcularItem(arroz, p);
      expect(r).toMatchObject({ porcao_g: 0, kcal: 0, proteina_g: 0, carbo_g: 0, gordura_g: 0 });
    }
  });

  it("não divide por zero quando a porção base é 0", () => {
    const semPorcao = { ...arroz, porcao_g: 0 };
    expect(recalcularItem(semPorcao, 0)).toEqual(semPorcao);
    expect(recalcularItem(semPorcao, 100).kcal).toBe(0);
  });

  it("não altera o item original", () => {
    const copia = { ...arroz };
    recalcularItem(arroz, 300);
    expect(arroz).toEqual(copia);
  });
});

describe("somarTotais", () => {
  it("soma kcal e macros de vários itens", () => {
    expect(somarTotais([arroz, frango])).toEqual({
      kcal: 319,
      proteina_g: 40.9,
      carbo_g: 28.1,
      gordura_g: 3.2,
    });
  });

  it("devolve zeros para lista vazia", () => {
    expect(somarTotais([])).toEqual({ kcal: 0, proteina_g: 0, carbo_g: 0, gordura_g: 0 });
  });

  it("evita lixo de ponto flutuante", () => {
    const t = somarTotais([
      { kcal: 0, proteina_g: 0.1, carbo_g: 0, gordura_g: 0 },
      { kcal: 0, proteina_g: 0.2, carbo_g: 0, gordura_g: 0 },
    ]);
    expect(t.proteina_g).toBe(0.3);
  });

  it("ignora valores não finitos", () => {
    const t = somarTotais([arroz, { kcal: Number.NaN, proteina_g: 1, carbo_g: 1, gordura_g: 1 }]);
    expect(t.kcal).toBe(128);
  });

  it("reflete a porção editada após recalcular", () => {
    const t = somarTotais([recalcularItem(arroz, 150), frango]);
    expect(t.kcal).toBe(192 + 191);
  });
});

describe("fatoresDeFaixa / calcularFaixa", () => {
  it("converte a faixa de kcal em fatores relativos", () => {
    expect(fatoresDeFaixa(500, 400, 650)).toEqual({ fatorMin: 0.8, fatorMax: 1.3 });
  });

  it("garante min ≤ 1 ≤ max mesmo com faixa incoerente", () => {
    expect(fatoresDeFaixa(500, 550, 600)).toEqual({ fatorMin: 1, fatorMax: 1.2 });
    expect(fatoresDeFaixa(500, 600, 400)).toEqual({ fatorMin: 0.8, fatorMax: 1.2 });
  });

  it("usa ±20% quando não há base ou faixa", () => {
    expect(fatoresDeFaixa(0, 0, 0)).toEqual({ fatorMin: 0.8, fatorMax: 1.2 });
    expect(fatoresDeFaixa(500, Number.NaN, 600)).toEqual({ fatorMin: 0.8, fatorMax: 1.2 });
  });

  it("aplica a faixa a kcal e macros", () => {
    const f = calcularFaixa({ kcal: 500, proteina_g: 30, carbo_g: 60, gordura_g: 15 }, { fatorMin: 0.8, fatorMax: 1.2 });
    expect(f.min).toEqual({ kcal: 400, proteina_g: 24, carbo_g: 48, gordura_g: 12 });
    expect(f.max).toEqual({ kcal: 600, proteina_g: 36, carbo_g: 72, gordura_g: 18 });
  });

  it("soma faixas de várias refeições", () => {
    const a = calcularFaixa({ kcal: 500, proteina_g: 30, carbo_g: 60, gordura_g: 15 }, { fatorMin: 0.8, fatorMax: 1.2 });
    const b = calcularFaixa({ kcal: 300, proteina_g: 10, carbo_g: 40, gordura_g: 10 }, { fatorMin: 1, fatorMax: 1 });
    expect(somarFaixas([a, b]).min.kcal).toBe(700);
    expect(somarFaixas([a, b]).max.kcal).toBe(900);
  });
});

describe("utilitários", () => {
  it("arredondar não devolve -0 nem NaN", () => {
    expect(Object.is(arredondar(-0.01, 1), 0)).toBe(true);
    expect(arredondar(Number.NaN)).toBe(0);
  });

  it("formatarFaixa usa vírgula decimal e colapsa valores iguais", () => {
    expect(formatarFaixa(12.5, 20, "g")).toBe("12,5–20 g");
    expect(formatarFaixa(300, 300, "kcal")).toBe("300 kcal");
  });
});

describe("distribuicaoKcal", () => {
  it("usa 4/4/9 kcal por grama e soma 1", () => {
    const d = distribuicaoKcal({ kcal: 0, proteina_g: 25, carbo_g: 50, gordura_g: 100 / 9 });
    expect(d.proteina).toBeCloseTo(0.25);
    expect(d.carbo).toBeCloseTo(0.5);
    expect(d.gordura).toBeCloseTo(0.25);
  });

  it("devolve zeros sem macros", () => {
    expect(distribuicaoKcal({ kcal: 0, proteina_g: 0, carbo_g: 0, gordura_g: 0 })).toEqual({
      proteina: 0,
      carbo: 0,
      gordura: 0,
    });
  });
});
