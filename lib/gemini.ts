/**
 * Integração com o Gemini. Importado SOMENTE pela rota de API (servidor):
 * a chave nunca chega ao navegador.
 */
import { ApiError, GoogleGenAI, createPartFromBase64 } from "@google/genai";
import type { TipoImagem } from "./validacao";

/** Flash-Lite GA com entrada de imagem e cota gratuita. Troque via GEMINI_MODEL. */
export const MODELO_PADRAO = "gemini-3.5-flash-lite";

export const SYSTEM_PROMPT = `Você é um nutricionista brasileiro que estima calorias e macronutrientes a partir de fotos de pratos.

Tarefa:
1. Identifique cada alimento visível no prato. Separe itens distintos (ex.: arroz, feijão, bife, salada, farofa).
2. Estime a porção de cada item em gramas usando o prato, os talheres, copos e as mãos como referência de escala (prato raso comum ≈ 24–27 cm; garfo ≈ 19 cm; colher de sopa cheia de arroz ≈ 25 g).
3. Considere o preparo brasileiro comum: arroz branco refogado com óleo e alho, feijão carioca ou preto cozido com tempero, farofa de mandioca com manteiga/óleo, carnes grelhadas ou fritas, saladas sem molho salvo se visível.
4. Use a Tabela Brasileira de Composição de Alimentos (TACO/UNICAMP) como referência de valores sempre que possível; na falta, use a TBCA ou a USDA.
5. Se o usuário informar alimentos ou porções no texto, priorize essa informação sobre a sua estimativa visual. Se houver uma CORREÇÃO do usuário sobre uma análise anterior, trate-a como verdade: troque o item indicado pelo alimento correto e recalcule os valores dele.
6. Diferencie as proteínas com cuidado antes de nomear:
   - Frango (peito/filé): fibras longas e paralelas, cor bege-clara a dourada, marcas de grelha, bordas secas; coxa/sobrecoxa com pele e osso.
   - Peixe: lascas/flocos que se separam em camadas, textura úmida e laminada, cor branca, rosada ou alaranjada (salmão), às vezes pele prateada ou escamas.
   - Carne bovina: marrom escura, gordura branca nas bordas, interior rosado; porco: rosado-claro, costuma ter capa de gordura.
   Na dúvida entre opções, escolha a mais comum numa refeição caseira brasileira (peito de frango grelhado é bem mais comum que filé de peixe) e cite a alternativa em observacoes (ex.: "A proteína parece frango, mas pode ser peixe").
7. Seja conservador: não invente itens que não estão visíveis. Na dúvida sobre a porção, escolha um valor intermediário.
8. Para cada item, informe porcao_g, kcal, proteina_g, carbo_g e gordura_g referentes à porção estimada (não por 100 g).
9. kcal_min e kcal_max devem representar a faixa plausível do TOTAL do prato, considerando a incerteza de porção e de ingredientes ocultos (óleo, manteiga, molhos, açúcar). kcal_min ≤ soma das kcal dos itens ≤ kcal_max.
10. Em observacoes, explique em 1 a 3 frases curtas as principais incertezas (óleo do preparo, molhos, itens escondidos, tamanho real) e qualquer suposição feita.
11. Se a imagem não contiver comida, devolva itens como lista vazia, kcal_min e kcal_max 0, e explique em observacoes.

Responda sempre em português do Brasil, com nomes de alimentos simples (ex.: "Arroz branco", "Feijão carioca", "Filé de frango grelhado").`;

/** JSON Schema da saída estruturada (formato fixo exigido pela tela). */
export const SCHEMA_RESPOSTA = {
  type: "object",
  properties: {
    itens: {
      type: "array",
      items: {
        type: "object",
        properties: {
          nome: { type: "string", description: "Nome do alimento em português" },
          porcao_g: { type: "number", minimum: 0, description: "Porção estimada em gramas" },
          kcal: { type: "number", minimum: 0, description: "Calorias da porção" },
          proteina_g: { type: "number", minimum: 0, description: "Proteína em gramas na porção" },
          carbo_g: { type: "number", minimum: 0, description: "Carboidrato em gramas na porção" },
          gordura_g: { type: "number", minimum: 0, description: "Gordura em gramas na porção" },
        },
        required: ["nome", "porcao_g", "kcal", "proteina_g", "carbo_g", "gordura_g"],
        propertyOrdering: ["nome", "porcao_g", "kcal", "proteina_g", "carbo_g", "gordura_g"],
      },
    },
    kcal_min: { type: "number", minimum: 0, description: "Limite inferior plausível do total" },
    kcal_max: { type: "number", minimum: 0, description: "Limite superior plausível do total" },
    observacoes: { type: "string", description: "Incertezas e suposições, em português" },
  },
  required: ["itens", "kcal_min", "kcal_max", "observacoes"],
  propertyOrdering: ["itens", "kcal_min", "kcal_max", "observacoes"],
} as const;

export class ErroGemini extends Error {
  constructor(
    message: string,
    public readonly tipo: "cota" | "imagem" | "config" | "falha",
  ) {
    super(message);
    this.name = "ErroGemini";
  }
}

let cliente: GoogleGenAI | null = null;
function obterCliente(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new ErroGemini("GEMINI_API_KEY não configurada.", "config");
  cliente ??= new GoogleGenAI({ apiKey });
  return cliente;
}

function classificarErro(e: unknown): ErroGemini {
  if (e instanceof ErroGemini) return e;
  const status = e instanceof ApiError ? e.status : undefined;
  const msg = e instanceof Error ? e.message : String(e);

  if (status === 429 || /RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(msg)) {
    return new ErroGemini(msg, "cota");
  }
  if (status === 401 || status === 403 || /API key not valid|PERMISSION_DENIED/i.test(msg)) {
    return new ErroGemini(msg, "config");
  }
  if (status === 404 || /not found|is not supported/i.test(msg)) {
    // Modelo inexistente/descontinuado: problema de configuração.
    return new ErroGemini(msg, "config");
  }
  if (status === 400 && /image|inline_data|mime/i.test(msg)) {
    return new ErroGemini(msg, "imagem");
  }
  return new ErroGemini(msg, "falha");
}

export interface EntradaAnalise {
  imagem: Uint8Array;
  mimeType: TipoImagem;
  texto?: string;
  /** Correção do usuário sobre uma análise anterior da mesma foto. */
  correcao?: string;
}

/** Chama o Gemini e devolve o texto JSON bruto (validado depois). */
export async function analisarPrato({ imagem, mimeType, texto, correcao }: EntradaAnalise): Promise<string> {
  const ai = obterCliente();
  const modelo = process.env.GEMINI_MODEL?.trim() || MODELO_PADRAO;

  const partesPedido = ["Analise este prato."];
  if (texto?.trim()) partesPedido.push(`Informações do usuário: "${texto.trim()}"`);
  if (correcao?.trim()) {
    partesPedido.push(
      `CORREÇÃO do usuário sobre a análise anterior desta mesma foto (siga à risca): "${correcao.trim()}"`,
    );
  }
  const pedido = partesPedido.join("\n");

  try {
    const resposta = await ai.models.generateContent({
      model: modelo,
      contents: [
        {
          role: "user",
          parts: [createPartFromBase64(Buffer.from(imagem).toString("base64"), mimeType), { text: pedido }],
        },
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseJsonSchema: SCHEMA_RESPOSTA,
        temperature: 0.2,
        maxOutputTokens: 2048,
      },
    });
    const saida = resposta.text;
    if (!saida) throw new ErroGemini("O modelo não devolveu resposta.", "falha");
    return saida;
  } catch (e) {
    throw classificarErro(e);
  }
}
