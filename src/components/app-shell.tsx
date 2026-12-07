"use client";

import * as D from "@radix-ui/react-dialog";
import { Database, Info, LayoutGrid, Menu, Plus, Settings, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { STORAGE_NOTICE } from "@/config/brand";
import { openDatabase } from "@/data/client";
import { useBrand } from "@/lib/brand";
import { errorMessage } from "@/lib/use-live";
import { ProfileDialogProvider, useProfileDialog } from "./profile-dialog";
import { Button } from "./ui/button";
import { ToastProvider } from "./ui/toast";

function BrandMark() {
  return (
    <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#0f5e4a" />
      <path d="M7 21c3-8 6-8 9 0s6 8 9 0" fill="none" stroke="#c3e7d5" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="16" cy="11" r="2.6" fill="#ffd58a" />
    </svg>
  );
}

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
  { href: "/", label: "Perfis", icon: LayoutGrid },
  { href: "/configuracoes", label: "Configurações", icon: Settings },
  { href: "/sobre", label: "Sobre", icon: Info },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const dialog = useProfileDialog();
  const isActive = (href: string) => (href === "/" ? pathname === "/" || pathname.startsWith("/perfis") || pathname.startsWith("/sessoes") || pathname.startsWith("/comparar") : pathname.startsWith(href));
  const item = "flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-semibold";
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-1">
      {NAV.slice(0, 1).map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} onClick={onNavigate} aria-current={isActive(href) ? "page" : undefined} className={`${item} ${isActive(href) ? "bg-mint text-brand-strong" : "text-ink hover:bg-canvas"}`}>
          <Icon aria-hidden className="size-5" /> {label}
        </Link>
      ))}
      <button
        type="button"
        className={`${item} text-left text-ink hover:bg-canvas`}
        onClick={() => {
          onNavigate?.();
          dialog.openCreate({ onCreated: () => router.push("/") });
        }}
      >
        <Plus aria-hidden className="size-5" /> Novo perfil
      </button>
      {NAV.slice(1).map(({ href, label, icon: Icon }) => (
        <Link key={href} href={href} onClick={onNavigate} aria-current={isActive(href) ? "page" : undefined} className={`${item} ${isActive(href) ? "bg-mint text-brand-strong" : "text-ink hover:bg-canvas"}`}>
          <Icon aria-hidden className="size-5" /> {label}
        </Link>
      ))}
    </nav>
  );
}

function StorageNote() {
  return (
    <div className="rounded-lg border border-amber-line bg-amber-bg p-3 text-[13px] leading-snug text-amber-ink">
      <p className="mb-1 flex items-center gap-1.5 font-bold">
        <Database aria-hidden className="size-4" /> Armazenamento local
      </p>
      <p>{STORAGE_NOTICE}</p>
    </div>
  );
}

function Sidebar() {
  const { nome } = useBrand();
  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-[236px] shrink-0 flex-col gap-6 border-r border-line bg-surface px-3 py-5 lg:flex">
      <Link href="/" className="flex items-center gap-2 rounded-lg px-2">
        <BrandMark />
        <span className="font-display text-[17px] font-bold leading-tight">{nome}</span>
      </Link>
      <NavLinks />
      <div className="mt-auto">
        <StorageNote />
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
        <button className="inline-flex size-11 items-center justify-center rounded-lg border border-line-strong bg-surface lg:hidden" aria-label="Abrir menu">
          <Menu aria-hidden className="size-5" />
        </button>
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-[#0b1a15]/45 lg:hidden" />
        <D.Content className="fixed inset-y-0 left-0 z-50 flex w-[86vw] max-w-[320px] flex-col gap-5 overflow-y-auto bg-surface p-4 shadow-xl lg:hidden">
          <div className="flex items-center justify-between">
            <D.Title className="flex items-center gap-2 font-display text-lg font-bold">
              <BrandMark /> {nome}
            </D.Title>
            <D.Close asChild>
              <button className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-mint" aria-label="Fechar menu">
                <X aria-hidden className="size-5" />
              </button>
            </D.Close>
          </div>
          <D.Description className="sr-only">Menu de navegação</D.Description>
          <NavLinks onNavigate={() => setOpen(false)} />
          <StorageNote />
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function TopBar() {
  const pathname = usePathname();
  const context = pathname.startsWith("/perfis")
    ? "Ficha do perfil"
    : pathname.startsWith("/sessoes")
      ? "Resultado da sessão"
      : pathname.startsWith("/comparar")
        ? "Comparação de sessões"
        : pathname.startsWith("/configuracoes")
          ? "Configurações"
          : pathname.startsWith("/sobre")
            ? "Sobre"
            : "Painel de perfis";
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1072px] items-center gap-3 px-4 sm:px-6">
        <MobileMenu />
        <p className="truncate text-sm font-semibold text-muted">{context}</p>
        <Link
          href="/sobre#armazenamento"
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-amber-ink hover:bg-amber-bg sm:min-h-9"
          title={STORAGE_NOTICE}
        >
          <Database aria-hidden className="size-4" />
          <span>Local · sem login</span>
        </Link>
      </div>
    </header>
  );
}

function DemoBar() {
  return (
    <div className="no-print border-b border-amber-line bg-amber-bg">
      <p className="mx-auto max-w-[1072px] px-4 py-1.5 text-[13px] font-medium text-amber-ink sm:px-6">
        Demonstração de software com perfis fictícios. Valores simulados, sem medição do corpo e sem finalidade diagnóstica ou terapêutica.
      </p>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const gate = useDbGate();
  return (
    <ToastProvider>
      <a href="#conteudo" className="no-print sr-only z-50 rounded-lg bg-brand px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Pular para o conteúdo
      </a>
      {gate.status !== "ready" ? (
        <main id="conteudo" className="flex min-h-dvh items-center justify-center p-6">
          {gate.status === "opening" ? (
            <p role="status" className="text-muted">
              Abrindo banco de dados local…
            </p>
          ) : (
            <div role="alert" className="max-w-md rounded-lg border border-danger/40 bg-danger-bg p-5">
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
              <DemoBar />
              <main id="conteudo" className="mx-auto w-full max-w-[1072px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
                {children}
              </main>
            </div>
          </div>
        </ProfileDialogProvider>
      )}
    </ToastProvider>
  );
}
