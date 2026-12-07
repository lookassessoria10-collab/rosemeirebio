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
    "min-h-11 shrink-0 whitespace-nowrap rounded-t-lg border-b-2 border-transparent px-3 text-[15px] font-semibold text-muted data-[state=active]:border-brand data-[state=active]:text-brand-strong hover:text-ink";

  return (
    <div className="space-y-4">
      <Link href={`/perfis/${s.perfilId}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-mint">
        <ArrowLeft aria-hidden className="size-4" /> Ficha do perfil
      </Link>

      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-start">
          <ProfileImage imagemId={s.imagemId} avatar={p.avatar} nome={p.nome} size={72} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-muted">Resultado simulado · sessão {s.codigo}</p>
            <h1 className="break-words text-[29px] font-bold leading-tight">{p.nome}</h1>
            <p className="text-[15px] text-muted">
              {p.idade} {p.idade === 1 ? "ano" : "anos"} · catálogo {CATALOG_LABEL[s.catalogo]}
              {p.grupoNome ? ` · ${p.grupoNome}` : ""} · {s.totalItens} itens em {s.sistemas.length} sistemas
            </p>
            <p className="text-[15px]">
              Concluída em <time dateTime={s.data}>{formatDateTimeSec(s.data)}</time> · cenário {SCENARIOS[s.cenario].label}
            </p>
            <p className="mt-1 text-[13px] text-muted">
              Dados do perfil congelados no início da sessão. Catálogo {s.catalogVersion}, motor {s.engineId} {s.engineVersion}.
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
        <Tabs.List aria-label="Seções do resultado" className="no-print flex gap-1 overflow-x-auto border-b border-line">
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
            <h2 className="text-lg font-bold">Comparar com outra sessão</h2>
            {count >= 2 ? (
              <>
                <p className="mt-1 text-muted">Compare esta sessão (A) com outra sessão do mesmo perfil (B). A junção usa os identificadores estáveis dos itens; ausência não é tratada como zero.</p>
                <ButtonLink href={`/comparar?perfil=${s.perfilId}&a=${s.id}`} variant="primary" className="mt-3">
                  <GitCompare aria-hidden className="size-4" /> Abrir comparação
                </ButtonLink>
              </>
            ) : (
              <p className="mt-1 text-muted">É preciso ter pelo menos duas sessões deste perfil para comparar.</p>
            )}
          </Card>
        </Tabs.Content>
      </Tabs.Root>

      <ExportDialog session={s} open={exportKind !== null} initialKind={exportKind ?? "resumo"} onOpenChange={(o) => !o && setExportKind(null)} />
    </div>
  );
}
