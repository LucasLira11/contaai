"use client";

import { useRef } from "react";
import { IconeAlerta, IconeBrilho, IconeCamera, IconeGaleria, IconePrato } from "./Icones";

interface Props {
  previewUrl: string | null;
  texto: string;
  analisando: boolean;
  preparando: boolean;
  infoFoto: string | null;
  erro: string | null;
  onArquivo: (arquivo: File) => void;
  onTexto: (texto: string) => void;
  onAnalisar: () => void;
}

export default function UploadCard({
  previewUrl,
  texto,
  analisando,
  preparando,
  infoFoto,
  erro,
  onArquivo,
  onTexto,
  onAnalisar,
}: Props) {
  // Dois inputs: `capture` força a câmera; sem ele o celular abre a galeria.
  const cameraRef = useRef<HTMLInputElement>(null);
  const galeriaRef = useRef<HTMLInputElement>(null);

  function aoEscolher(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) onArquivo(f);
    e.target.value = ""; // permite escolher a mesma foto de novo
  }

  const botoes = (compacto: boolean) => (
    <div className="grid grid-cols-2 gap-3">
      <button
        type="button"
        onClick={() => cameraRef.current?.click()}
        disabled={analisando || preparando}
        className={compacto ? "botao-claro py-2.5 text-sm" : "botao-primario py-3.5"}
      >
        <IconeCamera />
        {compacto ? "Nova foto" : "Câmera"}
      </button>
      <button
        type="button"
        onClick={() => galeriaRef.current?.click()}
        disabled={analisando || preparando}
        className={compacto ? "botao-claro py-2.5 text-sm" : "botao-claro py-3.5"}
      >
        <IconeGaleria />
        Galeria
      </button>
    </div>
  );

  return (
    <section className="card space-y-4" aria-label="Enviar foto do prato">
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-label="Tirar foto"
        onChange={aoEscolher}
      />
      <input
        ref={galeriaRef}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="Escolher da galeria"
        onChange={aoEscolher}
      />

      {previewUrl ? (
        <div className="relative overflow-hidden rounded-2xl bg-stone-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Prévia do prato" className="aspect-[4/3] w-full object-cover" />
          {analisando && (
            <div className="absolute inset-0 grid place-items-center bg-emerald-950/40 backdrop-blur-[2px]">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/95 px-4 py-2 text-sm font-semibold text-emerald-800 shadow">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent" />
                Lendo o prato…
              </span>
            </div>
          )}
        </div>
      ) : preparando ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-emerald-50/60 px-6 py-10 text-center" role="status">
          <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-emerald-500 border-t-transparent" />
          <p className="text-sm font-medium text-emerald-800">Preparando a foto…</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/50 px-6 py-8 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-emerald-600 shadow-sm ring-1 ring-emerald-100">
            <IconePrato width={28} height={28} />
          </span>
          <p className="mt-1 font-semibold text-stone-800">Fotografe seu prato</p>
          <p className="text-sm text-stone-500">De cima, com o prato inteiro e um talher aparecendo.</p>
        </div>
      )}

      {infoFoto && previewUrl && <p className="-mt-2 text-center text-xs text-stone-400">{infoFoto}</p>}

      {botoes(Boolean(previewUrl))}

      <div>
        <label htmlFor="texto" className="mb-1.5 block text-sm font-medium text-stone-700">
          O que tem no prato? Tamanho das porções?{" "}
          <span className="font-normal text-stone-400">(opcional)</span>
        </label>
        <textarea
          id="texto"
          value={texto}
          onChange={(e) => onTexto(e.target.value)}
          rows={2}
          maxLength={500}
          className="campo resize-none"
          placeholder="Ex.: 150 g de arroz, 1 filé de frango médio"
          disabled={analisando}
        />
      </div>

      {erro && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-100">
          <IconeAlerta className="mt-0.5 shrink-0" width={18} height={18} />
          {erro}
        </p>
      )}

      <button
        type="button"
        onClick={onAnalisar}
        disabled={!previewUrl || analisando || preparando}
        className="botao-primario w-full py-4 text-base"
      >
        {analisando ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
            Analisando…
          </>
        ) : (
          <>
            <IconeBrilho />
            Analisar
          </>
        )}
      </button>
    </section>
  );
}
