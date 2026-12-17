"use client";

import type { Faixa, ItemNutricional, Totais } from "@/lib/tipos";
import { formatarFaixa } from "@/lib/nutricao";
import ItemEditavel from "./ItemEditavel";

export interface LinhaResultado {
  id: string;
  item: ItemNutricional;
}

interface Props {
  linhas: LinhaResultado[];
  totais: Totais;
  faixa: Faixa;
  observacoes: string;
  salvo: boolean;
  onPorcao: (id: string, porcao_g: number) => void;
  onRemover: (id: string) => void;
  onSalvar: () => void;
}

function Macro({ rotulo, min, max }: { rotulo: string; min: number; max: number }) {
  return (
    <div className="min-w-0 rounded-xl bg-white/70 px-2 py-2">
      <p className="text-xs text-stone-500">{rotulo}</p>
      <p className="whitespace-nowrap text-[13px] font-semibold tabular-nums tracking-tight">
        {formatarFaixa(Math.round(min), Math.round(max), "g")}
      </p>
    </div>
  );
}

export default function ResultadoPrato({
  linhas,
  totais,
  faixa,
  observacoes,
  salvo,
  onPorcao,
  onRemover,
  onSalvar,
}: Props) {
  return (
    <section className="card space-y-4" aria-label="Resultado da análise">
      <h2 className="text-lg font-semibold">Itens identificados</h2>

      {linhas.length === 0 ? (
        <p className="text-sm text-stone-500">Todos os itens foram removidos.</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {linhas.map(({ id, item }) => (
            <ItemEditavel
              key={id}
              item={item}
              onPorcao={(g) => onPorcao(id, g)}
              onRemover={() => onRemover(id)}
            />
          ))}
        </ul>
      )}

      <div className="rounded-2xl bg-emerald-50 p-4">
        <p className="text-sm text-emerald-800">Total do prato</p>
        <p className="text-3xl font-bold tabular-nums text-emerald-900">
          {formatarFaixa(faixa.min.kcal, faixa.max.kcal, "kcal")}
        </p>
        <p className="mt-0.5 text-xs text-emerald-700">
          estimativa central: {totais.kcal.toLocaleString("pt-BR")} kcal
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Macro rotulo="Proteína" min={faixa.min.proteina_g} max={faixa.max.proteina_g} />
          <Macro rotulo="Carboidrato" min={faixa.min.carbo_g} max={faixa.max.carbo_g} />
          <Macro rotulo="Gordura" min={faixa.min.gordura_g} max={faixa.max.gordura_g} />
        </div>
      </div>

      {observacoes && <p className="text-sm text-stone-600">{observacoes}</p>}

      <p className="text-xs text-stone-400">Estimativa. Óleo, molho e porção real não aparecem na foto.</p>

      <button
        type="button"
        onClick={onSalvar}
        disabled={salvo || linhas.length === 0}
        className="botao-primario w-full py-3"
      >
        {salvo ? "Refeição salva ✓" : "Salvar refeição"}
      </button>
    </section>
  );
}
