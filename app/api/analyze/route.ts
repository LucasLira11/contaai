import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { ErroGemini, analisarPrato } from "@/lib/gemini";
import type { AnaliseModelo, ErroApi } from "@/lib/tipos";
import {
  TAMANHO_MAX_BYTES,
  TIPOS_IMAGEM_ACEITOS,
  detectarTipoImagem,
  validarAnalise,
} from "@/lib/validacao";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const TEXTO_MAX = 500;

function erro(status: number, codigo: ErroApi["codigo"], mensagem: string) {
  return NextResponse.json<ErroApi>({ erro: mensagem, codigo }, { status });
}

/** Comparação em tempo constante para não vazar o passcode por timing. */
function passcodeConfere(recebido: string | null, esperado: string): boolean {
  if (!recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  if (a.length !== b.length) {
    timingSafeEqual(b, b);
    return false;
  }
  return timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const esperado = process.env.APP_PASSCODE;
  if (!esperado) {
    // Falha fechada: sem passcode configurado, ninguém usa a cota.
    return erro(500, "config", "Servidor sem APP_PASSCODE configurado.");
  }
  if (!passcodeConfere(req.headers.get("x-passcode"), esperado)) {
    return erro(401, "sem_passcode", "Código de acesso inválido.");
  }

  // Recusa cedo corpos claramente grandes demais.
  const tamanhoDeclarado = Number(req.headers.get("content-length") ?? 0);
  if (tamanhoDeclarado > TAMANHO_MAX_BYTES + 64 * 1024) {
    return erro(413, "imagem_grande", "Imagem grande demais (máx. 4 MB).");
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return erro(400, "imagem_invalida", "Envio inválido. Escolha a foto novamente.");
  }

  const arquivo = form.get("imagem");
  if (!(arquivo instanceof File) || arquivo.size === 0) {
    return erro(400, "imagem_invalida", "Nenhuma imagem recebida.");
  }
  if (arquivo.size > TAMANHO_MAX_BYTES) {
    return erro(413, "imagem_grande", "Imagem grande demais (máx. 4 MB).");
  }
  if (!(TIPOS_IMAGEM_ACEITOS as readonly string[]).includes(arquivo.type)) {
    return erro(415, "imagem_invalida", "Formato não suportado. Use JPEG, PNG ou WebP.");
  }

  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const tipoReal = detectarTipoImagem(bytes);
  if (!tipoReal) {
    return erro(415, "imagem_invalida", "O arquivo não parece ser uma imagem JPEG, PNG ou WebP.");
  }

  const textoBruto = form.get("texto");
  const texto = typeof textoBruto === "string" ? textoBruto.slice(0, TEXTO_MAX) : undefined;
  const correcaoBruta = form.get("correcao");
  const correcao = typeof correcaoBruta === "string" ? correcaoBruta.slice(0, TEXTO_MAX) : undefined;

  let bruto: string;
  try {
    bruto = await analisarPrato({ imagem: bytes, mimeType: tipoReal, texto, correcao });
  } catch (e) {
    const err = e instanceof ErroGemini ? e : new ErroGemini(String(e), "falha");
    console.error("[analyze] erro do Gemini:", err.tipo, err.message);
    switch (err.tipo) {
      case "cota":
        return erro(
          429,
          "cota",
          "A cota gratuita do Gemini acabou por agora. Espere um minuto ou tente amanhã (a cota diária renova à meia-noite do horário do Pacífico).",
        );
      case "imagem":
        return erro(422, "imagem_invalida", "O modelo não conseguiu ler esta imagem. Tente outra foto.");
      case "config":
        return erro(500, "config", "Problema de configuração do servidor (chave ou modelo do Gemini).");
      default:
        return erro(502, "modelo", "O serviço de análise falhou. Tente de novo em instantes.");
    }
  }

  const validado = validarAnalise(bruto);
  if (!validado.ok) {
    console.error("[analyze] resposta inválida do modelo:", validado.erro);
    return erro(502, "modelo", "O modelo devolveu uma resposta inesperada. Tente de novo.");
  }
  if (validado.dados.itens.length === 0) {
    return erro(
      422,
      "sem_alimentos",
      validado.dados.observacoes || "Não identifiquei alimentos nesta foto. Tente outro ângulo.",
    );
  }

  return NextResponse.json<AnaliseModelo>(validado.dados, {
    headers: { "Cache-Control": "no-store" },
  });
}
