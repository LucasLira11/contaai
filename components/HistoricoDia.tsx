"use client";

import type { Dia } from "@/lib/historico";
import { chaveDia } from "@/lib/historico";
import { formatarFaixa } from "@/lib/nutricao";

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

  return (
    <section className="space-y-4" aria-label="Histórico">
      <div className="card space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Hoje</h2>
          {hoje && (
            <p className="text-sm font-semibold tabular-nums">
              {formatarFaixa(hoje.faixa.min.kcal, hoje.faixa.max.kcal, "kcal")}
            </p>
          )}
        </div>

        {!hoje ? (
          <p className="text-sm text-stone-500">Nenhuma refeição salva hoje.</p>
        ) : (
          <>
            <p className="text-xs text-stone-500">
              P {formatarFaixa(hoje.faixa.min.proteina_g, hoje.faixa.max.proteina_g, "g")} · C{" "}
              {formatarFaixa(hoje.faixa.min.carbo_g, hoje.faixa.max.carbo_g, "g")} · G{" "}
              {formatarFaixa(hoje.faixa.min.gordura_g, hoje.faixa.max.gordura_g, "g")}
            </p>
            <ul className="divide-y divide-stone-100">
              {hoje.refeicoes.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2">
                  {r.miniatura ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.miniatura} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="h-12 w-12 shrink-0 rounded-lg bg-stone-100" aria-hidden />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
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
                    className="shrink-0 rounded-lg px-2 py-1 text-xs text-stone-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Apagar refeição"
                  >
                    apagar
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {anteriores.length > 0 && (
        <div className="card">
          <h2 className="mb-2 text-lg font-semibold">Últimos dias</h2>
          <ul className="divide-y divide-stone-100">
            {anteriores.map((d) => (
              <li key={d.chave} className="flex items-baseline justify-between py-2 text-sm">
                <span className="capitalize">
                  {rotuloDia(d.chave)}{" "}
                  <span className="text-stone-400">
                    · {d.refeicoes.length} {d.refeicoes.length === 1 ? "refeição" : "refeições"}
                  </span>
                </span>
                <span className="font-medium tabular-nums">
                  {formatarFaixa(d.faixa.min.kcal, d.faixa.max.kcal, "kcal")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
