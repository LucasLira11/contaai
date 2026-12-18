import type { AnaliseModelo, ErroApi } from "./tipos";
import { validarAnalise } from "./validacao";

export const CHAVE_PASSCODE = "contaai:passcode";

interface OpcoesErro {
  /** Pede o código de acesso de novo. */
  passcodeInvalido?: boolean;
  /** O Google recusou por cota esgotada. */
  cotaEsgotada?: boolean;
  /** O pedido chegou ao Gemini (conta no contador de uso). */
  gastouCota?: boolean;
}

/** Erro amigável para mostrar na tela. */
export class ErroAnalise extends Error {
  readonly passcodeInvalido: boolean;
  readonly cotaEsgotada: boolean;
  readonly gastouCota: boolean;

  constructor(message: string, opcoes: OpcoesErro = {}) {
    super(message);
    this.name = "ErroAnalise";
    this.passcodeInvalido = opcoes.passcodeInvalido ?? false;
    this.cotaEsgotada = opcoes.cotaEsgotada ?? false;
    this.gastouCota = opcoes.gastouCota ?? false;
  }
}

/** Códigos de erro da rota que só acontecem depois de chamar o Gemini. */
const CODIGOS_APOS_MODELO = new Set<ErroApi["codigo"]>(["sem_alimentos", "modelo"]);

const TIMEOUT_MS = 70_000;

export async function enviarParaAnalise(
  imagem: Blob,
  texto: string,
  passcode: string,
  correcao?: string,
): Promise<AnaliseModelo> {
  const form = new FormData();
  form.append("imagem", imagem, "prato.jpg");
  if (texto.trim()) form.append("texto", texto.trim());
  if (correcao?.trim()) form.append("correcao", correcao.trim());

  const controle = new AbortController();
  const timer = setTimeout(() => controle.abort(), TIMEOUT_MS);

  let resp: Response;
  try {
    resp = await fetch("/api/analyze", {
      method: "POST",
      headers: { "x-passcode": passcode },
      body: form,
      signal: controle.signal,
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") {
      throw new ErroAnalise("A análise demorou demais. Verifique a conexão e tente de novo.");
    }
    throw new ErroAnalise("Sem conexão com o servidor. Verifique sua internet e tente de novo.");
  } finally {
    clearTimeout(timer);
  }

  let corpo: unknown = null;
  try {
    corpo = await resp.json();
  } catch {
    // corpo não-JSON (ex.: erro da plataforma)
  }

  if (!resp.ok) {
    const e = corpo as Partial<ErroApi> | null;
    if (resp.status === 401) {
      throw new ErroAnalise("Código de acesso inválido. Digite de novo.", { passcodeInvalido: true });
    }
    if (resp.status === 429 || e?.codigo === "cota") {
      throw new ErroAnalise(e?.erro ?? "A cota gratuita do Gemini acabou por agora.", { cotaEsgotada: true });
    }
    if (resp.status === 413) {
      throw new ErroAnalise("Imagem grande demais. Tente outra foto.");
    }
    throw new ErroAnalise(e?.erro ?? `Erro inesperado do servidor (${resp.status}).`, {
      gastouCota: e?.codigo !== undefined && CODIGOS_APOS_MODELO.has(e.codigo),
    });
  }

  const validado = validarAnalise(corpo);
  if (!validado.ok) {
    throw new ErroAnalise("Resposta inesperada do servidor. Tente de novo.", { gastouCota: true });
  }
  return validado.dados;
}
