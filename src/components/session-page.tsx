"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { ArrowLeft, FileDown, FileText, GitCompare } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { getRepository } from "@/data/client";
import { summarizeSession } from "@/domain/aggregate";
import { CATALOG_LABEL } from "@/domain/catalog";
import { SCENARIOS } from "@/domain/engine";
import { formatDateTimeSec } from "@/domain/format";
import { useLive } from "@/lib/use-live";
import { ProfileImage } from "./avatar";
import { ExportDialog } from "./export-dialog";
import { SummaryView, SystemsView } from "./result-views";
import { SessionHistory } from "./session-history";
import { Button, ButtonLink } from "./ui/button";
import { Card, Empty, ErrorState, Loading, SimulationNotice } from "./ui/states";

export function SessionPage({ id }: { id: string }) {
  const data = useLive(async () => {
    const repo = getRepository();
    const session = await repo.getSession(id);
    if (!session) return null;
    const [profile, count] = await Promise.all([repo.getProfile(session.perfilId), repo.countSessions(session.perfilId)]);
    return { session, profile: profile ?? null, count };
  }, [id]);
  const [tab, setTab] = useState("resumo");
  const [systemId, setSystemId] = useState<string | null>(null);
  const [exportKind, setExportKind] = useState<"resumo" | "completo" | null>(null);
  const sum = useMemo(() => (data.data ? summarizeSession(data.data.session.sistemas) : null), [data.data]);

  if (data.status === "loading") return <Loading label="Carregando sessão…" />;
  if (data.status === "error") return <ErrorState error={data.error} onRetry={data.retry} />;
  if (!data.data || !sum) {
    return (
      <Empty title="Sessão não encontrada" action={<Link href="/" className="font-semibold text-brand underline">Voltar aos perfis</Link>}>
        Ela pode ter sido excluída neste navegador.
      </Empty>
    );
  }
  const { session: s, count } = data.data;
  const p = s.perfil;
  const openSystem = (sid: string) => {
    setSystemId(sid);
    setTab("sistemas");
  };
  const tabClass =
    "min-h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-[14.5px] font-semibold text-muted transition-all data-[state=active]:bg-brand data-[state=active]:text-white data-[state=active]:shadow-soft hover:text-brand";

  return (
    <div className="space-y-4">
      <Link href={`/perfis/${s.perfilId}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-brand hover:bg-mint">
        <ArrowLeft aria-hidden className="size-4" /> Ficha do paciente
      </Link>

      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-start">
          <ProfileImage imagemId={s.imagemId} avatar={p.avatar} nome={p.nome} size={72} />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-accent">Resultado · sessão {s.codigo}</p>
            <h1 className="break-words text-[30px] font-extrabold leading-tight text-brand">{p.nome}</h1>
            <p className="text-[15px] text-muted">
              {p.idade} {p.idade === 1 ? "ano" : "anos"} · catálogo {CATALOG_LABEL[s.catalogo]}
              {p.grupoNome ? ` · ${p.grupoNome}` : ""} · {s.totalItens} itens em {s.sistemas.length} sistemas
            </p>
            <p className="text-[15px]">
              Concluída em <time dateTime={s.data}>{formatDateTimeSec(s.data)}</time> · cenário {SCENARIOS[s.cenario].label}
            </p>
            <p className="mt-1 text-[13px] text-muted">
              Dados do paciente registrados no início da sessão. Catálogo {s.catalogVersion}, motor {s.engineId} {s.engineVersion}.
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2 md:flex-col">
            <Button onClick={() => setExportKind("resumo")}>
              <FileText aria-hidden className="size-4" /> PDF de resumo
            </Button>
            <Button variant="secondary" onClick={() => setExportKind("completo")}>
              <FileDown aria-hidden className="size-4" /> PDF completo
            </Button>
          </div>
        </div>
        <SimulationNotice className="mt-4" />
      </Card>

      <Tabs.Root value={tab} onValueChange={setTab}>
        <Tabs.List aria-label="Seções do resultado" className="no-print flex gap-1 overflow-x-auto rounded-full bg-surface p-1 shadow-soft ring-1 ring-line/80 sm:w-fit">
          <Tabs.Trigger value="resumo" className={tabClass}>Resumo</Tabs.Trigger>
          <Tabs.Trigger value="sistemas" className={tabClass}>Sistemas</Tabs.Trigger>
          <Tabs.Trigger value="historico" className={tabClass}>Histórico ({count})</Tabs.Trigger>
          <Tabs.Trigger value="comparacao" className={tabClass}>Comparação</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="resumo" className="pt-4">
          <SummaryView sum={sum} onOpenSystem={openSystem} />
        </Tabs.Content>
        <Tabs.Content value="sistemas" className="pt-4">
          <SystemsView sistemas={s.sistemas} selectedId={systemId ?? s.sistemas[0]!.id} onSelect={setSystemId} />
        </Tabs.Content>
        <Tabs.Content value="historico" className="pt-4">
          <SessionHistory perfilId={s.perfilId} currentId={s.id} />
        </Tabs.Content>
        <Tabs.Content value="comparacao" className="pt-4">
          <Card>
            <h2 className="text-xl font-light text-brand">Comparar com <strong className="font-extrabold">outra sessão</strong></h2>
            {count >= 2 ? (
              <>
                <p className="mt-1 text-muted">Compare esta sessão (A) com outra sessão do mesmo paciente (B). A junção usa os identificadores estáveis dos itens; ausência não é tratada como zero.</p>
                <ButtonLink href={`/comparar?perfil=${s.perfilId}&a=${s.id}`} variant="primary" className="mt-3">
                  <GitCompare aria-hidden className="size-4" /> Abrir comparação
                </ButtonLink>
              </>
            ) : (
              <p className="mt-1 text-muted">É preciso ter pelo menos duas sessões deste paciente para comparar.</p>
            )}
          </Card>
        </Tabs.Content>
      </Tabs.Root>

      <ExportDialog session={s} open={exportKind !== null} initialKind={exportKind ?? "resumo"} onOpenChange={(o) => !o && setExportKind(null)} />
    </div>
  );
}
