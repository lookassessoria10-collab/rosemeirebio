"use client";

import { useState } from "react";
import { getRepository } from "@/data/client";
import type { Group } from "@/domain/types";
import { errorMessage } from "@/lib/use-live";
import { Button } from "./ui/button";
import { Modal } from "./ui/dialog";
import { Field, inputClass } from "./ui/states";
import { useToast } from "./ui/toast";

/** Criar ou renomear grupo. Rejeita vazio e nomes iguais após normalização. */
export function GroupNameDialog({
  open,
  onOpenChange,
  group,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  group: Group | null;
  onSaved?: (g: Group) => void;
}) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title={group ? "Renomear grupo" : "Novo grupo"} description="Grupos funcionam como pastas. Cada perfil pertence a no máximo um grupo.">
      <GroupForm key={`${group?.id ?? "novo"}-${open}`} group={group} onCancel={() => onOpenChange(false)} onSaved={(g) => { onOpenChange(false); onSaved?.(g); }} />
    </Modal>
  );
}

function GroupForm({ group, onCancel, onSaved }: { group: Group | null; onCancel: () => void; onSaved: (g: Group) => void }) {
  const [nome, setNome] = useState(group?.nome ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          const repo = getRepository();
          const g = group ? await repo.renameGroup(group.id, nome) : await repo.createGroup(nome);
          toast(group ? "Grupo renomeado." : "Grupo criado.");
          onSaved(g);
        } catch (err) {
          setError(errorMessage(err));
          document.getElementById("grupo-nome")?.focus();
        } finally {
          setBusy(false);
        }
      }}
      className="space-y-4"
    >
      <Field id="grupo-nome" label="Nome do grupo" required error={error}>
        <input id="grupo-nome" className={inputClass} value={nome} onChange={(e) => setNome(e.target.value)} maxLength={80} aria-invalid={!!error} aria-describedby={error ? "grupo-nome-error" : undefined} autoComplete="off" />
      </Field>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={busy}>
          {group ? "Salvar" : "Criar grupo"}
        </Button>
      </div>
    </form>
  );
}
