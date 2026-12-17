/**
 * Utilitários de imagem. `prepararImagem` roda SÓ no navegador (usa canvas);
 * as funções puras de cálculo/detecção podem ser testadas no Node.
 */

export const LADO_MAX_PX = 1024;
export const QUALIDADE_JPEG = 0.8;
export const LADO_MINIATURA_PX = 96;
/** Teto do arquivo enviado. Bem abaixo do limite da rota (4 MB). */
export const BYTES_MAX_ENVIO = 900 * 1024;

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

const MARCAS_HEIC = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"]);

/**
 * Diz se o arquivo parece HEIC/HEIF (formato padrão de muitos celulares),
 * pelo tipo, pela extensão ou pela assinatura `ftyp` nos primeiros bytes.
 */
export function pareceHeic(cabecalho: Uint8Array, nome = "", tipo = ""): boolean {
  if (/^image\/hei[cf](-sequence)?$/i.test(tipo)) return true;
  if (/\.hei[cf]$/i.test(nome)) return true;
  if (cabecalho.length < 12) return false;
  const ftyp = String.fromCharCode(...cabecalho.slice(4, 8));
  if (ftyp !== "ftyp") return false;
  const marca = String.fromCharCode(...cabecalho.slice(8, 12)).toLowerCase();
  return MARCAS_HEIC.has(marca);
}

/** "4,8 MB", "180 KB". */
export function formatarBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// ---------------- Navegador ----------------

type Fonte = { desenhavel: CanvasImageSource; largura: number; altura: number; liberar: () => void };

async function decodificarNativo(arquivo: Blob): Promise<Fonte | null> {
  // createImageBitmap respeita a orientação EXIF (fotos de celular).
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
      return { desenhavel: bmp, largura: bmp.width, altura: bmp.height, liberar: () => bmp.close() };
    } catch {
      // tenta com <img> abaixo
    }
  }
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    if (!img.naturalWidth) throw new Error("vazia");
    return {
      desenhavel: img,
      largura: img.naturalWidth,
      altura: img.naturalHeight,
      liberar: () => URL.revokeObjectURL(url),
    };
  } catch {
    URL.revokeObjectURL(url);
    return null;
  }
}

async function decodificarHeic(arquivo: Blob): Promise<Fonte | null> {
  try {
    // Carregado só quando necessário (pacote grande).
    const { heicTo } = await import("heic-to/next");
    const bmp = await heicTo({ blob: arquivo, type: "bitmap" });
    return { desenhavel: bmp, largura: bmp.width, altura: bmp.height, liberar: () => bmp.close() };
  } catch {
    return null;
  }
}

function desenhar(fonte: Fonte, ladoMax: number): HTMLCanvasElement {
  const { largura, altura } = dimensoesRedimensionadas(fonte.largura, fonte.altura, ladoMax);
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Seu navegador não conseguiu processar a imagem.");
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
  /** JPEG redimensionado para envio (≤ ~900 KB). */
  blob: Blob;
  /** Miniatura pequena (data URL) para o histórico. */
  miniatura: string;
  /** Tamanho do arquivo original, para mostrar a redução. */
  bytesOriginal: number;
}

/**
 * Lê qualquer foto (JPEG, PNG, WebP, HEIC…), reduz para no máximo 1024 px no
 * lado maior, converte para JPEG ~0,8 (baixando a qualidade se ainda passar
 * de ~900 KB) e gera uma miniatura de 96 px para o histórico.
 */
export async function prepararImagem(arquivo: File): Promise<ImagemPreparada> {
  const cabecalho = new Uint8Array(await arquivo.slice(0, 16).arrayBuffer());
  const heic = pareceHeic(cabecalho, arquivo.name, arquivo.type);

  // Safari abre HEIC nativamente; Chrome/Android precisa do conversor.
  let fonte = await decodificarNativo(arquivo);
  if (!fonte && heic) fonte = await decodificarHeic(arquivo);
  if (!fonte) {
    throw new Error(
      heic
        ? "Não consegui abrir esta foto HEIC. Tente tirar a foto pelo botão Câmera."
        : `Não consegui abrir esta imagem (${formatarBytes(arquivo.size)}). Tente outra foto ou use o botão Câmera.`,
    );
  }

  try {
    let canvas = desenhar(fonte, LADO_MAX_PX);
    let blob = await canvasParaBlob(canvas, QUALIDADE_JPEG);
    // Garante arquivo pequeno: baixa a qualidade e, se preciso, o tamanho.
    for (const q of [0.7, 0.6]) {
      if (blob.size <= BYTES_MAX_ENVIO) break;
      blob = await canvasParaBlob(canvas, q);
    }
    if (blob.size > BYTES_MAX_ENVIO) {
      canvas = desenhar(fonte, 768);
      blob = await canvasParaBlob(canvas, 0.6);
    }
    const miniatura = desenhar(fonte, LADO_MINIATURA_PX).toDataURL("image/jpeg", 0.6);
    return { blob, miniatura, bytesOriginal: arquivo.size };
  } finally {
    fonte.liberar();
  }
}
