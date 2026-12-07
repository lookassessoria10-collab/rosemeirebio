"use client";

import { Download, ExternalLink, GitCompare, Loader2, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { getRepository } from "@/data/client";
import { CATALOG_LABEL } from "@/domain/catalog";
import { formatDateTime, formatDateTimeSec, sameMinuteIds } from "@/domain/format";
import type { Session } from "@/domain/types";
import { useBrand } from "@/lib/brand";
import { downloadBlob, makeSessionPdf } from "@/lib/pdf-client";
import { errorMessage, useLive } from "@/lib/use-live";
import { Button, ButtonLink } from "./ui/button";
import { Confirm } from "./ui/dialog";
import { Empty, ErrorState, Loading } from "./ui/states";
import { useToast } from "./ui/toast";

export function sessionLabel(s: Session, collide: boolean) {
  return `${collide ? formatDateTimeSec(s.data) : formatDateTime(s.data)} · ${s.codigo}`;
}

function QuickExport({ s }: { s: Session }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const { nome, prefs } = useBrand();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={busy}
      aria-label={`Exportar PDF de resumo da sessão ${s.codigo}`}
      onClick={async () => {
        setBusy(true);
        try {
          const repo = getRepository();
          const ann = await repo.getAnnotation(s.id);
          const includeAvatar = prefs?.incluirAvatar ?? true;
          const { blob, fileName } = await makeSessionPdf({
            session: s,
            kind: "resumo",
            includeAvatar,
            responsavel: prefs?.responsavel ?? { nome: "", espaco: "", contato: "", endereco: "" },
            comentarios: ann?.comentarios ?? "",
            brandName: nome,
          });
          downloadBlob(blob, fileName);
          await repo.recordExport(s.id, "resumo", includeAvatar);
        } catch (e) {
          toast(errorMessage(e), "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />}
      <span className="hidden sm:inline">PDF</span>
    </Button>
  );
}

/** Histórico decrescente com abrir, exportar e excluir. */
export function SessionHistory({ perfilId, currentId }: { perfilId: string; currentId?: string }) {
  const sessions = useLive(() => getRepository().listSessions(perfilId), [perfilId]);
  const toast = useToast();
  if (sessions.status === "loading") return <Loading label="Carregando histórico…" />;
  if (sessions.status === "error") return <ErrorState error={sessions.error} onRetry={sessions.retry} />;
  const list = sessions.data;
  if (!list.length) {
    return <Empty title="Nenhuma sessão concluída">Inicie uma sessão para registrar o primeiro resultado deste paciente.</Empty>;
  }
  const collide = sameMinuteIds(list);
  return (
    <div className="space-y-3">
      {list.length >= 2 ? (
        <ButtonLink href={`/comparar?perfil=${perfilId}${currentId ? `&a=${currentId}` : ""}`} variant="secondary">
          <GitCompare aria-hidden className="size-4" /> Comparar sessões
        </ButtonLink>
      ) : (
        <p className="text-sm text-muted">A comparação fica disponível com duas ou mais sessões.</p>
      )}
      <ol className="divide-y divide-line overflow-hidden rounded-[22px] bg-surface shadow-soft ring-1 ring-line/80" aria-label="Histórico de sessões, da mais recente para a mais antiga">
        {list.map((s) => (
          <li key={s.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 ${s.id === currentId ? "bg-mint/60" : ""}`}>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                <time dateTime={s.data}>{collide.has(s.id) ? formatDateTimeSec(s.data) : formatDateTime(s.data)}</time>
                <span className="ml-2 rounded bg-canvas px-1.5 font-mono text-[13px] text-muted">{s.codigo}</span>
                {s.id === currentId ? <span className="ml-2 text-[13px] font-semibold text-brand">(aberta)</span> : null}
              </p>
              <p className="text-[13px] text-muted">
                {s.totalItens} itens · {s.sistemas.length} sistemas · catálogo {CATALOG_LABEL[s.catalogo]}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Link href={`/sessoes/${s.id}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-mint sm:min-h-9" aria-label={`Abrir sessão ${s.codigo}`}>
                <ExternalLink aria-hidden className="size-4" /> Abrir
              </Link>
              <QuickExport s={s} />
              <Confirm
                trigger={
                  <Button variant="ghost" size="sm" aria-label={`Excluir sessão ${s.codigo}`}>
                    <Trash2 aria-hidden className="size-4 text-danger" />
                  </Button>
                }
                title="Excluir esta sessão?"
                description={
                  <p>
                    A sessão <strong>{s.codigo}</strong> de {formatDateTimeSec(s.data)} ({s.totalItens} itens) e seus comentários serão excluídos deste navegador. O paciente e as outras sessões não são afetados. Esta ação não pode ser desfeita.
                  </p>
                }
                confirmLabel="Excluir sessão"
                onConfirm={async () => {
                  await getRepository().deleteSession(s.id);
                  toast("Sessão excluída.");
                }}
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
