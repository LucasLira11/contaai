"use client";

import { useState, type FormEvent } from "react";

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
    <form onSubmit={enviar} className="card space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Código de acesso</h2>
        <p className="mt-1 text-sm text-stone-600">
          Digite o código (APP_PASSCODE) uma vez. Ele fica salvo só neste aparelho.
        </p>
      </div>
      {aviso && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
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
      <button type="submit" className="botao-primario w-full" disabled={!codigo.trim()}>
        Entrar
      </button>
    </form>
  );
}
