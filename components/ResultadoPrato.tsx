"use client";

import { useState, type FormEvent } from "react";
import type { Faixa, ItemNutricional, Totais } from "@/lib/tipos";
import { distribuicaoKcal, formatarFaixa } from "@/lib/nutricao";
import ItemEditavel from "./ItemEditavel";
import { IconeCheck, IconeInfo, IconeLapis } from "./Icones";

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
  analisando: boolean;
  onPorcao: (id: string, porcao_g: number) => void;
  onRemover: (id: string) => void;
  onSalvar: () => void;
  onCorrigir: (correcao: string) => void;
}

const MACROS = [
  { chave: "proteina", rotulo: "Proteína", cor: "bg-proteina", campo: "proteina_g" },
  { chave: "carbo", rotulo: "Carboidrato", cor: "bg-carbo", campo: "carbo_g" },
  { chave: "gordura", rotulo: "Gordura", cor: "bg-gordura", campo: "gordura_g" },
] as const;

function CaixaCorrecao({ analisando, onCorrigir }: { analisando: boolean; onCorrigir: (c: string) => void }) {
  const [aberta, setAberta] = useState(false);
  const [texto, setTexto] = useState("");

  function enviar(e: FormEvent) {
    e.preventDefault();
    if (texto.trim()) onCorrigir(texto.trim());
  }

  if (!aberta) {
    return (
      <button type="button" onClick={() => setAberta(true)} className="botao-fantasma -ml-2.5">
        <IconeLapis width={16} height={16} />
        Algo errado? Corrigir
      </button>
    );
  }

  return (
    <form onSubmit={enviar} className="entrar space-y-2 rounded-2xl bg-amber-50 p-3.5 ring-1 ring-amber-100">
      <label htmlFor="correcao" className="block text-sm font-medium text-amber-900">
        O que o app errou?
      </label>
      <input
        id="correcao"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        maxLength={300}
        className="campo bg-white"
        placeholder="Ex.: é peito de frango, não peixe"
        autoFocus
      />
      <div className="flex gap-2">
        <button type="submit" disabled={!texto.trim() || analisando} className="botao-primario flex-1 py-2.5 text-sm">
          Reanalisar com a correção
        </button>
        <button type="button" onClick={() => setAberta(false)} className="botao-fantasma">
          Cancelar
        </button>
      </div>
      <p className="text-xs text-amber-800/70">Usa a mesma foto e gasta 1 análise da cota.</p>
    </form>
  );
}

export default function ResultadoPrato({
  linhas,
  totais,
  faixa,
  observacoes,
  salvo,
  analisando,
  onPorcao,
  onRemover,
  onSalvar,
  onCorrigir,
}: Props) {
  const dist = distribuicaoKcal(totais);

  return (
    <section className="entrar space-y-4" aria-label="Resultado da análise">
      {/* Total */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-5 text-white shadow-[0_16px_40px_-16px_rgba(6,78,59,0.7)]">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 right-10 h-32 w-32 rounded-full bg-white/5" />
        <p className="text-sm font-medium text-emerald-100">Total do prato</p>
        <p className="mt-1 flex items-baseline gap-2" data-total>
          <span className="text-4xl font-extrabold tracking-tight tabular-nums">
            {formatarFaixa(faixa.min.kcal, faixa.max.kcal)}
          </span>
          <span className="text-lg font-semibold text-emerald-100">kcal</span>
        </p>
        <p className="mt-0.5 text-xs text-emerald-100/80">
          estimativa central {totais.kcal.toLocaleString("pt-BR")} kcal
        </p>

        <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-white/15" aria-hidden>
          {MACROS.map((m) => (
            <div key={m.chave} className={`${m.cor} transition-all duration-300`} style={{ width: `${dist[m.chave] * 100}%` }} />
          ))}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {MACROS.map((m) => (
            <div key={m.chave} className="min-w-0 rounded-2xl bg-white/10 px-2.5 py-2 ring-1 ring-white/10">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-50">
                <span className={`h-2 w-2 shrink-0 rounded-full ${m.cor}`} />
                {m.rotulo}
              </p>
              <p className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums tracking-tight">
                {formatarFaixa(Math.round(faixa.min[m.campo]), Math.round(faixa.max[m.campo]), "g")}
              </p>
              <p className="text-[10px] text-emerald-100/70 tabular-nums">{Math.round(dist[m.chave] * 100)}% das kcal</p>
            </div>
          ))}
        </div>
      </div>

      {/* Itens */}
      <div className="card space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-stone-900">Itens identificados</h2>
          <span className="text-xs text-stone-400">ajuste as porções</span>
        </div>

        {linhas.length === 0 ? (
          <p className="text-sm text-stone-500">Todos os itens foram removidos.</p>
        ) : (
          <ul className="space-y-2">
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

        {observacoes && (
          <p className="flex items-start gap-2 rounded-2xl bg-sky-50 px-3.5 py-3 text-sm text-sky-900 ring-1 ring-sky-100">
            <IconeInfo className="mt-0.5 shrink-0 text-sky-500" width={18} height={18} />
            {observacoes}
          </p>
        )}

        <CaixaCorrecao analisando={analisando} onCorrigir={onCorrigir} />

        <p className="text-xs text-stone-400">Estimativa. Óleo, molho e porção real não aparecem na foto.</p>

        <button
          type="button"
          onClick={onSalvar}
          disabled={salvo || linhas.length === 0}
          className={
            salvo
              ? "inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-50 py-3.5 font-semibold text-emerald-700 ring-1 ring-emerald-200"
              : "botao-primario w-full py-3.5"
          }
        >
          {salvo ? (
            <>
              <IconeCheck /> Refeição salva
            </>
          ) : (
            "Salvar refeição"
          )}
        </button>
      </div>
    </section>
  );
}
