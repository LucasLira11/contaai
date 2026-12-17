"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import HistoricoDia from "@/components/HistoricoDia";
import PasscodeGate from "@/components/PasscodeGate";
import ResultadoPrato, { type LinhaResultado } from "@/components/ResultadoPrato";
import UploadCard from "@/components/UploadCard";
import { CHAVE_PASSCODE, ErroAnalise, enviarParaAnalise } from "@/lib/api";
import { agruparPorDia, carregarHistorico, novoId, salvarHistorico } from "@/lib/historico";
import { prepararImagem } from "@/lib/imagem";
import { calcularFaixa, fatoresDeFaixa, recalcularItem, somarTotais } from "@/lib/nutricao";
import type { ItemEmEdicao, Refeicao } from "@/lib/tipos";

interface AnaliseAtual {
  itens: ItemEmEdicao[];
  fatores: { fatorMin: number; fatorMax: number };
  observacoes: string;
  miniatura?: string;
  salvo: boolean;
}

export default function Home() {
  const [montado, setMontado] = useState(false);
  const [passcode, setPasscode] = useState<string | null>(null);
  const [avisoPasscode, setAvisoPasscode] = useState<string | null>(null);

  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [analisando, setAnalisando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [analise, setAnalise] = useState<AnaliseAtual | null>(null);
  const [historico, setHistorico] = useState<Refeicao[]>([]);

  // localStorage só existe no navegador: lê após montar.
  useEffect(() => {
    setPasscode(localStorage.getItem(CHAVE_PASSCODE));
    setHistorico(carregarHistorico());
    setMontado(true);
  }, []);

  // Libera a URL da prévia ao trocar de foto.
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const salvarPasscode = useCallback((codigo: string) => {
    localStorage.setItem(CHAVE_PASSCODE, codigo);
    setPasscode(codigo);
    setAvisoPasscode(null);
  }, []);

  const escolherArquivo = useCallback((f: File) => {
    if (!f.type.startsWith("image/")) {
      setErro("Este arquivo não é uma imagem.");
      return;
    }
    setArquivo(f);
    setPreviewUrl(URL.createObjectURL(f));
    setErro(null);
    setAnalise(null);
  }, []);

  const analisar = useCallback(async () => {
    if (!arquivo || !passcode) return;
    setAnalisando(true);
    setErro(null);
    setAnalise(null);
    try {
      const { blob, miniatura } = await prepararImagem(arquivo);
      const dados = await enviarParaAnalise(blob, texto, passcode);
      const somaKcal = dados.itens.reduce((a, i) => a + i.kcal, 0);
      setAnalise({
        itens: dados.itens.map((base) => ({ id: novoId(), base, porcao_g: base.porcao_g })),
        fatores: fatoresDeFaixa(somaKcal, dados.kcal_min, dados.kcal_max),
        observacoes: dados.observacoes,
        miniatura,
        salvo: false,
      });
    } catch (e) {
      if (e instanceof ErroAnalise && e.passcodeInvalido) {
        localStorage.removeItem(CHAVE_PASSCODE);
        setPasscode(null);
        setAvisoPasscode(e.message);
      } else {
        setErro(e instanceof Error ? e.message : "Erro inesperado. Tente de novo.");
      }
    } finally {
      setAnalisando(false);
    }
  }, [arquivo, passcode, texto]);

  // Itens recalculados na hora a partir da porção atual (sem nova chamada à API).
  const linhas: LinhaResultado[] = useMemo(
    () => analise?.itens.map((i) => ({ id: i.id, item: recalcularItem(i.base, i.porcao_g) })) ?? [],
    [analise],
  );
  const totais = useMemo(() => somarTotais(linhas.map((l) => l.item)), [linhas]);
  const faixa = useMemo(
    () => calcularFaixa(totais, analise?.fatores ?? { fatorMin: 1, fatorMax: 1 }),
    [totais, analise?.fatores],
  );

  const mudarPorcao = useCallback((id: string, porcao_g: number) => {
    setAnalise((a) =>
      a && { ...a, salvo: false, itens: a.itens.map((i) => (i.id === id ? { ...i, porcao_g } : i)) },
    );
  }, []);

  const removerItem = useCallback((id: string) => {
    setAnalise((a) => a && { ...a, salvo: false, itens: a.itens.filter((i) => i.id !== id) });
  }, []);

  const salvarRefeicao = useCallback(() => {
    if (!analise || linhas.length === 0) return;
    const refeicao: Refeicao = {
      id: novoId(),
      criadaEm: new Date().toISOString(),
      itens: linhas.map((l) => l.item),
      totais,
      faixa,
      observacoes: analise.observacoes || undefined,
      miniatura: analise.miniatura,
    };
    try {
      setHistorico((h) => salvarHistorico([...h, refeicao]));
      setAnalise((a) => a && { ...a, salvo: true });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível salvar.");
    }
  }, [analise, linhas, totais, faixa]);

  const apagarRefeicao = useCallback((id: string) => {
    setHistorico((h) => salvarHistorico(h.filter((r) => r.id !== id)));
  }, []);

  const dias = useMemo(() => agruparPorDia(historico), [historico]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-10 pt-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">
          Conta<span className="text-emerald-600">AI</span>
        </h1>
        {passcode && (
          <button
            type="button"
            className="text-xs text-stone-400 hover:text-stone-600"
            onClick={() => {
              localStorage.removeItem(CHAVE_PASSCODE);
              setPasscode(null);
            }}
          >
            trocar código
          </button>
        )}
      </header>

      {!montado ? null : !passcode ? (
        <PasscodeGate aviso={avisoPasscode} onSalvar={salvarPasscode} />
      ) : (
        <>
          <UploadCard
            previewUrl={previewUrl}
            texto={texto}
            analisando={analisando}
            erro={erro}
            onArquivo={escolherArquivo}
            onTexto={setTexto}
            onAnalisar={analisar}
          />
          {analise && (
            <ResultadoPrato
              linhas={linhas}
              totais={totais}
              faixa={faixa}
              observacoes={analise.observacoes}
              salvo={analise.salvo}
              onPorcao={mudarPorcao}
              onRemover={removerItem}
              onSalvar={salvarRefeicao}
            />
          )}
        </>
      )}

      {montado && <HistoricoDia dias={dias} onApagar={apagarRefeicao} />}
    </main>
  );
}
