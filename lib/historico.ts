import type { Faixa, ItemNutricional, Refeicao, Totais } from "./tipos";
import { somarFaixas, somarTotais } from "./nutricao";

export const CHAVE_HISTORICO = "contaai:historico:v1";
/** Mantém só os últimos N dias para não lotar o localStorage. */
export const DIAS_GUARDADOS = 30;

export interface Dia {
  /** AAAA-MM-DD no fuso local. */
  chave: string;
  refeicoes: Refeicao[];
  totais: Totais;
  faixa: Faixa;
}

/** Chave do dia (AAAA-MM-DD) no fuso local do aparelho. */
export function chaveDia(data: Date): string {
  const a = data.getFullYear();
  const m = String(data.getMonth() + 1).padStart(2, "0");
  const d = String(data.getDate()).padStart(2, "0");
  return `${a}-${m}-${d}`;
}

function ehTotais(v: unknown): v is Totais {
  if (typeof v !== "object" || v === null) return false;
  const t = v as Record<string, unknown>;
  return ["kcal", "proteina_g", "carbo_g", "gordura_g"].every(
    (k) => typeof t[k] === "number" && Number.isFinite(t[k]),
  );
}

function ehItem(v: unknown): v is ItemNutricional {
  return (
    ehTotais(v) &&
    typeof (v as unknown as Record<string, unknown>).nome === "string" &&
    typeof (v as unknown as Record<string, unknown>).porcao_g === "number"
  );
}

/** Confere se um objeto lido do storage tem o formato de Refeicao. */
export function ehRefeicao(v: unknown): v is Refeicao {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  const faixa = r.faixa as Record<string, unknown> | undefined;
  return (
    typeof r.id === "string" &&
    typeof r.criadaEm === "string" &&
    !Number.isNaN(Date.parse(r.criadaEm)) &&
    Array.isArray(r.itens) &&
    r.itens.every(ehItem) &&
    ehTotais(r.totais) &&
    typeof faixa === "object" &&
    faixa !== null &&
    ehTotais(faixa.min) &&
    ehTotais(faixa.max) &&
    (r.miniatura === undefined || typeof r.miniatura === "string") &&
    (r.observacoes === undefined || typeof r.observacoes === "string")
  );
}

/** Lê o histórico de uma string JSON, descartando entradas corrompidas. */
export function parseHistorico(json: string | null): Refeicao[] {
  if (!json) return [];
  try {
    const dado: unknown = JSON.parse(json);
    return Array.isArray(dado) ? dado.filter(ehRefeicao) : [];
  } catch {
    return [];
  }
}

/** Remove refeições mais antigas que `dias` dias em relação a `agora`. */
export function podarAntigas(
  refeicoes: Refeicao[],
  agora: Date,
  dias = DIAS_GUARDADOS,
): Refeicao[] {
  const limite = new Date(agora);
  limite.setHours(0, 0, 0, 0);
  limite.setDate(limite.getDate() - (dias - 1));
  return refeicoes.filter((r) => new Date(r.criadaEm) >= limite);
}

/** Agrupa por dia (mais recente primeiro), com totais e faixa somados. */
export function agruparPorDia(refeicoes: Refeicao[]): Dia[] {
  const mapa = new Map<string, Refeicao[]>();
  for (const r of refeicoes) {
    const k = chaveDia(new Date(r.criadaEm));
    const lista = mapa.get(k);
    if (lista) lista.push(r);
    else mapa.set(k, [r]);
  }
  return [...mapa.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([chave, lista]) => {
      const ordenadas = [...lista].sort((a, b) => a.criadaEm.localeCompare(b.criadaEm));
      return {
        chave,
        refeicoes: ordenadas,
        totais: somarTotais(ordenadas.map((r) => r.totais)),
        faixa: somarFaixas(ordenadas.map((r) => r.faixa)),
      };
    });
}

// ---------- Acesso ao localStorage (só no navegador) ----------

export function carregarHistorico(): Refeicao[] {
  if (typeof window === "undefined") return [];
  try {
    return parseHistorico(window.localStorage.getItem(CHAVE_HISTORICO));
  } catch {
    return [];
  }
}

/**
 * Grava o histórico. Se o storage estiver cheio, tenta de novo sem as
 * miniaturas mais antigas. Devolve a lista efetivamente gravada.
 */
export function salvarHistorico(refeicoes: Refeicao[]): Refeicao[] {
  if (typeof window === "undefined") return refeicoes;
  let lista = podarAntigas(refeicoes, new Date());
  for (;;) {
    try {
      window.localStorage.setItem(CHAVE_HISTORICO, JSON.stringify(lista));
      return lista;
    } catch {
      // Remove a miniatura da refeição mais antiga que ainda tiver uma.
      const ordenadas = [...lista].sort((a, b) => a.criadaEm.localeCompare(b.criadaEm));
      const alvo = ordenadas.find((r) => r.miniatura);
      if (!alvo) throw new Error("Armazenamento do navegador cheio.");
      lista = lista.map((r) => (r.id === alvo.id ? { ...r, miniatura: undefined } : r));
    }
  }
}

export function novoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
