"use client";

import { Activity, CalendarClock, FolderPlus, LayoutGrid, Pencil, Rows3, Search, Trash2, UserRoundPlus, UsersRound, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { getRepository } from "@/data/client";
import type { ProfileSummary } from "@/data/repository";
import { CATALOG_LABEL } from "@/domain/catalog";
import { formatDate, formatDateTime } from "@/domain/format";
import { matchesSearch } from "@/domain/text";
import type { Group } from "@/domain/types";
import { useBrand } from "@/lib/brand";
import {
  getDashboard,
  parseEntryParams,
  setDashboard,
  useBannerCollapsed,
  useDashboard,
  useView,
  writeBannerCollapsed,
  writeView,
  type Gender,
  type View,
} from "@/lib/dashboard-store";
import { useLive } from "@/lib/use-live";
import { ProfileImage } from "./avatar";
import { GroupNameDialog } from "./group-dialogs";
import { HeroBanner } from "./hero-banner";
import { useProfileDialog } from "./profile-dialog";
import { Button } from "./ui/button";
import { Confirm } from "./ui/dialog";
import { Empty, ErrorState, Loading, inputClass } from "./ui/states";
import { useToast } from "./ui/toast";

function HistoryBadge({ s }: { s: ProfileSummary }) {
  if (s.execucaoAtiva) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-peach px-2.5 py-0.5 text-[12.5px] font-semibold text-accent-strong">
        <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-accent" />
        {s.execucaoAtiva.estado === "falha" ? "Falha ao gravar sessão" : "Sessão em andamento"}
      </span>
    );
  }
  if (s.sessoes === 0) {
    return <span className="inline-flex rounded-full bg-canvas px-2.5 py-0.5 text-[12.5px] font-semibold text-muted ring-1 ring-line">Cadastrado · sem sessões</span>;
  }
  return (
    <span className="inline-flex rounded-full bg-mint px-2.5 py-0.5 text-[12.5px] font-semibold text-brand-strong">
      {s.sessoes} {s.sessoes === 1 ? "sessão concluída" : "sessões concluídas"}
    </span>
  );
}

function Indicator({ label, value, hint, icon: Icon, tone }: { label: string; value: string; hint?: string; icon: LucideIcon; tone: "brand" | "accent" | "wine" }) {
  const tones = { brand: "bg-mint text-brand", accent: "bg-peach text-accent", wine: "bg-[#f6e8ef] text-wine" };
  return (
    <div className="flex items-center gap-4 rounded-[22px] bg-surface p-4 shadow-soft ring-1 ring-line/80">
      <span className={`flex size-12 shrink-0 items-center justify-center rounded-2xl ${tones[tone]}`}>
        <Icon aria-hidden className="size-6" />
      </span>
      <div className="min-w-0">
        <p className="text-[13px] font-semibold text-muted">{label}</p>
        <p className="font-display text-2xl font-extrabold leading-tight text-ink">{value}</p>
        {hint ? <p className="truncate text-[12.5px] text-muted">{hint}</p> : null}
      </div>
    </div>
  );
}

export function Dashboard() {
  const router = useRouter();
  const params = useSearchParams();
  const brand = useBrand();
  const dialog = useProfileDialog();
  const toast = useToast();
  const dash = useDashboard();
  const view = useView();
  const bannerCollapsed = useBannerCollapsed();
  const [groupDialog, setGroupDialog] = useState<{ open: boolean; group: Group | null }>({ open: false, group: null });
  const restored = useRef(false);

  const summaries = useLive(() => getRepository().listProfileSummaries(), []);
  const groups = useLive(() => getRepository().listGroups(), []);
  const stats = useLive(() => getRepository().stats(), []);

  // Preferências visuais e link de entrada (q, gender, view). q é lido e removido da barra.
  useEffect(() => {
    const entry = parseEntryParams(new URLSearchParams(params.toString()));
    if (entry.view) writeView(entry.view);
    const patch: Partial<typeof dash> = {};
    if (entry.q !== null) patch.q = entry.q;
    if (entry.gender) patch.gender = entry.gender;
    if (Object.keys(patch).length) setDashboard(patch);
    if (params.has("q") || params.has("gender") || params.has("view")) {
      const next = new URLSearchParams();
      if (entry.gender && entry.gender !== "all") next.set("gender", entry.gender === "f" ? "female" : "male");
      if (entry.view) next.set("view", entry.view);
      const qs = next.toString();
      router.replace(qs ? `/?${qs}` : "/", { scroll: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rolagem: salva ao sair, restaura após carregar.
  useEffect(() => {
    const onScroll = () => setDashboard({ scrollY: window.scrollY });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useLayoutEffect(() => {
    if (!restored.current && summaries.status === "ok") {
      restored.current = true;
      const y = getDashboard().scrollY;
      if (y > 0) window.scrollTo(0, y);
    }
  }, [summaries.status]);

  const all = useMemo(() => summaries.data ?? [], [summaries.data]);
  const groupList = useMemo(() => groups.data ?? [], [groups.data]);
  const activeGroup = dash.group !== "all" && dash.group !== "none" ? groupList.find((g) => g.id === dash.group) ?? null : null;
  useEffect(() => {
    if (groups.status === "ok" && dash.group !== "all" && dash.group !== "none" && !activeGroup) setDashboard({ group: "all" });
  }, [groups.status, dash.group, activeGroup]);

  const filtered = useMemo(
    () =>
      all.filter(
        (s) =>
          matchesSearch(s.profile.nome, dash.q) &&
          (dash.gender === "all" || s.profile.catalogo === dash.gender) &&
          (dash.group === "all" || (dash.group === "none" ? !s.profile.grupoId : s.profile.grupoId === dash.group)),
      ),
    [all, dash.q, dash.gender, dash.group],
  );
  const filtersActive = dash.q.trim() !== "" || dash.gender !== "all" || dash.group !== "all";
  const clearFilters = () => setDashboard({ q: "", gender: "all", group: "all" });

  const changeView = (v: View) => writeView(v);
  const changeGender = (g: Gender) => setDashboard({ gender: g });

  const countFor = (id: string) => all.filter((s) => (id === "none" ? !s.profile.grupoId : s.profile.grupoId === id)).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] font-light leading-tight text-brand">
            Seus <strong className="font-black">pacientes</strong>
          </h1>
          <p className="text-muted">Cadastro, sessões, histórico e relatórios.</p>
        </div>
        <Button variant="accent" onClick={() => dialog.openCreate({ grupoId: activeGroup?.id ?? null })}>
          <UserRoundPlus aria-hidden className="size-5" /> Novo paciente
        </Button>
      </div>

      <HeroBanner
        collapsed={bannerCollapsed}
        onToggle={() => writeBannerCollapsed(!bannerCollapsed)}
        title={brand.nome}
        subtitle="Cadastre pacientes, conduza sessões temporizadas, acompanhe o histórico e gere relatórios em PDF com a sua identidade."
      />

      <div className="grid gap-3 sm:grid-cols-3" aria-label="Indicadores">
        <Indicator icon={UsersRound} tone="brand" label="Pacientes" value={stats.data ? String(stats.data.perfis) : "—"} />
        <Indicator icon={Activity} tone="accent" label="Sessões concluídas" value={stats.data ? String(stats.data.sessoes) : "—"} />
        <Indicator icon={CalendarClock} tone="wine" label="Última sessão" value={stats.data?.ultimaSessao ? formatDate(stats.data.ultimaSessao) : "Nenhuma"} hint={stats.data?.ultimaSessao ? formatDateTime(stats.data.ultimaSessao) : undefined} />
      </div>

      {/* Abas de grupos */}
      <div className="rounded-[22px] bg-surface p-3 shadow-soft ring-1 ring-line/80">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por grupo">
          {[
            { id: "all", nome: "Todos", n: all.length },
            { id: "none", nome: "Sem grupo", n: countFor("none") },
            ...groupList.map((g) => ({ id: g.id, nome: g.nome, n: countFor(g.id) })),
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={dash.group === t.id}
              onClick={() => setDashboard({ group: t.id })}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-all sm:min-h-9 ${dash.group === t.id ? "bg-brand text-white shadow-soft" : "text-ink hover:bg-mint"}`}
            >
              {t.nome} <span className={`ml-1 rounded-full px-1.5 text-[12px] ${dash.group === t.id ? "bg-white/20 text-white" : "bg-canvas text-muted"}`}>{t.n}</span>
            </button>
          ))}
          <Button variant="ghost" size="sm" onClick={() => setGroupDialog({ open: true, group: null })}>
            <FolderPlus aria-hidden className="size-4" /> Novo grupo
          </Button>
        </div>
        {activeGroup ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm">
            <span className="text-muted">
              Grupo selecionado: <strong className="text-ink">{activeGroup.nome}</strong>
            </span>
            <Button variant="secondary" size="sm" onClick={() => setGroupDialog({ open: true, group: activeGroup })}>
              <Pencil aria-hidden className="size-4" /> Renomear
            </Button>
            <Confirm
              trigger={
                <Button variant="secondary" size="sm">
                  <Trash2 aria-hidden className="size-4" /> Remover grupo
                </Button>
              }
              title={`Remover o grupo “${activeGroup.nome}”?`}
              description={
                <p>
                  {countFor(activeGroup.id) === 0
                    ? "O grupo está vazio."
                    : `Os ${countFor(activeGroup.id)} pacientes deste grupo ficarão sem grupo. Nenhum paciente ou sessão será excluído.`}
                </p>
              }
              confirmLabel="Remover grupo"
              onConfirm={async () => {
                const r = await getRepository().deleteGroup(activeGroup.id);
                setDashboard({ group: "all" });
                toast(`Grupo removido. ${r.desvinculados} paciente(s) ficaram sem grupo.`);
              }}
            />
          </div>
        ) : null}
      </div>

      {/* Busca, filtros e visualização */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end">
        <div className="flex-1">
          <label htmlFor="busca" className="mb-1 block text-sm font-semibold">
            Buscar por nome
          </label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              id="busca"
              type="search"
              className={`${inputClass} pl-9`}
              placeholder="Digite um trecho do nome"
              value={dash.q}
              onChange={(e) => setDashboard({ q: e.target.value })}
              autoComplete="off"
            />
          </div>
        </div>
        <div>
          <label htmlFor="filtro-catalogo" className="mb-1 block text-sm font-semibold">
            Catálogo
          </label>
          <select id="filtro-catalogo" className={`${inputClass} md:w-44`} value={dash.gender} onChange={(e) => changeGender(e.target.value as Gender)}>
            <option value="all">Todos</option>
            <option value="f">Feminino</option>
            <option value="m">Masculino</option>
          </select>
        </div>
        <div role="radiogroup" aria-label="Visualização" className="flex gap-1 rounded-full bg-surface p-1 shadow-soft ring-1 ring-line">
          {(
            [
              ["grid", "Grade", LayoutGrid],
              ["list", "Lista", Rows3],
            ] as const
          ).map(([k, label, Icon]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={view === k}
              onClick={() => changeView(k)}
              className={`inline-flex min-h-9 min-w-11 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-all ${view === k ? "bg-brand text-white" : "hover:bg-mint"}`}
            >
              <Icon aria-hidden className="size-4" /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm" aria-live="polite">
        <p className="text-muted">
          Mostrando <strong className="text-ink">{filtered.length}</strong> de <strong className="text-ink">{all.length}</strong> {all.length === 1 ? "paciente" : "pacientes"}
        </p>
        {filtersActive ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            <X aria-hidden className="size-4" /> Limpar filtros
          </Button>
        ) : null}
      </div>

      {summaries.status === "loading" ? <Loading label="Carregando pacientes…" /> : null}
      {summaries.status === "error" ? <ErrorState error={summaries.error} onRetry={summaries.retry} /> : null}
      {summaries.status === "ok" && all.length === 0 ? (
        <Empty
          icon={<UsersRound aria-hidden className="size-8" />}
          title="Nenhum paciente cadastrado"
          action={
            <Button variant="accent" onClick={() => dialog.openCreate()}>
              <UserRoundPlus aria-hidden className="size-5" /> Cadastrar primeiro paciente
            </Button>
          }
        >
          Cadastre um paciente para começar. Para conhecer o sistema, carregue os dados de exemplo em <Link className="font-semibold text-brand underline" href="/configuracoes#demonstracao">Configurações</Link>.
        </Empty>
      ) : null}
      {summaries.status === "ok" && all.length > 0 && filtered.length === 0 ? (
        <Empty title="Nenhum paciente corresponde aos filtros" action={<Button variant="secondary" onClick={clearFilters}>Limpar filtros</Button>}>
          A busca ignora acentos, maiúsculas e espaços. Tente outro trecho ou remova filtros.
        </Empty>
      ) : null}

      {filtered.length > 0 && view === "grid" ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Pacientes">
          {filtered.map((s) => (
            <li key={s.profile.id} className="group animate-rise relative flex gap-4 rounded-[22px] bg-surface p-4 shadow-soft ring-1 ring-line/80 transition-all duration-200 focus-within:ring-brand hover:-translate-y-0.5 hover:shadow-lift">
              <ProfileImage imagemId={s.profile.imagemId} avatar={s.profile.avatar} nome={s.profile.nome} size={64} />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-bold text-ink group-hover:text-brand">
                  <Link href={`/perfis/${s.profile.id}`} className="after:absolute after:inset-0">
                    {s.profile.nome}
                  </Link>
                </h2>
                <p className="text-sm text-muted">
                  {s.profile.idade} {s.profile.idade === 1 ? "ano" : "anos"} · {CATALOG_LABEL[s.profile.catalogo]}
                  {s.grupoNome ? ` · ${s.grupoNome}` : ""}
                </p>
                <div className="mt-2">
                  <HistoryBadge s={s} />
                </div>
                <p className="mt-2 text-[13px] text-muted">
                  {s.ultimaSessao ? `Última sessão: ${formatDateTime(s.ultimaSessao)}` : `Cadastro: ${formatDate(s.profile.criadoEm)}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {filtered.length > 0 && view === "list" ? (
        <>
          <div className="hidden overflow-hidden rounded-[22px] bg-surface shadow-soft ring-1 ring-line/80 md:block">
            <table className="w-full text-left text-[15px]">
              <caption className="sr-only">Lista de pacientes</caption>
              <thead className="bg-mint/70 text-[12.5px] uppercase tracking-wide text-brand-strong">
                <tr>
                  <th scope="col" className="px-4 py-2.5">Paciente</th>
                  <th scope="col" className="px-3 py-2.5">Idade</th>
                  <th scope="col" className="px-3 py-2.5">Catálogo</th>
                  <th scope="col" className="px-3 py-2.5">Grupo</th>
                  <th scope="col" className="px-3 py-2.5">Histórico</th>
                  <th scope="col" className="px-3 py-2.5">Atualizado</th>
                  <th scope="col" className="px-3 py-2.5"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => (
                  <tr key={s.profile.id} className="border-t border-line transition-colors hover:bg-canvas/70">
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-3">
                        <ProfileImage imagemId={s.profile.imagemId} avatar={s.profile.avatar} nome={s.profile.nome} size={36} />
                        <span className="font-semibold">{s.profile.nome}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">{s.profile.idade}</td>
                    <td className="px-3 py-2">{CATALOG_LABEL[s.profile.catalogo]}</td>
                    <td className="px-3 py-2">{s.grupoNome ?? <span className="text-muted">Sem grupo</span>}</td>
                    <td className="px-3 py-2"><HistoryBadge s={s} /></td>
                    <td className="px-3 py-2 text-sm text-muted">{formatDate(s.profile.atualizadoEm)}</td>
                    <td className="px-3 py-2 text-right">
                      <Link href={`/perfis/${s.profile.id}`} className="inline-flex min-h-11 items-center rounded-full px-4 font-semibold text-brand hover:bg-mint" aria-label={`Abrir ${s.profile.nome}`}>
                        Abrir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-[22px] bg-surface shadow-soft ring-1 ring-line/80 md:hidden" aria-label="Pacientes">
            {filtered.map((s) => (
              <li key={s.profile.id}>
                <Link href={`/perfis/${s.profile.id}`} className="flex min-h-14 items-center gap-3 px-3 py-2 hover:bg-canvas">
                  <ProfileImage imagemId={s.profile.imagemId} avatar={s.profile.avatar} nome={s.profile.nome} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{s.profile.nome}</span>
                    <span className="block text-[13px] text-muted">
                      {s.profile.idade} anos · {CATALOG_LABEL[s.profile.catalogo]} · {s.sessoes} {s.sessoes === 1 ? "sessão" : "sessões"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <GroupNameDialog
        open={groupDialog.open}
        group={groupDialog.group}
        onOpenChange={(o) => setGroupDialog((g) => ({ ...g, open: o }))}
        onSaved={(g) => setDashboard({ group: g.id })}
      />
    </div>
  );
}
