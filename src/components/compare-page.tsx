"use client";

import { ArrowLeft, ArrowLeftRight, FileDown, Loader2, Printer } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { getRepository } from "@/data/client";
import { CATALOG_LABEL } from "@/domain/catalog";
import { CLASS_LABEL } from "@/domain/classify";
import { COMPARE_FILTER_LABEL, compareSessions, filterRows, type CompareFilter, type CompareRow } from "@/domain/compare";
import { formatDateTimeSec, sameMinuteIds } from "@/domain/format";
import type { ResultItem, Session } from "@/domain/types";
import { useBrand } from "@/lib/brand";
import { downloadBlob, makeComparePdf } from "@/lib/pdf-client";
import { errorMessage, useLive } from "@/lib/use-live";
import { sessionLabel } from "./session-history";
import { Button } from "./ui/button";
import { Card, Empty, ErrorState, Loading, SimulationNotice, inputClass } from "./ui/states";
import { useToast } from "./ui/toast";
import { DISCLAIMER } from "@/config/brand";

const val = (it: ResultItem | null) => (it ? String(it.valor) : "Sem valor");
const lim = (it: ResultItem | null) => (it ? `${it.min}–${it.max}` : "—");
const cls = (it: ResultItem | null) => (it ? CLASS_LABEL[it.classe] : "—");
function diff(r: CompareRow) {
  if (r.presenca !== "ambos") return "—";
  if (!r.comparavel) return "Não comparável";
  const d = r.diferenca!;
  return d > 0 ? `+${d}` : String(d);
}
const PRESENCE: Record<CompareRow["presenca"], string> = { ambos: "Nas duas", so_a: "Só em A", so_b: "Só em B" };

export function ComparePage() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { nome: brandName } = useBrand();
  const perfilId = params.get("perfil") ?? "";
  const data = useLive(async () => {
    const repo = getRepository();
    const [profile, sessions] = await Promise.all([repo.getProfile(perfilId), repo.listSessions(perfilId)]);
    return { profile: profile ?? null, sessions };
  }, [perfilId]);
  const [filter, setFilter] = useState<CompareFilter>("todos");
  const [sistemaId, setSistemaId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const sessions = useMemo(() => data.data?.sessions ?? [], [data.data]);
  const pick = (key: "a" | "b"): Session | undefined => {
    const id = params.get(key);
    const found = sessions.find((s) => s.id === id);
    if (found) return found;
    if (key === "a") return sessions.find((s) => s.id !== params.get("b")) ?? sessions[0];
    return sessions.find((s) => s.id !== (params.get("a") ?? sessions[0]?.id));
  };
  const A = pick("a");
  const B = pick("b");
  const same = !!A && !!B && A.id === B.id;
  const comparison = useMemo(() => (A && B && !same ? compareSessions(A, B) : null), [A, B, same]);
  const rows = useMemo(() => (comparison ? filterRows(comparison.rows, filter, sistemaId || null) : []), [comparison, filter, sistemaId]);
  const systems = useMemo(() => {
    const m = new Map<string, string>();
    comparison?.rows.forEach((r) => m.set(r.sistemaId, r.sistemaNome));
    return [...m.entries()];
  }, [comparison]);
  const filterText =
    filter === "todos" && !sistemaId
      ? null
      : [filter !== "todos" ? COMPARE_FILTER_LABEL[filter] : null, sistemaId ? `Sistema: ${systems.find(([id]) => id === sistemaId)?.[1]}` : null].filter(Boolean).join(" · ");

  const setParam = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => next.set(k, v));
    router.replace(`/comparar?${next.toString()}`, { scroll: false });
  };

  if (!perfilId) return <Empty title="Nenhum perfil selecionado">Abra a ficha de um perfil com duas ou mais sessões e use “Comparar sessões”.</Empty>;
  if (data.status === "loading") return <Loading label="Carregando sessões…" />;
  if (data.status === "error") return <ErrorState error={data.error} onRetry={data.retry} />;
  if (!data.data.profile) return <Empty title="Paciente não encontrado">Ele pode ter sido excluído neste navegador.</Empty>;
  const collide = sameMinuteIds(sessions);

  return (
    <div className="space-y-4">
      <Link href={`/perfis/${perfilId}`} className="no-print inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-mint">
        <ArrowLeft aria-hidden className="size-4" /> Ficha do paciente
      </Link>
      <div>
        <p className="text-sm font-semibold text-muted">Comparação de sessões</p>
        <h1 className="text-[29px] font-bold leading-tight">{data.data.profile.nome}</h1>
      </div>
      <SimulationNotice />
      <p className="print-only text-sm">{DISCLAIMER}</p>

      {sessions.length < 2 ? (
        <Empty title="São necessárias duas sessões">Este paciente tem {sessions.length} sessão(ões). Realize outra sessão para comparar.</Empty>
      ) : (
        <>
          <Card className="no-print">
            <div className="grid gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
              <div>
                <label htmlFor="sessao-a" className="mb-1 block text-sm font-semibold">Sessão A</label>
                <select id="sessao-a" className={inputClass} value={A?.id} onChange={(e) => setParam({ a: e.target.value, b: B?.id ?? "" })}>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id} disabled={s.id === B?.id}>
                      {sessionLabel(s, collide.has(s.id))} · {s.totalItens} itens
                    </option>
                  ))}
                </select>
              </div>
              <Button variant="secondary" onClick={() => A && B && setParam({ a: B.id, b: A.id })} aria-label="Inverter A e B">
                <ArrowLeftRight aria-hidden className="size-4" /> Inverter
              </Button>
              <div>
                <label htmlFor="sessao-b" className="mb-1 block text-sm font-semibold">Sessão B</label>
                <select id="sessao-b" className={inputClass} value={B?.id} onChange={(e) => setParam({ a: A?.id ?? "", b: e.target.value })}>
                  {sessions.map((s) => (
                    <option key={s.id} value={s.id} disabled={s.id === A?.id}>
                      {sessionLabel(s, collide.has(s.id))} · {s.totalItens} itens
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {same ? <p role="alert" className="mt-2 text-sm font-semibold text-danger">Escolha duas sessões diferentes.</p> : null}
          </Card>

          {A && B && comparison ? (
            <>
              <Card className="print-block">
                <dl className="grid gap-2 text-[15px] md:grid-cols-2">
                  <div>
                    <dt className="text-sm font-semibold text-muted">A</dt>
                    <dd>
                      <time dateTime={A.data}>{formatDateTimeSec(A.data)}</time> · {A.codigo} · {CATALOG_LABEL[A.catalogo]} · {A.totalItens} itens
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-semibold text-muted">B</dt>
                    <dd>
                      <time dateTime={B.data}>{formatDateTimeSec(B.data)}</time> · {B.codigo} · {CATALOG_LABEL[B.catalogo]} · {B.totalItens} itens
                    </dd>
                  </div>
                </dl>
                <ul className="mt-3 flex flex-wrap gap-2 text-sm" data-testid="contagens-comparacao">
                  <li className="rounded-lg bg-mint px-2.5 py-1">Pares na união: <strong>{comparison.total}</strong></li>
                  <li className="rounded-lg bg-mint px-2.5 py-1">Nas duas: <strong>{comparison.comuns}</strong></li>
                  <li className="rounded-lg bg-mint px-2.5 py-1">Só em A: <strong>{comparison.soA}</strong></li>
                  <li className="rounded-lg bg-mint px-2.5 py-1">Só em B: <strong>{comparison.soB}</strong></li>
                  <li className="rounded-lg bg-mint px-2.5 py-1">Valor alterado: <strong>{comparison.alterados}</strong></li>
                </ul>
                <p className="mt-2 text-[13px] text-muted">A diferença B − A é apenas aritmética entre pontos sorteados. Não indica melhora, piora nem evolução.</p>
                <p className="mt-1 text-sm font-semibold">Filtro: {filterText ?? "nenhum (todos os pares)"} · {rows.length} linhas</p>
              </Card>

              <div className="no-print flex flex-col gap-3 md:flex-row md:items-end">
                <div>
                  <label htmlFor="filtro-presenca" className="mb-1 block text-sm font-semibold">Mostrar</label>
                  <select id="filtro-presenca" className={`${inputClass} md:w-56`} value={filter} onChange={(e) => setFilter(e.target.value as CompareFilter)}>
                    {(Object.keys(COMPARE_FILTER_LABEL) as CompareFilter[]).map((k) => (
                      <option key={k} value={k}>{COMPARE_FILTER_LABEL[k]}</option>
                    ))}
                  </select>
                </div>
                <div className="flex-1">
                  <label htmlFor="filtro-sistema" className="mb-1 block text-sm font-semibold">Sistema</label>
                  <select id="filtro-sistema" className={inputClass} value={sistemaId} onChange={(e) => setSistemaId(e.target.value)}>
                    <option value="">Todos os sistemas</option>
                    {systems.map(([id, nome]) => (
                      <option key={id} value={id}>{nome}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => window.print()}>
                    <Printer aria-hidden className="size-4" /> Imprimir
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const { blob, fileName } = await makeComparePdf({ a: A, b: B, comparison, rows, filtro: filterText, brandName });
                        downloadBlob(blob, fileName);
                        await getRepository().recordExport(null, "comparativo", false);
                      } catch (e) {
                        toast(errorMessage(e), "error");
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <FileDown aria-hidden className="size-4" />} PDF comparativo
                  </Button>
                </div>
              </div>

              <div className="hidden overflow-x-auto rounded-[22px] bg-surface shadow-soft ring-1 ring-line/80 md:block print:block">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Pares de sistema e item comparados</caption>
                  <thead className="bg-mint text-brand-strong">
                    <tr>
                      <th scope="col" className="px-2 py-2">Sistema</th>
                      <th scope="col" className="px-2 py-2">Item</th>
                      <th scope="col" className="px-2 py-2 text-center">Limites A</th>
                      <th scope="col" className="px-2 py-2 text-right">A</th>
                      <th scope="col" className="px-2 py-2">Classe A</th>
                      <th scope="col" className="px-2 py-2 text-center">Limites B</th>
                      <th scope="col" className="px-2 py-2 text-right">B</th>
                      <th scope="col" className="px-2 py-2">Classe B</th>
                      <th scope="col" className="px-2 py-2 text-right">B − A</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.itemId} className="border-t border-line" data-presenca={r.presenca}>
                        <td className="px-2 py-1.5 text-muted">{r.sistemaNome}</td>
                        <th scope="row" className="px-2 py-1.5 font-semibold">
                          {r.itemNome}
                          {r.presenca !== "ambos" ? <span className="ml-1 rounded bg-amber-bg px-1 text-[12px] font-semibold text-amber-ink">{PRESENCE[r.presenca]}</span> : null}
                        </th>
                        <td className="px-2 py-1.5 text-center">{lim(r.a)}</td>
                        <td className={`px-2 py-1.5 text-right ${r.a ? "font-mono" : "italic text-muted"}`}>{val(r.a)}</td>
                        <td className="px-2 py-1.5">{cls(r.a)}</td>
                        <td className="px-2 py-1.5 text-center">{lim(r.b)}</td>
                        <td className={`px-2 py-1.5 text-right ${r.b ? "font-mono" : "italic text-muted"}`}>{val(r.b)}</td>
                        <td className="px-2 py-1.5">{cls(r.b)}</td>
                        <td className="px-2 py-1.5 text-right font-mono">{diff(r)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="space-y-2 md:hidden print:hidden">
                {rows.map((r) => (
                  <li key={r.itemId} className="rounded-2xl bg-surface p-3 text-sm shadow-soft ring-1 ring-line/80">
                    <p className="font-semibold">{r.itemNome}</p>
                    <p className="text-[13px] text-muted">{r.sistemaNome} · {PRESENCE[r.presenca]}</p>
                    <p className="mt-1">A: <strong>{val(r.a)}</strong> ({cls(r.a)}) · B: <strong>{val(r.b)}</strong> ({cls(r.b)})</p>
                    <p>B − A: <strong>{diff(r)}</strong></p>
                  </li>
                ))}
              </ul>
              {!rows.length ? <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-muted">Nenhum par corresponde ao filtro.</p> : null}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}
