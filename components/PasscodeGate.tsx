"use client";

import { useState, type FormEvent } from "react";
import { IconeAlerta, IconeChave } from "./Icones";

interface Props {
  aviso?: string | null;
  onSalvar: (codigo: string) => void;
}

/** Pede o código de acesso uma vez; a página guarda em localStorage. */
export default function PasscodeGate({ aviso, onSalvar }: Props) {
  const [codigo, setCodigo] = useState("");

  function enviar(e: FormEvent) {
    e.preventDefault();
    const c = codigo.trim();
    if (c) onSalvar(c);
  }

  return (
    <form onSubmit={enviar} className="card entrar space-y-4">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100">
        <IconeChave />
      </span>
      <div>
        <h2 className="text-xl font-bold text-stone-900">Código de acesso</h2>
        <p className="mt-1 text-sm text-stone-500">
          Digite o código (APP_PASSCODE) uma vez. Ele fica salvo só neste aparelho.
        </p>
      </div>
      {aviso && (
        <p role="alert" className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-100">
          <IconeAlerta className="mt-0.5 shrink-0" width={18} height={18} />
          {aviso}
        </p>
      )}
      <input
        type="password"
        autoComplete="current-password"
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        className="campo"
        placeholder="Código"
        aria-label="Código de acesso"
        autoFocus
      />
      <button type="submit" className="botao-primario w-full py-3.5" disabled={!codigo.trim()}>
        Entrar
      </button>
    </form>
  );
}
