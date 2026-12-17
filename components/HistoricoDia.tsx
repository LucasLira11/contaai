"use client";

import type { Dia } from "@/lib/historico";
import { chaveDia } from "@/lib/historico";
import { formatarFaixa } from "@/lib/nutricao";
import { IconeLixo, IconePrato } from "./Icones";

interface Props {
  dias: Dia[];
  onApagar: (id: string) => void;
}

function rotuloDia(chave: string): string {
  const hoje = new Date();
  const ontem = new Date();
  ontem.setDate(hoje.getDate() - 1);
  if (chave === chaveDia(hoje)) return "Hoje";
  if (chave === chaveDia(ontem)) return "Ontem";
  const [a, m, d] = chave.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("pt-BR", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

const hora = (iso: string) =>
  new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export default function HistoricoDia({ dias, onApagar }: Props) {
  const chaveHoje = chaveDia(new Date());
  const hoje = dias.find((d) => d.chave === chaveHoje);
  const anteriores = dias.filter((d) => d.chave !== chaveHoje);
  const maiorDia = Math.max(1, ...anteriores.map((d) => d.totais.kcal));

  return (
    <section className="space-y-4" aria-label="Histórico">
      <div className="card">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="rotulo">Hoje</p>
            <p className="mt-1 text-2xl font-extrabold tracking-tight tabular-nums text-stone-900" data-total-hoje>
              {hoje ? formatarFaixa(hoje.faixa.min.kcal, hoje.faixa.max.kcal) : "0"}
              <span className="ml-1.5 text-sm font-semibold text-stone-400">kcal</span>
            </p>
          </div>
          {hoje && (
            <p className="text-right text-xs leading-5 text-stone-500 tabular-nums">
              <span className="text-proteina">●</span> P {formatarFaixa(Math.round(hoje.faixa.min.proteina_g), Math.round(hoje.faixa.max.proteina_g), "g")}
              <br />
              <span className="text-carbo">●</span> C {formatarFaixa(Math.round(hoje.faixa.min.carbo_g), Math.round(hoje.faixa.max.carbo_g), "g")}
              <br />
              <span className="text-gordura">●</span> G {formatarFaixa(Math.round(hoje.faixa.min.gordura_g), Math.round(hoje.faixa.max.gordura_g), "g")}
            </p>
          )}
        </div>

        {!hoje ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-500">
            <IconePrato className="shrink-0 text-stone-300" />
            Nenhuma refeição salva hoje.
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {hoje.refeicoes.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-stone-50 p-2 pr-1 ring-1 ring-stone-100">
                {r.miniatura ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.miniatura} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
                ) : (
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-white text-stone-300" aria-hidden>
                    <IconePrato />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-stone-800">
                    {r.itens.map((i) => i.nome).join(", ") || "Refeição"}
                  </p>
                  <p className="text-xs text-stone-500 tabular-nums">
                    {hora(r.criadaEm)} · {formatarFaixa(r.faixa.min.kcal, r.faixa.max.kcal, "kcal")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Apagar esta refeição?")) onApagar(r.id);
                  }}
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                  aria-label="Apagar refeição"
                >
                  <IconeLixo width={18} height={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {anteriores.length > 0 && (
        <div className="card">
          <p className="rotulo mb-3">Últimos dias</p>
          <ul className="space-y-3">
            {anteriores.map((d) => (
              <li key={d.chave}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-stone-700">
                    <span className="capitalize">{rotuloDia(d.chave)}</span>
                    <span className="ml-1.5 font-normal text-stone-400">
                      {d.refeicoes.length} {d.refeicoes.length === 1 ? "refeição" : "refeições"}
                    </span>
                  </span>
                  <span className="font-semibold tabular-nums text-stone-800">
                    {formatarFaixa(d.faixa.min.kcal, d.faixa.max.kcal, "kcal")}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500"
                    style={{ width: `${(d.totais.kcal / maiorDia) * 100}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
