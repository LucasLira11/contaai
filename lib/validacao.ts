import type { AnaliseModelo, ItemNutricional } from "./tipos";
import { MARGEM_PADRAO, arredondar } from "./nutricao";

export type ResultadoValidacao =
  | { ok: true; dados: AnaliseModelo }
  | { ok: false; erro: string };

export const TIPOS_IMAGEM_ACEITOS = ["image/jpeg", "image/png", "image/webp"] as const;
export type TipoImagem = (typeof TIPOS_IMAGEM_ACEITOS)[number];

/** Tamanho máximo do upload (abaixo do limite de 4,5 MB da Vercel). */
export const TAMANHO_MAX_BYTES = 4 * 1024 * 1024;

/** Limites de sanidade para descartar alucinações absurdas. */
const PORCAO_MAX_G = 5000;
const KCAL_MAX_ITEM = 10000;

function paraNumero(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function validarItem(raw: unknown, indice: number): ItemNutricional | string {
  if (typeof raw !== "object" || raw === null) return `item ${indice + 1} não é um objeto`;
  const r = raw as Record<string, unknown>;

  const nome = typeof r.nome === "string" ? r.nome.trim() : "";
  if (!nome) return `item ${indice + 1} sem nome`;

  const campos = ["porcao_g", "kcal", "proteina_g", "carbo_g", "gordura_g"] as const;
  const valores: Partial<Record<(typeof campos)[number], number>> = {};
  for (const c of campos) {
    const n = paraNumero(r[c]);
    if (n === null) return `item "${nome}": campo ${c} ausente ou inválido`;
    if (n < 0) return `item "${nome}": campo ${c} negativo`;
    valores[c] = n;
  }
  if (valores.porcao_g! > PORCAO_MAX_G) return `item "${nome}": porção fora do razoável`;
  if (valores.kcal! > KCAL_MAX_ITEM) return `item "${nome}": kcal fora do razoável`;

  return {
    nome: nome.slice(0, 80),
    porcao_g: arredondar(valores.porcao_g!, 0),
    kcal: arredondar(valores.kcal!, 0),
    proteina_g: arredondar(valores.proteina_g!, 1),
    carbo_g: arredondar(valores.carbo_g!, 1),
    gordura_g: arredondar(valores.gordura_g!, 1),
  };
}

/**
 * Valida (e normaliza) a resposta do modelo. Aceita string JSON ou objeto já
 * parseado. Nunca lança exceção: devolve `{ ok: false, erro }` em vez disso.
 */
export function validarAnalise(entrada: unknown): ResultadoValidacao {
  let dado: unknown = entrada;

  if (typeof entrada === "string") {
    const texto = entrada
      .trim()
      // Alguns modelos embrulham em ```json ... ``` mesmo com schema.
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "");
    if (!texto) return { ok: false, erro: "resposta vazia do modelo" };
    try {
      dado = JSON.parse(texto);
    } catch {
      return { ok: false, erro: "resposta do modelo não é JSON válido" };
    }
  }

  if (typeof dado !== "object" || dado === null || Array.isArray(dado)) {
    return { ok: false, erro: "resposta do modelo não é um objeto" };
  }
  const obj = dado as Record<string, unknown>;

  if (!Array.isArray(obj.itens)) {
    return { ok: false, erro: "campo itens ausente ou não é lista" };
  }

  const itens: ItemNutricional[] = [];
  for (let i = 0; i < obj.itens.length; i++) {
    const r = validarItem(obj.itens[i], i);
    if (typeof r === "string") return { ok: false, erro: r };
    itens.push(r);
  }

  const somaKcal = itens.reduce((a, i) => a + i.kcal, 0);
  let kcal_min = paraNumero(obj.kcal_min);
  let kcal_max = paraNumero(obj.kcal_max);

  // Faixa ausente ou incoerente: deriva ±20% da soma dos itens.
  if (kcal_min === null || kcal_max === null || kcal_min < 0 || kcal_max <= 0) {
    kcal_min = somaKcal * (1 - MARGEM_PADRAO);
    kcal_max = somaKcal * (1 + MARGEM_PADRAO);
  }
  if (kcal_min > kcal_max) [kcal_min, kcal_max] = [kcal_max, kcal_min];

  const observacoes =
    typeof obj.observacoes === "string" ? obj.observacoes.trim().slice(0, 1000) : "";

  return {
    ok: true,
    dados: {
      itens,
      kcal_min: arredondar(kcal_min, 0),
      kcal_max: arredondar(kcal_max, 0),
      observacoes,
    },
  };
}

/**
 * Detecta o tipo real da imagem pelos primeiros bytes (assinatura), para não
 * confiar só no Content-Type enviado pelo cliente.
 */
export function detectarTipoImagem(bytes: Uint8Array): TipoImagem | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return "image/webp";
  }
  return null;
}
