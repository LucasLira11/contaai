import type { Faixa, ItemNutricional, Totais } from "./tipos";

/** Margem usada quando não há faixa do modelo (±20%). */
export const MARGEM_PADRAO = 0.2;

export const TOTAIS_ZERO: Totais = {
  kcal: 0,
  proteina_g: 0,
  carbo_g: 0,
  gordura_g: 0,
};

/** Arredonda para `casas` decimais, evitando -0 e lixo de ponto flutuante. */
export function arredondar(valor: number, casas = 1): number {
  if (!Number.isFinite(valor)) return 0;
  const fator = 10 ** casas;
  const r = Math.round(valor * fator) / fator;
  return Object.is(r, -0) ? 0 : r;
}

/**
 * Recalcula kcal e macros de um item para uma nova porção, proporcionalmente
 * aos valores originais. Porção inválida ou negativa vira 0.
 */
export function recalcularItem(
  base: ItemNutricional,
  novaPorcao_g: number,
): ItemNutricional {
  const porcao = Number.isFinite(novaPorcao_g) && novaPorcao_g > 0 ? novaPorcao_g : 0;

  if (base.porcao_g <= 0) {
    // Sem porção de referência não há como escalar: mantém os valores
    // originais se a porção for a mesma, senão zera.
    return porcao === base.porcao_g
      ? { ...base }
      : { ...base, porcao_g: porcao, kcal: 0, proteina_g: 0, carbo_g: 0, gordura_g: 0 };
  }

  const fator = porcao / base.porcao_g;
  return {
    nome: base.nome,
    porcao_g: arredondar(porcao, 0),
    kcal: arredondar(base.kcal * fator, 0),
    proteina_g: arredondar(base.proteina_g * fator, 1),
    carbo_g: arredondar(base.carbo_g * fator, 1),
    gordura_g: arredondar(base.gordura_g * fator, 1),
  };
}

/** Soma kcal e macros de uma lista de itens (ou de totais). */
export function somarTotais(itens: ReadonlyArray<Totais>): Totais {
  const soma = itens.reduce<Totais>(
    (acc, i) => ({
      kcal: acc.kcal + (Number.isFinite(i.kcal) ? i.kcal : 0),
      proteina_g: acc.proteina_g + (Number.isFinite(i.proteina_g) ? i.proteina_g : 0),
      carbo_g: acc.carbo_g + (Number.isFinite(i.carbo_g) ? i.carbo_g : 0),
      gordura_g: acc.gordura_g + (Number.isFinite(i.gordura_g) ? i.gordura_g : 0),
    }),
    { ...TOTAIS_ZERO },
  );
  return {
    kcal: arredondar(soma.kcal, 0),
    proteina_g: arredondar(soma.proteina_g, 1),
    carbo_g: arredondar(soma.carbo_g, 1),
    gordura_g: arredondar(soma.gordura_g, 1),
  };
}

function escalarTotais(t: Totais, fator: number): Totais {
  return {
    kcal: arredondar(t.kcal * fator, 0),
    proteina_g: arredondar(t.proteina_g * fator, 1),
    carbo_g: arredondar(t.carbo_g * fator, 1),
    gordura_g: arredondar(t.gordura_g * fator, 1),
  };
}

/**
 * Converte a faixa de kcal do modelo em fatores relativos ao total original
 * (ex.: 0,85 e 1,25). Assim a faixa acompanha as porções editadas e vale
 * também para os macros. Garante min ≤ 1 ≤ max.
 */
export function fatoresDeFaixa(
  kcalBaseTotal: number,
  kcal_min: number,
  kcal_max: number,
): { fatorMin: number; fatorMax: number } {
  if (
    !Number.isFinite(kcalBaseTotal) ||
    kcalBaseTotal <= 0 ||
    !Number.isFinite(kcal_min) ||
    !Number.isFinite(kcal_max) ||
    kcal_max <= 0
  ) {
    return { fatorMin: 1 - MARGEM_PADRAO, fatorMax: 1 + MARGEM_PADRAO };
  }
  const lo = Math.min(kcal_min, kcal_max);
  const hi = Math.max(kcal_min, kcal_max);
  return {
    fatorMin: Math.max(0, Math.min(1, lo / kcalBaseTotal)),
    fatorMax: Math.max(1, hi / kcalBaseTotal),
  };
}

/** Faixa (mínimo–máximo) dos totais atuais a partir dos fatores. */
export function calcularFaixa(
  totais: Totais,
  fatores: { fatorMin: number; fatorMax: number },
): Faixa {
  return {
    min: escalarTotais(totais, fatores.fatorMin),
    max: escalarTotais(totais, fatores.fatorMax),
  };
}

/** Soma as faixas de várias refeições (para o total do dia). */
export function somarFaixas(faixas: ReadonlyArray<Faixa>): Faixa {
  return {
    min: somarTotais(faixas.map((f) => f.min)),
    max: somarTotais(faixas.map((f) => f.max)),
  };
}

/** Formata "a–b" ou só "a" quando iguais. */
export function formatarFaixa(min: number, max: number, unidade = ""): string {
  const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  const sufixo = unidade ? ` ${unidade}` : "";
  return min === max ? `${fmt(min)}${sufixo}` : `${fmt(min)}–${fmt(max)}${sufixo}`;
}

/**
 * Fração das calorias que vem de cada macro (Atwater: 4/4/9 kcal por grama).
 * Usado na barra colorida do total. Devolve zeros se não houver macros.
 */
export function distribuicaoKcal(t: Totais): {
  proteina: number;
  carbo: number;
  gordura: number;
} {
  const p = Math.max(0, t.proteina_g) * 4;
  const c = Math.max(0, t.carbo_g) * 4;
  const g = Math.max(0, t.gordura_g) * 9;
  const soma = p + c + g;
  if (!Number.isFinite(soma) || soma <= 0) return { proteina: 0, carbo: 0, gordura: 0 };
  return { proteina: p / soma, carbo: c / soma, gordura: g / soma };
}
