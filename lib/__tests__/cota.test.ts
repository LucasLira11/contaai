import { describe, expect, it } from "vitest";
import {
  diaDaCota,
  marcarEsgotado,
  nivelDeUso,
  normalizarLimite,
  parseUso,
  proximaRenovacao,
  registrarUso,
  usoDoDia,
} from "../cota";

// 18/12/2026 07:59 UTC = 17/12 23:59 no Pacífico (UTC-8, sem horário de verão).
const antesDaVirada = new Date("2026-12-18T07:59:00Z");
// 18/12/2026 08:01 UTC = 18/12 00:01 no Pacífico.
const depoisDaVirada = new Date("2026-12-18T08:01:00Z");

describe("dia da cota (fuso do Pacífico)", () => {
  it("vira à meia-noite do Pacífico, não à do Brasil", () => {
    expect(diaDaCota(antesDaVirada)).toBe("2026-12-17");
    expect(diaDaCota(depoisDaVirada)).toBe("2026-12-18");
    // 18/12 02:00 em Brasília (05:00 UTC) ainda é dia 17 no Pacífico.
    expect(diaDaCota(new Date("2026-12-18T05:00:00Z"))).toBe("2026-12-17");
  });

  it("calcula a próxima renovação", () => {
    expect(proximaRenovacao(antesDaVirada).toISOString()).toBe("2026-12-18T08:00:00.000Z");
    expect(proximaRenovacao(new Date("2026-12-18T15:30:00Z")).toISOString()).toBe(
      "2026-12-19T08:00:00.000Z",
    );
  });

  it("no horário de verão do Pacífico renova às 07:00 UTC", () => {
    expect(proximaRenovacao(new Date("2026-07-10T12:00:00Z")).toISOString()).toBe(
      "2026-07-11T07:00:00.000Z",
    );
  });
});

describe("contagem", () => {
  it("soma no mesmo dia e zera no dia seguinte", () => {
    let e = registrarUso(null, antesDaVirada);
    e = registrarUso(e, antesDaVirada);
    expect(e).toEqual({ dia: "2026-12-17", usadas: 2, esgotado: false });
    expect(usoDoDia(e, depoisDaVirada)).toEqual({ dia: "2026-12-18", usadas: 0, esgotado: false });
    expect(registrarUso(e, depoisDaVirada).usadas).toBe(1);
  });

  it("esgotado vale só para o dia em que aconteceu", () => {
    const e = marcarEsgotado(registrarUso(null, antesDaVirada), antesDaVirada);
    expect(e.esgotado).toBe(true);
    expect(e.usadas).toBe(1);
    expect(usoDoDia(e, depoisDaVirada).esgotado).toBe(false);
  });
});

describe("nivelDeUso", () => {
  const dia = "2026-12-18";
  it("ok, alerta a partir de 80% e esgotado no limite", () => {
    expect(nivelDeUso({ dia, usadas: 0, esgotado: false }, 20)).toBe("ok");
    expect(nivelDeUso({ dia, usadas: 15, esgotado: false }, 20)).toBe("ok");
    expect(nivelDeUso({ dia, usadas: 16, esgotado: false }, 20)).toBe("alerta");
    expect(nivelDeUso({ dia, usadas: 20, esgotado: false }, 20)).toBe("esgotado");
  });

  it("esgotado quando o Google recusou, mesmo abaixo do limite", () => {
    expect(nivelDeUso({ dia, usadas: 3, esgotado: true }, 500)).toBe("esgotado");
  });
});

describe("validação", () => {
  it("normaliza o limite digitado", () => {
    expect(normalizarLimite("250")).toBe(250);
    expect(normalizarLimite(" 20 ")).toBe(20);
    expect(normalizarLimite(19.6)).toBe(20);
    expect(normalizarLimite("0")).toBeNull();
    expect(normalizarLimite("abc")).toBeNull();
    expect(normalizarLimite(null)).toBeNull();
    expect(normalizarLimite(1e9)).toBe(100_000);
  });

  it("parseUso tolera lixo", () => {
    expect(parseUso(null)).toBeNull();
    expect(parseUso("{quebrado")).toBeNull();
    expect(parseUso('{"dia":"ontem","usadas":3}')).toBeNull();
    expect(parseUso('{"dia":"2026-12-18","usadas":-1}')).toBeNull();
    expect(parseUso('{"dia":"2026-12-18","usadas":3}')).toEqual({
      dia: "2026-12-18",
      usadas: 3,
      esgotado: false,
    });
  });
});
