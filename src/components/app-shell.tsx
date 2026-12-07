"use client";

import * as D from "@radix-ui/react-dialog";
import { Database, Info, Menu, Settings2, UserRoundPlus, UsersRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { STORAGE_NOTICE, brand } from "@/config/brand";
import { openDatabase } from "@/data/client";
import { useBrand } from "@/lib/brand";
import { errorMessage } from "@/lib/use-live";
import { BrandMark } from "./brand-mark";
import { ProfileDialogProvider, useProfileDialog } from "./profile-dialog";
import { Button } from "./ui/button";
import { ToastProvider } from "./ui/toast";

function useDbGate() {
  const [state, setState] = useState<{ status: "opening" | "ready" | "error"; error?: unknown }>({ status: "opening" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    openDatabase()
      .then(() => alive && setState({ status: "ready" }))
      .catch((error) => alive && setState({ status: "error", error }));
    return () => {
      alive = false;
    };
  }, [attempt]);
  return {
    ...state,
    retry: () => {
      setState({ status: "opening" });
      setAttempt((a) => a + 1);
    },
  };
}

const NAV = [
  { href: "/", label: "Pacientes", icon: UsersRound },
  { href: "/configuracoes", label: "Configurações", icon: Settings2 },
  { href: "/sobre", label: "Sobre", icon: Info },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const dialog = useProfileDialog();
  const isActive = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/perfis") || pathname.startsWith("/sessoes") || pathname.startsWith("/comparar") : pathname.startsWith(href));
  const item = "group flex min-h-11 items-center gap-3 rounded-full px-4 text-[15px] font-semibold transition-all duration-200";
  const cls = (on: boolean) => `${item} ${on ? "bg-brand text-white shadow-lift" : "text-ink hover:bg-mint hover:text-brand-strong"}`;
  const link = ({ href, label, icon: Icon }: (typeof NAV)[number]) => (
    <Link key={href} href={href} onClick={onNavigate} aria-current={isActive(href) ? "page" : undefined} className={cls(isActive(href))}>
      <Icon aria-hidden className="size-5" /> {label}
    </Link>
  );
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-1.5">
      {NAV.slice(0, 1).map(link)}
      <button
        type="button"
        className={`${item} text-left text-accent hover:bg-peach`}
        onClick={() => {
          onNavigate?.();
          dialog.openCreate({ onCreated: () => router.push("/") });
        }}
      >
        <UserRoundPlus aria-hidden className="size-5" /> Novo paciente
      </button>
      {NAV.slice(1).map(link)}
    </nav>
  );
}

function StorageNote() {
  return (
    <details className="group rounded-2xl bg-canvas p-3 text-[12.5px] leading-snug text-muted">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <Database aria-hidden className="size-4 text-brand" /> Dados salvos neste navegador
      </summary>
      <p className="mt-1.5">{STORAGE_NOTICE}</p>
    </details>
  );
}

function ProfessionalCard() {
  const p = brand.profissional;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-peach via-white to-mint p-3 ring-1 ring-line">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- imagem local estática */}
        <img src={p.foto} alt={`Foto de ${p.nome}`} width={48} height={48} className="size-12 shrink-0 rounded-full object-cover object-top ring-2 ring-white" />
        <div className="min-w-0 leading-tight">
          <p className="text-[13.5px] font-extrabold text-wine">{p.nome}</p>
          <p className="mt-0.5 text-[11.5px] text-muted">{p.registro}</p>
        </div>
      </div>
    </div>
  );
}

function BrandTitle({ nome }: { nome: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandMark className="size-10" />
      <span className="leading-none">
        <span className="block font-display text-[19px] font-extrabold tracking-tight text-brand">{nome}</span>
        <span className="mt-1 block text-[11.5px] font-medium text-muted">{brand.profissional.nome}</span>
      </span>
    </span>
  );
}

function Sidebar() {
  const { nome } = useBrand();
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-[260px] shrink-0 flex-col gap-7 border-r border-line bg-surface px-4 py-6 lg:flex">
      <Link href="/" className="rounded-2xl px-1">
        <BrandTitle nome={nome} />
      </Link>
      <NavLinks />
      <div className="mt-auto space-y-3">
        <StorageNote />
        <ProfessionalCard />
      </div>
    </aside>
  );
}

function MobileMenu() {
  const [open, setOpen] = useState(false);
  const { nome } = useBrand();
  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger asChild>
        <button className="inline-flex size-11 items-center justify-center rounded-full border border-line bg-surface shadow-soft lg:hidden" aria-label="Abrir menu">
          <Menu aria-hidden className="size-5" />
        </button>
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-brand-deep/45 backdrop-blur-sm lg:hidden" />
        <D.Content className="fixed inset-y-0 left-0 z-50 flex w-[86vw] max-w-[320px] flex-col gap-6 overflow-y-auto rounded-r-[28px] bg-surface p-5 shadow-xl lg:hidden">
          <div className="flex items-center justify-between">
            <D.Title asChild>
              <div>
                <BrandTitle nome={nome} />
              </div>
            </D.Title>
            <D.Close asChild>
              <button className="inline-flex size-11 items-center justify-center rounded-full hover:bg-mint" aria-label="Fechar menu">
                <X aria-hidden className="size-5" />
              </button>
            </D.Close>
          </div>
          <D.Description className="sr-only">Menu de navegação</D.Description>
          <NavLinks onNavigate={() => setOpen(false)} />
          <div className="mt-auto space-y-3">
            <StorageNote />
            <ProfessionalCard />
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function TopBar() {
  const pathname = usePathname();
  const context = pathname.startsWith("/perfis")
    ? "Ficha do paciente"
    : pathname.startsWith("/sessoes")
      ? "Resultado da sessão"
      : pathname.startsWith("/comparar")
        ? "Comparação de sessões"
        : pathname.startsWith("/configuracoes")
          ? "Configurações"
          : pathname.startsWith("/sobre")
            ? "Sobre"
            : "Painel de pacientes";
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line/70 bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-3 px-4 sm:px-8">
        <MobileMenu />
        <BrandMark className="size-7 lg:hidden" />
        <p className="truncate text-sm font-semibold text-muted">{context}</p>
        <Link
          href="/sobre#armazenamento"
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-3 text-[12.5px] font-semibold text-brand shadow-soft ring-1 ring-line hover:bg-mint sm:min-h-9"
          title={STORAGE_NOTICE}
        >
          <Database aria-hidden className="size-4" />
          <span className="sr-only sm:not-sr-only">Dados locais</span>
        </Link>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const gate = useDbGate();
  return (
    <ToastProvider>
      <a href="#conteudo" className="no-print sr-only z-50 rounded-full bg-brand px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Pular para o conteúdo
      </a>
      {gate.status !== "ready" ? (
        <main id="conteudo" className="flex min-h-dvh items-center justify-center p-6">
          {gate.status === "opening" ? (
            <p role="status" className="flex items-center gap-3 text-muted">
              <BrandMark className="size-8 animate-pulse" /> Abrindo banco de dados local…
            </p>
          ) : (
            <div role="alert" className="max-w-md rounded-2xl border border-danger/40 bg-danger-bg p-5">
              <h1 className="text-lg font-bold text-danger">Não foi possível abrir o armazenamento local</h1>
              <p className="mt-2 text-sm">
                O navegador bloqueou o IndexedDB (modo privado, cota ou permissão). Detalhe: {errorMessage(gate.error)}
              </p>
              <Button className="mt-4" onClick={gate.retry}>
                Tentar novamente
              </Button>
            </div>
          )}
        </main>
      ) : (
        <ProfileDialogProvider>
          <div className="flex min-h-dvh">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar />
              <main id="conteudo" className="mx-auto w-full max-w-[1120px] flex-1 px-4 py-5 sm:px-8 sm:py-8">
                {children}
              </main>
            </div>
          </div>
        </ProfileDialogProvider>
      )}
    </ToastProvider>
  );
}
