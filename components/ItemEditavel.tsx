"use client";

import { useEffect, useState } from "react";
import type { ItemNutricional } from "@/lib/tipos";
import { IconeMais, IconeMenos, IconeX } from "./Icones";

interface Props {
  item: ItemNutricional;
  onPorcao: (porcao_g: number) => void;
  onRemover: () => void;
}

const PASSO_G = 10;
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

  function passo(delta: number) {
    const atual = item.porcao_g;
    // Arredonda para o múltiplo de 10 mais próximo na direção do passo.
    const novo = delta > 0 ? Math.floor(atual / PASSO_G) * PASSO_G + PASSO_G : Math.ceil(atual / PASSO_G) * PASSO_G - PASSO_G;
    onPorcao(Math.max(0, novo));
  }

  return (
    <li className="rounded-2xl bg-stone-50 p-3.5 ring-1 ring-stone-100">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-stone-800">{item.nome}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 text-xs text-stone-500">
            <span><b className="font-semibold text-proteina">P</b> {fmt(item.proteina_g)} g</span>
            <span><b className="font-semibold text-carbo">C</b> {fmt(item.carbo_g)} g</span>
            <span><b className="font-semibold text-gordura">G</b> {fmt(item.gordura_g)} g</span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold leading-none tabular-nums text-stone-900" data-kcal-item>
            {fmt(item.kcal)}
          </p>
          <p className="text-[11px] text-stone-400">kcal</p>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div className="flex items-center rounded-xl bg-white ring-1 ring-stone-200">
          <button
            type="button"
            onClick={() => passo(-1)}
            className="grid h-9 w-9 place-items-center rounded-l-xl text-stone-500 hover:bg-stone-50 active:bg-stone-100"
            aria-label={`Diminuir porção de ${item.nome}`}
          >
            <IconeMenos width={16} height={16} />
          </button>
          <label className="flex items-center border-x border-stone-200 px-1">
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step={PASSO_G}
              value={texto}
              onChange={(e) => mudar(e.target.value)}
              onBlur={() => setTexto(String(item.porcao_g))}
              className="h-9 w-14 bg-transparent text-right font-semibold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
              aria-label={`Porção de ${item.nome} em gramas`}
            />
            <span className="pl-1 pr-1.5 text-sm text-stone-400">g</span>
          </label>
          <button
            type="button"
            onClick={() => passo(1)}
            className="grid h-9 w-9 place-items-center rounded-r-xl text-stone-500 hover:bg-stone-50 active:bg-stone-100"
            aria-label={`Aumentar porção de ${item.nome}`}
          >
            <IconeMais width={16} height={16} />
          </button>
        </div>
        <button
          type="button"
          onClick={onRemover}
          className="botao-fantasma ml-auto text-xs hover:bg-red-50 hover:text-red-600"
          aria-label={`Remover ${item.nome}`}
        >
          <IconeX width={14} height={14} />
          remover
        </button>
      </div>
    </li>
  );
}
