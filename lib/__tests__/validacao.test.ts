import { describe, expect, it } from "vitest";
import { detectarTipoImagem, validarAnalise } from "../validacao";

const valido = {
  itens: [
    { nome: "Arroz branco", porcao_g: 150, kcal: 192, proteina_g: 3.8, carbo_g: 42.2, gordura_g: 0.3 },
    { nome: "Feijão carioca", porcao_g: 100, kcal: 76, proteina_g: 4.8, carbo_g: 13.6, gordura_g: 0.5 },
  ],
  kcal_min: 230,
  kcal_max: 340,
  observacoes: "Óleo do refogado não visível.",
};

describe("validarAnalise", () => {
  it("aceita objeto válido", () => {
    const r = validarAnalise(valido);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dados).toEqual(valido);
  });

  it("aceita string JSON, inclusive embrulhada em ```json", () => {
    expect(validarAnalise(JSON.stringify(valido)).ok).toBe(true);
    expect(validarAnalise("```json\n" + JSON.stringify(valido) + "\n```").ok).toBe(true);
  });

  it("rejeita JSON malformado sem lançar exceção", () => {
    const r = validarAnalise('{"itens": [ {"nome": "Arroz"');
    expect(r).toEqual({ ok: false, erro: "resposta do modelo não é JSON válido" });
  });

  it("rejeita string vazia, null, array e tipos errados", () => {
    expect(validarAnalise("").ok).toBe(false);
    expect(validarAnalise("   ").ok).toBe(false);
    expect(validarAnalise(null).ok).toBe(false);
    expect(validarAnalise([valido]).ok).toBe(false);
    expect(validarAnalise(42).ok).toBe(false);
    expect(validarAnalise("null").ok).toBe(false);
  });

  it("rejeita itens ausentes ou que não são lista", () => {
    expect(validarAnalise({ ...valido, itens: undefined }).ok).toBe(false);
    expect(validarAnalise({ ...valido, itens: "arroz" }).ok).toBe(false);
  });

  it("rejeita item sem nome, com campo faltando, negativo ou absurdo", () => {
    const base = valido.itens[0];
    expect(validarAnalise({ ...valido, itens: [{ ...base, nome: "  " }] }).ok).toBe(false);
    const { kcal: _k, ...semKcal } = base;
    expect(validarAnalise({ ...valido, itens: [semKcal] }).ok).toBe(false);
    expect(validarAnalise({ ...valido, itens: [{ ...base, gordura_g: -1 }] }).ok).toBe(false);
    expect(validarAnalise({ ...valido, itens: [{ ...base, porcao_g: 99999 }] }).ok).toBe(false);
    expect(validarAnalise({ ...valido, itens: [{ ...base, kcal: "muito" }] }).ok).toBe(false);
  });

  it("converte números em string (inclusive com vírgula)", () => {
    const r = validarAnalise({
      ...valido,
      itens: [{ ...valido.itens[0], kcal: "192", proteina_g: "3,8" }],
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.dados.itens[0].kcal).toBe(192);
      expect(r.dados.itens[0].proteina_g).toBe(3.8);
    }
  });

  it("deriva faixa ±20% quando kcal_min/kcal_max faltam", () => {
    const r = validarAnalise({ itens: valido.itens, observacoes: "" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.dados.kcal_min).toBe(214); // 268 × 0,8
      expect(r.dados.kcal_max).toBe(322); // 268 × 1,2
    }
  });

  it("inverte faixa trocada e tolera observacoes ausente", () => {
    const r = validarAnalise({ itens: valido.itens, kcal_min: 340, kcal_max: 230 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.dados.kcal_min).toBe(230);
      expect(r.dados.kcal_max).toBe(340);
      expect(r.dados.observacoes).toBe("");
    }
  });

  it("aceita lista vazia (sem alimentos) para a rota decidir", () => {
    const r = validarAnalise({ itens: [], kcal_min: 0, kcal_max: 0, observacoes: "Sem comida." });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.dados.itens).toHaveLength(0);
  });
});

describe("detectarTipoImagem", () => {
  it("reconhece JPEG, PNG e WebP pela assinatura", () => {
    expect(detectarTipoImagem(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(
      detectarTipoImagem(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    ).toBe("image/png");
    const webp = new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ");
    expect(detectarTipoImagem(webp)).toBe("image/webp");
  });

  it("rejeita outros formatos e arquivos curtos", () => {
    expect(detectarTipoImagem(new TextEncoder().encode("GIF89a"))).toBeNull();
    expect(detectarTipoImagem(new TextEncoder().encode("%PDF-1.7"))).toBeNull();
    expect(detectarTipoImagem(new Uint8Array([0xff, 0xd8]))).toBeNull();
  });
});
