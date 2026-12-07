"use client";

import * as D from "@radix-ui/react-dialog";
import * as AD from "@radix-ui/react-alert-dialog";
import { X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "./button";

/** Modal acessível (Radix): foco preso, Escape fecha e o foco volta ao gatilho. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-[#0b1a15]/45" />
        <D.Content
          className={`fixed left-1/2 top-1/2 z-50 max-h-[92vh] w-[calc(100vw-24px)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[26px] bg-surface p-5 shadow-2xl ring-1 ring-line sm:p-7 ${
            wide ? "max-w-[960px]" : "max-w-[512px]"
          }`}
        >
          <div className="mb-4 flex items-start justify-between gap-4">
            <div>
              <D.Title className="text-xl font-bold">{title}</D.Title>
              {description ? (
                <D.Description className="mt-1 text-sm text-muted">{description}</D.Description>
              ) : (
                <D.Description className="sr-only">{title}</D.Description>
              )}
            </div>
            <D.Close asChild>
              <button className="-mr-2 -mt-1 inline-flex size-11 items-center justify-center rounded-lg text-muted hover:bg-mint" aria-label="Fechar">
                <X aria-hidden className="size-5" />
              </button>
            </D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

/** Confirmação para ações destrutivas. */
export function Confirm({
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
  tone = "danger",
}: {
  trigger: ReactNode;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<void> | void;
  tone?: "danger" | "primary";
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <AD.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setError(null);
      }}
    >
      <AD.Trigger asChild>{trigger}</AD.Trigger>
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-40 bg-[#0b1a15]/45" />
        <AD.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-24px)] max-w-[512px] -translate-x-1/2 -translate-y-1/2 rounded-[26px] bg-surface p-6 shadow-2xl ring-1 ring-line">
          <AD.Title className="text-xl font-bold">{title}</AD.Title>
          <AD.Description asChild>
            <div className="mt-2 text-[15px] text-ink">{description}</div>
          </AD.Description>
          {error ? (
            <p role="alert" className="mt-3 rounded-lg bg-danger-bg p-3 text-sm text-danger">
              {error}
            </p>
          ) : null}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AD.Cancel asChild>
              <Button variant="secondary">Cancelar</Button>
            </AD.Cancel>
            <Button
              variant={tone}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError(null);
                try {
                  await onConfirm();
                  setOpen(false);
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Não foi possível concluir.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              {busy ? "Aguarde…" : confirmLabel}
            </Button>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  );
}
