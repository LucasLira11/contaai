"use client";

import { useEffect, useState } from "react";
import type { ItemNutricional } from "@/lib/tipos";

interface Props {
  item: ItemNutricional;
  onPorcao: (porcao_g: number) => void;
  onRemover: () => void;
}

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

/** Linha de um alimento com porção editável. O recálculo é feito pelo pai. */
export default function ItemEditavel({ item, onPorcao, onRemover }: Props) {
  // Texto local para permitir apagar o campo enquanto digita.
  const [texto, setTexto] = useState(String(item.porcao_g));

  useEffect(() => {
    setTexto((atual) => (Number(atual.replace(",", ".")) === item.porcao_g ? atual : String(item.porcao_g)));
  }, [item.porcao_g]);

  function mudar(valor: string) {
    setTexto(valor);
    const n = Number(valor.replace(",", "."));
    if (valor.trim() !== "" && Number.isFinite(n) && n >= 0) onPorcao(n);
  }

  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium leading-tight">{item.nome}</p>
          <p className="mt-1 text-xs text-stone-500">
            P {fmt(item.proteina_g)} g · C {fmt(item.carbo_g)} g · G {fmt(item.gordura_g)} g
          </p>
        </div>
        <p className="shrink-0 text-right font-semibold tabular-nums">{fmt(item.kcal)} kcal</p>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-stone-600">
          Porção
          <input
            type="number"
            inputMode="decimal"
            min={0}
            step={5}
            value={texto}
            onChange={(e) => mudar(e.target.value)}
            onBlur={() => setTexto(String(item.porcao_g))}
            className="campo w-24 py-1.5 text-right tabular-nums"
            aria-label={`Porção de ${item.nome} em gramas`}
          />
          g
        </label>
        <button
          type="button"
          onClick={onRemover}
          className="ml-auto text-xs text-stone-400 underline-offset-2 hover:text-red-600 hover:underline"
          aria-label={`Remover ${item.nome}`}
        >
          remover
        </button>
      </div>
    </li>
  );
}
