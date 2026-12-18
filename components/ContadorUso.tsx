"use client";

import { useState, type FormEvent } from "react";
import { nivelDeUso, normalizarLimite, proximaRenovacao, type EstadoUso } from "@/lib/cota";
import { IconeLapis } from "./Icones";

interface Props {
  uso: EstadoUso;
  limite: number;
  onLimite: (limite: number) => void;
}

const ESTILOS = {
  ok: { barra: "bg-emerald-500", texto: "text-stone-500", fundo: "bg-white/70 ring-stone-200/70" },
  alerta: { barra: "bg-amber-500", texto: "text-amber-800", fundo: "bg-amber-50 ring-amber-200" },
  esgotado: { barra: "bg-red-500", texto: "text-red-700", fundo: "bg-red-50 ring-red-200" },
} as const;

/** Contador de análises do dia (por aparelho), com aviso perto do limite. */
export default function ContadorUso({ uso, limite, onLimite }: Props) {
  const [editando, setEditando] = useState(false);
  const [valor, setValor] = useState(String(limite));

  const nivel = nivelDeUso(uso, limite);
  const estilo = ESTILOS[nivel];
  const pct = Math.min(100, (uso.usadas / limite) * 100);
  const renova = proximaRenovacao(new Date()).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  function salvar(e: FormEvent) {
    e.preventDefault();
    const n = normalizarLimite(valor);
    if (n) {
      onLimite(n);
      setEditando(false);
    }
  }

  const mensagem =
    nivel === "esgotado"
      ? `Cota do dia acabou. Volta às ${renova}.`
      : nivel === "alerta"
        ? `Perto do limite. Zera às ${renova}.`
        : `Zera às ${renova}.`;

  return (
    <div className={`rounded-2xl px-4 py-3 ring-1 ${estilo.fundo}`} aria-label="Uso da cota hoje" data-contador={nivel}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm text-stone-700">
          <span className="font-bold tabular-nums text-stone-900">{uso.usadas}</span>
          <span className="text-stone-400"> de </span>
          {editando ? null : <span className="font-semibold tabular-nums">{limite}</span>}
          {editando ? null : <span className="text-stone-500"> análises hoje</span>}
        </p>
        {!editando && (
          <button
            type="button"
            onClick={() => {
              setValor(String(limite));
              setEditando(true);
            }}
            className="botao-fantasma -mr-2 py-1 text-xs"
          >
            <IconeLapis width={14} height={14} />
            limite
          </button>
        )}
      </div>

      {editando && (
        <form onSubmit={salvar} className="mt-2 space-y-2">
          <label className="block text-xs text-stone-500" htmlFor="limite">
            Limite diário do seu modelo (veja em AI Studio → Rate limits, coluna RPD)
          </label>
          <div className="flex gap-2">
            <input
              id="limite"
              type="number"
              inputMode="numeric"
              min={1}
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className="campo py-2"
              autoFocus
            />
            <button type="submit" disabled={!normalizarLimite(valor)} className="botao-primario px-4 py-2 text-sm">
              Salvar
            </button>
            <button type="button" onClick={() => setEditando(false)} className="botao-fantasma">
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200/70" aria-hidden>
        <div className={`h-full rounded-full transition-all duration-500 ${estilo.barra}`} style={{ width: `${pct}%` }} />
      </div>
      <p className={`mt-1.5 text-xs ${estilo.texto}`}>{mensagem}</p>
    </div>
  );
}
