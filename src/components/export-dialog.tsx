"use client";

import { Download, Eye, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { getRepository } from "@/data/client";
import type { Preferences, Session } from "@/domain/types";
import { useBrand } from "@/lib/brand";
import { downloadBlob, makeSessionPdf } from "@/lib/pdf-client";
import { errorMessage } from "@/lib/use-live";
import { Button } from "./ui/button";
import { Modal } from "./ui/dialog";
import { Field, SimulationNotice, inputClass } from "./ui/states";
import { useToast } from "./ui/toast";

const EMPTY: Preferences["responsavel"] = { nome: "", espaco: "", contato: "", endereco: "" };

export function ExportDialog({ session, open, onOpenChange, initialKind }: { session: Session; open: boolean; onOpenChange: (o: boolean) => void; initialKind: "resumo" | "completo" }) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Exportar relatório em PDF" description="O PDF é gerado neste navegador, com a sua identidade visual. Todas as páginas trazem o aviso sobre a origem dos valores." wide>
      {open ? <ExportForm key={session.id + initialKind} session={session} initialKind={initialKind} onClose={() => onOpenChange(false)} /> : null}
    </Modal>
  );
}

function ExportForm({ session, initialKind, onClose }: { session: Session; initialKind: "resumo" | "completo"; onClose: () => void }) {
  const toast = useToast();
  const { nome: brandName, prefs } = useBrand();
  const [kind, setKind] = useState(initialKind);
  const [resp, setResp] = useState<Preferences["responsavel"]>(EMPTY);
  const [comentarios, setComentarios] = useState("");
  const [incluirAvatar, setIncluirAvatar] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState<"preview" | "download" | null>(null);
  const [preview, setPreview] = useState<{ url: string; fileName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const repo = getRepository();
      const [p, ann] = await Promise.all([repo.getPrefs(), repo.getAnnotation(session.id)]);
      if (!alive) return;
      setResp(p.responsavel);
      setIncluirAvatar(p.incluirAvatar);
      setComentarios(ann?.comentarios ?? "");
      setLoaded(true);
    })();
    return () => {
      alive = false;
    };
  }, [session.id]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview.url);
  }, [preview]);

  async function persist() {
    const repo = getRepository();
    await repo.saveAnnotation(session.id, comentarios);
    if (prefs) await repo.savePrefs({ ...prefs, responsavel: resp, incluirAvatar });
  }

  async function generate(mode: "preview" | "download") {
    setBusy(mode);
    setError(null);
    try {
      await persist();
      const { blob, fileName } = await makeSessionPdf({ session, kind, includeAvatar: incluirAvatar, responsavel: resp, comentarios, brandName });
      if (mode === "preview") {
        setPreview({ url: URL.createObjectURL(blob), fileName });
      } else {
        downloadBlob(blob, fileName);
        await getRepository().recordExport(session.id, kind, incluirAvatar);
        toast(`PDF ${kind === "resumo" ? "de resumo" : "completo"} gerado: ${fileName}`);
        onClose();
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const set = (k: keyof Preferences["responsavel"]) => (e: React.ChangeEvent<HTMLInputElement>) => setResp((r) => ({ ...r, [k]: e.target.value }));

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,380px)_1fr]">
      <div className="space-y-4">
        <SimulationNotice compact />
        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Tipo de relatório</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["resumo", "Resumo"],
                ["completo", "Completo"],
              ] as const
            ).map(([k, l]) => (
              <label key={k} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-all ${kind === k ? "border-brand bg-mint text-brand-strong" : "border-line-strong hover:border-brand/40"}`}>
                <input type="radio" name="tipo-pdf" checked={kind === k} onChange={() => setKind(k)} className="size-4 accent-[var(--color-brand)]" />
                {l}
              </label>
            ))}
          </div>
          <p className="mt-1 text-[13px] text-muted">O completo traz índice e todos os {session.totalItens} itens da sessão, independentemente de filtros da tela.</p>
        </fieldset>
        <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={incluirAvatar} onChange={(e) => setIncluirAvatar(e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
          Incluir foto ou avatar do paciente
        </label>
        <details className="rounded-2xl bg-canvas p-3 ring-1 ring-line/70" open={!!(resp.nome || resp.espaco)}>
          <summary className="min-h-8 cursor-pointer text-sm font-semibold">Dados opcionais do responsável</summary>
          <div className="mt-3 space-y-3">
            <Field id="resp-nome" label="Responsável"><input id="resp-nome" className={inputClass} value={resp.nome} onChange={set("nome")} /></Field>
            <Field id="resp-espaco" label="Nome do espaço"><input id="resp-espaco" className={inputClass} value={resp.espaco} onChange={set("espaco")} /></Field>
            <Field id="resp-contato" label="Contato"><input id="resp-contato" className={inputClass} value={resp.contato} onChange={set("contato")} /></Field>
            <Field id="resp-endereco" label="Endereço"><input id="resp-endereco" className={inputClass} value={resp.endereco} onChange={set("endereco")} /></Field>
            <p className="text-[13px] text-muted">Campos vazios são omitidos do PDF. Ficam salvos como padrão neste navegador.</p>
          </div>
        </details>
        <Field id="comentarios" label="Comentários desta sessão" hint="Salvos separadamente dos valores, que permanecem imutáveis.">
          <textarea id="comentarios" className={`${inputClass} min-h-28 py-2`} value={comentarios} onChange={(e) => setComentarios(e.target.value)} maxLength={20000} aria-describedby="comentarios-hint" />
        </Field>
        {error ? (
          <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!loaded || !!busy} onClick={() => generate("preview")}>
            {busy === "preview" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Eye aria-hidden className="size-4" />} Prévia
          </Button>
          <Button disabled={!loaded || !!busy} onClick={() => generate("download")} data-testid="baixar-pdf">
            {busy === "download" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Download aria-hidden className="size-4" />} Baixar PDF
          </Button>
        </div>
      </div>
      <div className="min-h-[320px] overflow-hidden rounded-2xl bg-canvas ring-1 ring-line/70">
        {preview ? (
          <iframe title={`Prévia do PDF ${preview.fileName}`} src={preview.url} className="h-[68vh] w-full rounded-lg" />
        ) : (
          <div className="flex h-full min-h-[320px] items-center justify-center p-6 text-center text-sm text-muted">Use “Prévia” para visualizar o PDF antes de baixar.</div>
        )}
      </div>
    </div>
  );
}
