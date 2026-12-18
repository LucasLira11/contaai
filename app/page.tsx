"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ContadorUso from "@/components/ContadorUso";
import HistoricoDia from "@/components/HistoricoDia";
import { IconeChave } from "@/components/Icones";
import PasscodeGate from "@/components/PasscodeGate";
import ResultadoPrato, { type LinhaResultado } from "@/components/ResultadoPrato";
import UploadCard from "@/components/UploadCard";
import { CHAVE_PASSCODE, ErroAnalise, enviarParaAnalise } from "@/lib/api";
import {
  LIMITE_PADRAO,
  carregarLimite,
  carregarUso,
  marcarEsgotado,
  registrarUso,
  salvarLimite,
  salvarUso,
  usoDoDia,
  type EstadoUso,
} from "@/lib/cota";
import { agruparPorDia, carregarHistorico, novoId, salvarHistorico } from "@/lib/historico";
import { formatarBytes, prepararImagem, type ImagemPreparada } from "@/lib/imagem";
import { calcularFaixa, fatoresDeFaixa, recalcularItem, somarTotais } from "@/lib/nutricao";
import type { ItemEmEdicao, Refeicao } from "@/lib/tipos";

interface AnaliseAtual {
  itens: ItemEmEdicao[];
  fatores: { fatorMin: number; fatorMax: number };
  observacoes: string;
  miniatura?: string;
  salvo: boolean;
}

function CarregandoAnalise() {
  return (
    <section className="space-y-4" aria-label="Analisando" aria-busy>
      <div className="esqueleto h-44 rounded-3xl" />
      <div className="card space-y-3">
        <div className="esqueleto h-5 w-40 rounded-lg" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="esqueleto h-20 rounded-2xl" />
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const [montado, setMontado] = useState(false);
  const [passcode, setPasscode] = useState<string | null>(null);
  const [avisoPasscode, setAvisoPasscode] = useState<string | null>(null);

  const [imagem, setImagem] = useState<ImagemPreparada | null>(null);
  const [preparando, setPreparando] = useState(false);
  const selecaoAtual = useRef(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [analisando, setAnalisando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [analise, setAnalise] = useState<AnaliseAtual | null>(null);
  const [historico, setHistorico] = useState<Refeicao[]>([]);
  const [uso, setUso] = useState<EstadoUso | null>(null);
  const [limite, setLimite] = useState(LIMITE_PADRAO);

  // localStorage só existe no navegador: lê após montar.
  useEffect(() => {
    setPasscode(localStorage.getItem(CHAVE_PASSCODE));
    setHistorico(carregarHistorico());
    setUso(usoDoDia(carregarUso(), new Date()));
    setLimite(carregarLimite());
    setMontado(true);

    // Zera o contador se o dia da cota virar com o app aberto em segundo plano.
    const atualizar = () => {
      if (document.visibilityState === "visible") setUso((u) => usoDoDia(u, new Date()));
    };
    document.addEventListener("visibilitychange", atualizar);
    const timer = window.setInterval(atualizar, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", atualizar);
      window.clearInterval(timer);
    };
  }, []);

  const atualizarUso = useCallback((f: (u: EstadoUso | null, agora: Date) => EstadoUso) => {
    setUso((u) => {
      const novo = f(u, new Date());
      salvarUso(novo);
      return novo;
    });
  }, []);

  const mudarLimite = useCallback((n: number) => {
    salvarLimite(n);
    setLimite(n);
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

  // Reduz a foto assim que ela é escolhida: erros aparecem na hora e a
  // prévia usa a versão pequena (leve mesmo para fotos de 50+ MP).
  const escolherArquivo = useCallback(async (f: File) => {
    const minhaSelecao = ++selecaoAtual.current;
    setErro(null);
    setAnalise(null);
    setImagem(null);
    setPreviewUrl(null);
    setPreparando(true);
    try {
      const preparada = await prepararImagem(f);
      if (minhaSelecao !== selecaoAtual.current) return; // outra foto foi escolhida
      setImagem(preparada);
      setPreviewUrl(URL.createObjectURL(preparada.blob));
    } catch (e) {
      if (minhaSelecao !== selecaoAtual.current) return;
      setErro(e instanceof Error ? e.message : "Não consegui abrir esta imagem.");
    } finally {
      if (minhaSelecao === selecaoAtual.current) setPreparando(false);
    }
  }, []);

  /** Analisa a foto atual; com `correcao`, reanalisa a mesma foto corrigindo o resultado. */
  const analisar = useCallback(
    async (correcao?: string) => {
      if (!imagem || !passcode) return;
      setAnalisando(true);
      setErro(null);
      try {
        const dados = await enviarParaAnalise(imagem.blob, texto, passcode, correcao);
        atualizarUso(registrarUso);
        const somaKcal = dados.itens.reduce((a, i) => a + i.kcal, 0);
        setAnalise({
          itens: dados.itens.map((base) => ({ id: novoId(), base, porcao_g: base.porcao_g })),
          fatores: fatoresDeFaixa(somaKcal, dados.kcal_min, dados.kcal_max),
          observacoes: dados.observacoes,
          miniatura: imagem.miniatura,
          salvo: false,
        });
        if (correcao) window.scrollTo({ top: 0, behavior: "smooth" });
      } catch (e) {
        if (e instanceof ErroAnalise && e.cotaEsgotada) atualizarUso(marcarEsgotado);
        else if (e instanceof ErroAnalise && e.gastouCota) atualizarUso(registrarUso);

        if (e instanceof ErroAnalise && e.passcodeInvalido) {
          localStorage.removeItem(CHAVE_PASSCODE);
          setPasscode(null);
          setAvisoPasscode(e.message);
        } else {
          setErro(e instanceof Error ? e.message : "Erro inesperado. Tente de novo.");
          if (correcao) window.scrollTo({ top: 0, behavior: "smooth" });
        }
      } finally {
        setAnalisando(false);
      }
    },
    [imagem, passcode, texto, atualizarUso],
  );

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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 pb-12 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between py-1">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="h-10 w-10 rounded-xl shadow-sm" />
          <div>
            <h1 className="text-xl font-extrabold leading-none tracking-tight text-stone-900">
              Conta<span className="text-emerald-600">AI</span>
            </h1>
            <p className="mt-1 text-xs text-stone-500">calorias pela foto do prato</p>
          </div>
        </div>
        {passcode && (
          <button
            type="button"
            className="botao-fantasma text-xs"
            onClick={() => {
              localStorage.removeItem(CHAVE_PASSCODE);
              setPasscode(null);
            }}
            aria-label="Trocar código de acesso"
          >
            <IconeChave width={16} height={16} />
            código
          </button>
        )}
      </header>

      {!montado ? null : !passcode ? (
        <PasscodeGate aviso={avisoPasscode} onSalvar={salvarPasscode} />
      ) : (
        <>
          {uso && <ContadorUso uso={uso} limite={limite} onLimite={mudarLimite} />}
          <UploadCard
            previewUrl={previewUrl}
            texto={texto}
            analisando={analisando}
            preparando={preparando}
            infoFoto={
              imagem
                ? `Foto reduzida: ${formatarBytes(imagem.bytesOriginal)} → ${formatarBytes(imagem.blob.size)}`
                : null
            }
            erro={erro}
            onArquivo={escolherArquivo}
            onTexto={setTexto}
            onAnalisar={() => analisar()}
          />
          {analisando ? (
            <CarregandoAnalise />
          ) : (
            analise && (
              <ResultadoPrato
                linhas={linhas}
                totais={totais}
                faixa={faixa}
                observacoes={analise.observacoes}
                salvo={analise.salvo}
                analisando={analisando}
                onPorcao={mudarPorcao}
                onRemover={removerItem}
                onSalvar={salvarRefeicao}
                onCorrigir={(c) => analisar(c)}
              />
            )
          )}
        </>
      )}

      {montado && <HistoricoDia dias={dias} onApagar={apagarRefeicao} />}
    </main>
  );
}
