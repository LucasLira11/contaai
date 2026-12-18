/**
 * Contador local de uso da cota do Gemini (por aparelho, sem servidor).
 * A cota diária do Gemini renova à meia-noite do horário do Pacífico,
 * então o "dia" do contador segue esse fuso, não o do celular.
 */

export const CHAVE_USO = "contaai:uso:v1";
export const CHAVE_LIMITE = "contaai:limite:v1";
export const LIMITE_PADRAO = 500;
/** A partir desta fração do limite o contador fica em alerta. */
export const FRACAO_ALERTA = 0.8;
const FUSO_COTA = "America/Los_Angeles";

export interface EstadoUso {
  /** Dia da cota (AAAA-MM-DD no fuso do Pacífico). */
  dia: string;
  usadas: number;
  /** O Google já respondeu "cota esgotada" neste dia. */
  esgotado: boolean;
}

export type NivelUso = "ok" | "alerta" | "esgotado";

/** Dia da cota (AAAA-MM-DD) no fuso do Pacífico. */
export function diaDaCota(agora: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSO_COTA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(agora);
}

/**
 * Momento em que a cota renova (próxima meia-noite no Pacífico).
 * Nos dois dias de troca de horário de verão pode errar em 1 hora.
 */
export function proximaRenovacao(agora: Date): Date {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: FUSO_COTA,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(agora);
  const valor = (t: string) => Number(partes.find((p) => p.type === t)?.value ?? 0);
  const decorridoS = valor("hour") * 3600 + valor("minute") * 60 + valor("second");
  const restanteMs = (24 * 3600 - decorridoS) * 1000 - agora.getMilliseconds();
  return new Date(agora.getTime() + restanteMs);
}

/** Estado do dia atual (zera se o dia salvo já passou). */
export function usoDoDia(estado: EstadoUso | null, agora: Date): EstadoUso {
  const dia = diaDaCota(agora);
  return estado && estado.dia === dia ? estado : { dia, usadas: 0, esgotado: false };
}

/** Soma uma análise ao contador do dia. */
export function registrarUso(estado: EstadoUso | null, agora: Date): EstadoUso {
  const atual = usoDoDia(estado, agora);
  return { ...atual, usadas: atual.usadas + 1 };
}

/** Marca que o Google recusou por cota neste dia. */
export function marcarEsgotado(estado: EstadoUso | null, agora: Date): EstadoUso {
  return { ...usoDoDia(estado, agora), esgotado: true };
}

export function nivelDeUso(estado: EstadoUso, limite: number): NivelUso {
  if (estado.esgotado || (limite > 0 && estado.usadas >= limite)) return "esgotado";
  if (limite > 0 && estado.usadas >= limite * FRACAO_ALERTA) return "alerta";
  return "ok";
}

/** Normaliza o limite digitado (inteiro de 1 a 100.000). */
export function normalizarLimite(valor: unknown): number | null {
  const n = typeof valor === "number" ? valor : Number(String(valor ?? "").trim());
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.min(100_000, Math.round(n));
}

/** Lê o estado salvo, tolerando lixo. */
export function parseUso(json: string | null): EstadoUso | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as Partial<EstadoUso> | null;
    if (
      v &&
      typeof v.dia === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(v.dia) &&
      typeof v.usadas === "number" &&
      Number.isFinite(v.usadas) &&
      v.usadas >= 0
    ) {
      return { dia: v.dia, usadas: Math.floor(v.usadas), esgotado: v.esgotado === true };
    }
  } catch {
    // ignora
  }
  return null;
}

// ---------- localStorage (só no navegador) ----------

export function carregarUso(): EstadoUso | null {
  try {
    return parseUso(localStorage.getItem(CHAVE_USO));
  } catch {
    return null;
  }
}

export function salvarUso(estado: EstadoUso): void {
  try {
    localStorage.setItem(CHAVE_USO, JSON.stringify(estado));
  } catch {
    // storage cheio/bloqueado: contador só fica em memória
  }
}

export function carregarLimite(): number {
  try {
    return normalizarLimite(localStorage.getItem(CHAVE_LIMITE)) ?? LIMITE_PADRAO;
  } catch {
    return LIMITE_PADRAO;
  }
}

export function salvarLimite(limite: number): void {
  try {
    localStorage.setItem(CHAVE_LIMITE, String(limite));
  } catch {
    // ignora
  }
}
