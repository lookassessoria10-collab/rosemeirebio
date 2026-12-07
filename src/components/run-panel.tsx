"use client";

import { AlertTriangle, CheckCircle2, Loader2, Play, XCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { catalog } from "@/catalog";
import { simulation } from "@/config/brand";
import { getRepository } from "@/data/client";
import { DomainError, StorageQuotaError } from "@/data/repository";
import { CATALOG_LABEL, countSelection } from "@/domain/catalog";
import { SCENARIOS } from "@/domain/engine";
import type { CatalogKey, Profile, Run, ScenarioKey } from "@/domain/types";
import { errorMessage, useLive } from "@/lib/use-live";
import { Button, ButtonLink } from "./ui/button";
import { Card, ErrorState, SimulationNotice, inputClass } from "./ui/states";
import { useToast } from "./ui/toast";

const STATUS_LABEL: Record<Run["estado"] | "pronta", string> = {
  pronta: "Pronta",
  em_andamento: "Em andamento",
  concluida: "Concluída",
  cancelada: "Cancelada",
  falha: "Falha",
};

/** Atualiza o relógio periodicamente e ao voltar de segundo plano. */
function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const t = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, [active]);
  return now;
}

export function RunPanel({ profile }: { profile: Profile }) {
  const toast = useToast();
  const latest = useLive(() => getRepository().getLatestRun(profile.id), [profile.id]);
  const [catalogo, setCatalogo] = useState<CatalogKey>(profile.catalogo);
  const [cenario, setCenario] = useState<ScenarioKey>("padrao");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<{ message: string; quota: boolean } | null>(null);
  const finalizing = useRef<string | null>(null);

  // Mantém a seleção alinhada ao catálogo do perfil quando ele muda.
  const [lastProfileCatalog, setLastProfileCatalog] = useState(profile.catalogo);
  if (lastProfileCatalog !== profile.catalogo) {
    setLastProfileCatalog(profile.catalogo);
    setCatalogo(profile.catalogo);
  }

  const run = latest.data;
  const active = run && (run.estado === "em_andamento" || run.estado === "falha") ? run : null;
  const now = useNow(!!active && active.estado === "em_andamento");
  const due = active ? Date.parse(active.vencimento) : 0;
  const total = active ? active.config.duracaoMs : simulation.duracaoMs;
  const remainingMs = active ? Math.max(0, due - now) : total;
  const progress = active ? Math.min(100, Math.round(((total - remainingMs) / total) * 100)) : 0;
  const counts = countSelection(catalog, active ? active.config.catalogo : catalogo);

  // Conclui uma única vez ao vencer (a transação também protege entre abas).
  useEffect(() => {
    if (!active || active.estado !== "em_andamento" || now < due) return;
    if (finalizing.current === active.id) return;
    finalizing.current = active.id;
    getRepository()
      .finalizeRun(active.id, new Date(Math.max(now, Date.now())))
      .then((s) => {
        setError(null);
        toast(`Sessão ${s.codigo} concluída com ${s.totalItens} itens simulados.`);
      })
      .catch((e) => {
        if (e instanceof DomainError && e.code === "not_due") {
          finalizing.current = null;
          return;
        }
        setError({ message: errorMessage(e), quota: e instanceof StorageQuotaError });
      });
  }, [active, now, due, toast]);

  async function start() {
    if (starting || active) return;
    setStarting(true);
    setError(null);
    try {
      await getRepository().startRun(profile.id, { catalogo, cenario });
    } catch (e) {
      setError({ message: errorMessage(e), quota: e instanceof StorageQuotaError });
    } finally {
      setStarting(false);
    }
  }

  async function cancel() {
    if (!active) return;
    try {
      await getRepository().cancelRun(active.id);
      toast("Simulação cancelada. Nenhum resultado foi criado.", "info");
    } catch (e) {
      setError({ message: errorMessage(e), quota: false });
    }
  }

  async function retry() {
    if (!active) return;
    setError(null);
    finalizing.current = active.id;
    try {
      const s = await getRepository().finalizeRun(active.id);
      toast(`Sessão ${s.codigo} concluída.`);
    } catch (e) {
      setError({ message: errorMessage(e), quota: e instanceof StorageQuotaError });
    }
  }

  if (latest.status === "error") return <ErrorState error={latest.error} onRetry={latest.retry} />;

  const status: Run["estado"] | "pronta" = active ? active.estado : run?.estado ?? "pronta";
  const seconds = Math.ceil(remainingMs / 1000);

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Nova simulação</h2>
        <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-sm font-semibold" data-testid="estado-execucao">
          Estado: {STATUS_LABEL[status]}
        </span>
      </div>
      <SimulationNotice compact className="mt-3" />
      <p className="mt-3 text-[15px]">
        Simulação temporizada: o programa aguarda {Math.round(total / 1000)} segundos e então sorteia pontos fictícios. Nada é medido e a imagem não é analisada.
      </p>

      {!active ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="run-catalogo" className="mb-1 block text-sm font-semibold">
              Catálogo desta simulação
            </label>
            <select id="run-catalogo" className={inputClass} value={catalogo} onChange={(e) => setCatalogo(e.target.value as CatalogKey)}>
              <option value="f">Feminino</option>
              <option value="m">Masculino</option>
            </select>
          </div>
          <div>
            <label htmlFor="run-cenario" className="mb-1 block text-sm font-semibold">
              Cenário de geração
            </label>
            <select id="run-cenario" className={inputClass} value={cenario} onChange={(e) => setCenario(e.target.value as ScenarioKey)} aria-describedby="run-cenario-desc">
              {(Object.keys(SCENARIOS) as ScenarioKey[]).map((k) => (
                <option key={k} value={k}>
                  {SCENARIOS[k].label}
                </option>
              ))}
            </select>
            <p id="run-cenario-desc" className="mt-1 text-[13px] text-muted">
              {SCENARIOS[cenario].descricao}
            </p>
          </div>
        </div>
      ) : null}

      <p className="mt-3 font-semibold" data-testid="contagem-prevista">
        Serão gerados {counts.sistemas} sistemas e {counts.itens} itens (catálogo {CATALOG_LABEL[active ? active.config.catalogo : catalogo]}) em uma única execução.
      </p>

      {active && active.estado === "em_andamento" ? (
        <div className="mt-4 space-y-3">
          <div
            role="progressbar"
            aria-label="Progresso da simulação temporizada"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-valuetext={`${seconds} segundos restantes`}
            className="h-3 overflow-hidden rounded-full bg-mint"
          >
            <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${progress}%` }} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-semibold" aria-live="off" data-testid="segundos-restantes">
              <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
              {seconds > 0 ? `${seconds} s restantes` : "Gravando sessão…"}
            </p>
            <Button variant="secondary" onClick={cancel}>
              <XCircle aria-hidden className="size-4" /> Cancelar simulação
            </Button>
          </div>
          <p className="sr-only" aria-live="polite">
            {seconds % 15 === 0 && seconds > 0 ? `${seconds} segundos restantes` : ""}
          </p>
        </div>
      ) : null}

      {!active ? (
        <div className="mt-4">
          <Button onClick={start} disabled={starting || latest.status !== "ok"} data-testid="iniciar-simulacao">
            {starting ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Play aria-hidden className="size-5" />}
            Iniciar simulação temporizada ({Math.round(simulation.duracaoMs / 1000)} s)
          </Button>
        </div>
      ) : null}

      {!active && run?.estado === "concluida" && run.sessaoId ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-mint-strong bg-mint p-3" role="status">
          <CheckCircle2 aria-hidden className="size-5 text-brand" />
          <span className="font-semibold">Última simulação concluída.</span>
          <ButtonLink href={`/sessoes/${run.sessaoId}`} size="sm" variant="primary">
            Ver resultado
          </ButtonLink>
        </div>
      ) : null}
      {!active && run?.estado === "cancelada" ? (
        <p className="mt-4 rounded-lg border border-line p-3 text-sm text-muted" role="status">
          A última simulação foi cancelada. Nenhum resultado foi criado.
        </p>
      ) : null}

      {error || active?.estado === "falha" ? (
        <div role="alert" className="mt-4 rounded-lg border border-danger/40 bg-danger-bg p-4">
          <p className="flex items-center gap-2 font-semibold text-danger">
            <AlertTriangle aria-hidden className="size-5" /> Não foi possível gravar a sessão
          </p>
          <p className="mt-1 text-sm">
            {error?.message ??
              "O armazenamento do navegador recusou a gravação. Nenhuma sessão parcial foi criada."}
          </p>
          {error?.quota || active?.estado === "falha" ? (
            <p className="mt-1 text-sm">
              Exporte um backup em <Link href="/configuracoes#backup" className="font-semibold underline">Configurações › Backup</Link>, libere espaço (por exemplo, excluindo sessões antigas) e tente novamente.
            </p>
          ) : null}
          {active?.estado === "falha" ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={retry}>Tentar novamente</Button>
              <Button variant="secondary" onClick={cancel}>
                Descartar execução
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
