/**
 * Utilitários de imagem que rodam SÓ no navegador (usam canvas).
 */

export const LADO_MAX_PX = 1024;
export const QUALIDADE_JPEG = 0.8;
export const LADO_MINIATURA_PX = 96;

/** Calcula as dimensões finais mantendo a proporção. Função pura. */
export function dimensoesRedimensionadas(
  largura: number,
  altura: number,
  ladoMax: number,
): { largura: number; altura: number } {
  const maior = Math.max(largura, altura);
  if (maior <= ladoMax) return { largura, altura };
  const fator = ladoMax / maior;
  return {
    largura: Math.max(1, Math.round(largura * fator)),
    altura: Math.max(1, Math.round(altura * fator)),
  };
}

type Fonte = { desenhavel: CanvasImageSource; largura: number; altura: number; liberar: () => void };

async function decodificar(arquivo: Blob): Promise<Fonte> {
  // createImageBitmap respeita a orientação EXIF (fotos de celular).
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
      return { desenhavel: bmp, largura: bmp.width, altura: bmp.height, liberar: () => bmp.close() };
    } catch {
      // cai para <img> abaixo
    }
  }
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return {
      desenhavel: img,
      largura: img.naturalWidth,
      altura: img.naturalHeight,
      liberar: () => URL.revokeObjectURL(url),
    };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("Não foi possível ler esta imagem. Tente outra foto (JPEG, PNG ou WebP).");
  }
}

function desenhar(fonte: Fonte, ladoMax: number): HTMLCanvasElement {
  const { largura, altura } = dimensoesRedimensionadas(fonte.largura, fonte.altura, ladoMax);
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não suporta processamento de imagem.");
  ctx.fillStyle = "#fff"; // fundo branco para PNG com transparência
  ctx.fillRect(0, 0, largura, altura);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fonte.desenhavel, 0, 0, largura, altura);
  return canvas;
}

function canvasParaBlob(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Falha ao comprimir a imagem."))),
      "image/jpeg",
      qualidade,
    );
  });
}

export interface ImagemPreparada {
  /** JPEG redimensionado para envio. */
  blob: Blob;
  /** Miniatura pequena (data URL) para o histórico. */
  miniatura: string;
}

/**
 * Redimensiona para no máximo 1024 px no lado maior, converte para JPEG ~0,8
 * e gera uma miniatura de 96 px para o histórico.
 */
export async function prepararImagem(arquivo: Blob): Promise<ImagemPreparada> {
  const fonte = await decodificar(arquivo);
  try {
    const grande = desenhar(fonte, LADO_MAX_PX);
    const blob = await canvasParaBlob(grande, QUALIDADE_JPEG);
    const pequena = desenhar(fonte, LADO_MINIATURA_PX);
    const miniatura = pequena.toDataURL("image/jpeg", 0.6);
    return { blob, miniatura };
  } finally {
    fonte.liberar();
  }
}
