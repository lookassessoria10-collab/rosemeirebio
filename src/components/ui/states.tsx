import { Info, Loader2 } from "lucide-react";
import type { ReactNode } from "react";
import { DISCLAIMER } from "@/config/brand";
import { Button } from "./button";
import { errorMessage } from "@/lib/use-live";

export function Loading({ label = "Carregando…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-2xl bg-surface p-6 text-muted shadow-soft ring-1 ring-line">
      <Loader2 aria-hidden className="size-5 animate-spin text-brand" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry, title = "Não foi possível carregar os dados." }: { error: unknown; onRetry?: () => void; title?: string }) {
  return (
    <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-bg p-5">
      <p className="font-semibold text-danger">{title}</p>
      <p className="mt-1 text-sm text-ink">{errorMessage(error)}</p>
      {onRetry ? (
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          Tentar novamente
        </Button>
      ) : null}
    </div>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-[26px] border border-dashed border-line-strong bg-surface/70 px-6 py-12 text-center">
      {icon ? <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-gradient-to-br from-mint to-peach text-brand">{icon}</div> : null}
      <h2 className="text-lg font-bold">{title}</h2>
      {children ? <div className="mt-1 max-w-md text-muted">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Aviso obrigatório exibido em execução, resultados, comparação e exportações. */
export function SimulationNotice({ className = "", compact = false }: { className?: string; compact?: boolean }) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-2xl bg-mint/70 text-brand-strong ring-1 ring-mint-strong ${compact ? "px-3.5 py-2.5 text-[13px]" : "px-4 py-3 text-[13.5px]"} ${className}`}
      data-testid="aviso-simulacao"
    >
      <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
      <p>
        {DISCLAIMER}
      </p>
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[22px] bg-surface p-5 shadow-soft ring-1 ring-line/80 sm:p-6 ${className}`}>{children}</section>;
}

export function Field({
  id,
  label,
  error,
  hint,
  children,
  required,
}: {
  id: string;
  label: string;
  error?: string | null;
  hint?: ReactNode;
  children: ReactNode;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="mt-1 text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "block min-h-11 w-full rounded-xl border border-line-strong/80 bg-surface px-3.5 text-[15px] text-ink transition-colors placeholder:text-muted/70 hover:border-brand/40 focus:border-brand aria-[invalid=true]:border-danger";
