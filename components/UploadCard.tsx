"use client";

import { useRef } from "react";

interface Props {
  previewUrl: string | null;
  texto: string;
  analisando: boolean;
  erro: string | null;
  onArquivo: (arquivo: File) => void;
  onTexto: (texto: string) => void;
  onAnalisar: () => void;
}

export default function UploadCard({
  previewUrl,
  texto,
  analisando,
  erro,
  onArquivo,
  onTexto,
  onAnalisar,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <section className="card space-y-4" aria-label="Enviar foto do prato">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        id="foto"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onArquivo(f);
          e.target.value = ""; // permite escolher a mesma foto de novo
        }}
      />

      {previewUrl ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="block w-full overflow-hidden rounded-xl border border-stone-200"
          aria-label="Trocar foto"
          disabled={analisando}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Prévia do prato" className="max-h-80 w-full object-cover" />
        </button>
      ) : null}

      <label
        htmlFor="foto"
        className={`botao-secundario flex w-full cursor-pointer items-center justify-center gap-2 py-5 text-base ${
          analisando ? "pointer-events-none opacity-50" : ""
        }`}
      >
        <span aria-hidden>📷</span>
        {previewUrl ? "Trocar foto" : "Tirar foto / escolher da galeria"}
      </label>

      <div>
        <label htmlFor="texto" className="mb-1 block text-sm font-medium text-stone-700">
          O que tem no prato? Tamanho das porções? <span className="font-normal text-stone-500">(opcional)</span>
        </label>
        <textarea
          id="texto"
          value={texto}
          onChange={(e) => onTexto(e.target.value)}
          rows={2}
          maxLength={500}
          className="campo resize-none"
          placeholder="Ex.: 150 g de arroz, 1 filé médio"
          disabled={analisando}
        />
      </div>

      {erro && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}

      <button
        type="button"
        onClick={onAnalisar}
        disabled={!previewUrl || analisando}
        className="botao-primario w-full py-4 text-base"
      >
        {analisando ? (
          <span className="inline-flex items-center gap-2">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" aria-hidden />
            Analisando…
          </span>
        ) : (
          "Analisar"
        )}
      </button>
    </section>
  );
}
