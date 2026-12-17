import { describe, expect, it } from "vitest";
import { formatarBytes, pareceHeic } from "../imagem";

const cab = (marca: string) => new Uint8Array([0, 0, 0, 0x18, ...new TextEncoder().encode("ftyp" + marca)]);

describe("pareceHeic", () => {
  it("reconhece pelos bytes ftyp (sem nome nem tipo)", () => {
    for (const m of ["heic", "heix", "mif1", "msf1", "hevc"]) expect(pareceHeic(cab(m))).toBe(true);
  });

  it("reconhece pelo tipo ou extensão", () => {
    expect(pareceHeic(new Uint8Array(), "", "image/heic")).toBe(true);
    expect(pareceHeic(new Uint8Array(), "", "image/heif")).toBe(true);
    expect(pareceHeic(new Uint8Array(), "IMG_0001.HEIC", "")).toBe(true);
  });

  it("não confunde com JPEG, MP4 ou arquivos curtos", () => {
    expect(pareceHeic(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "foto.jpg", "image/jpeg")).toBe(false);
    expect(pareceHeic(cab("isom"), "video.mp4", "video/mp4")).toBe(false);
    expect(pareceHeic(new Uint8Array([1, 2, 3]))).toBe(false);
  });
});

describe("formatarBytes", () => {
  it("usa MB com vírgula e KB inteiro", () => {
    expect(formatarBytes(4.8 * 1024 * 1024)).toBe("4,8 MB");
    expect(formatarBytes(180 * 1024)).toBe("180 KB");
    expect(formatarBytes(10)).toBe("1 KB");
  });
});
