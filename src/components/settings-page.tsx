"use client";

import { DatabaseBackup, FlaskConical, Loader2, Save, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { brand, STORAGE_NOTICE } from "@/config/brand";
import { getRepository } from "@/data/client";
import { BACKUP_MAX_BYTES, BACKUP_NOTICE, type BackupPreview } from "@/data/backup";
import { fileDate } from "@/domain/format";
import { randomCode } from "@/domain/rng";
import type { Preferences } from "@/domain/types";
import { downloadBlob } from "@/lib/pdf-client";
import { errorMessage, useLive } from "@/lib/use-live";
import { Button } from "./ui/button";
import { Confirm } from "./ui/dialog";
import { Card, ErrorState, Field, Loading, inputClass } from "./ui/states";
import { useToast } from "./ui/toast";

function PrefsForm({ initial }: { initial: Preferences }) {
  const [p, setP] = useState(initial);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const setResp = (k: keyof Preferences["responsavel"]) => (e: React.ChangeEvent<HTMLInputElement>) => setP((x) => ({ ...x, responsavel: { ...x.responsavel, [k]: e.target.value } }));
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await getRepository().savePrefs({
            ...p,
            marca: { nome: p.marca.nome.trim().slice(0, 60), subtitulo: p.marca.subtitulo.trim().slice(0, 120) },
          });
          toast("Preferências salvas.");
        } catch (err) {
          toast(errorMessage(err), "error");
        } finally {
          setSaving(false);
        }
      }}
    >
      <Card>
        <h2 className="text-lg font-extrabold text-brand">Marca</h2>
        <p className="mb-3 text-sm text-muted">
          Opcional. Em branco, usa o padrão do arquivo <code className="font-mono">src/config/brand.ts</code> (“{brand.nome}”).
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="marca-nome" label="Nome exibido">
            <input id="marca-nome" className={inputClass} value={p.marca.nome} placeholder={brand.nome} maxLength={60} onChange={(e) => setP((x) => ({ ...x, marca: { ...x.marca, nome: e.target.value } }))} />
          </Field>
          <Field id="marca-sub" label="Subtítulo">
            <input id="marca-sub" className={inputClass} value={p.marca.subtitulo} placeholder={brand.subtitulo} maxLength={120} onChange={(e) => setP((x) => ({ ...x, marca: { ...x.marca, subtitulo: e.target.value } }))} />
          </Field>
        </div>
      </Card>
      <Card>
        <h2 className="text-lg font-extrabold text-brand">Responsável e exportações</h2>
        <p className="mb-3 text-sm text-muted">Dados opcionais incluídos nos PDFs. Campos vazios não aparecem no relatório.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="cfg-resp" label="Responsável"><input id="cfg-resp" className={inputClass} value={p.responsavel.nome} onChange={setResp("nome")} /></Field>
          <Field id="cfg-espaco" label="Nome do espaço"><input id="cfg-espaco" className={inputClass} value={p.responsavel.espaco} onChange={setResp("espaco")} /></Field>
          <Field id="cfg-contato" label="Contato"><input id="cfg-contato" className={inputClass} value={p.responsavel.contato} onChange={setResp("contato")} /></Field>
          <Field id="cfg-endereco" label="Endereço"><input id="cfg-endereco" className={inputClass} value={p.responsavel.endereco} onChange={setResp("endereco")} /></Field>
        </div>
        <label className="mt-3 flex min-h-11 items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="size-5 accent-[var(--color-brand)]" checked={p.incluirAvatar} onChange={(e) => setP((x) => ({ ...x, incluirAvatar: e.target.checked }))} />
          Incluir imagem ou avatar nos PDFs por padrão
        </label>
      </Card>
      <Button type="submit" disabled={saving}>
        <Save aria-hidden className="size-4" /> {saving ? "Salvando…" : "Salvar preferências"}
      </Button>
    </form>
  );
}

function BackupSection() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ file: unknown; name: string; result: BackupPreview } | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFile(f: File | undefined) {
    setPreview(null);
    setReadError(null);
    if (!f) return;
    if (f.size > BACKUP_MAX_BYTES) {
      setReadError(`O arquivo tem ${(f.size / 1024 / 1024).toFixed(1)} MB e excede o limite de ${BACKUP_MAX_BYTES / 1024 / 1024} MB.`);
      return;
    }
    let json: unknown;
    try {
      json = JSON.parse(await f.text());
    } catch {
      setReadError("O arquivo não é um JSON válido.");
      return;
    }
    try {
      const result = await getRepository().previewBackup(json);
      setPreview({ file: json, name: f.name, result });
    } catch (e) {
      setReadError(errorMessage(e));
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <Card>
      <h2 id="backup" className="flex items-center gap-2 text-lg font-extrabold text-brand">
        <DatabaseBackup aria-hidden className="size-5" /> Backup e restauração
      </h2>
      <p className="mt-1 text-[15px]">{BACKUP_NOTICE}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const data = await getRepository().exportBackup();
              const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
              downloadBlob(blob, `${brand.prefixoArquivo}-backup-${fileDate(data.exportadoEm)}-${randomCode(6)}.json`);
              toast(`Backup exportado: ${data.dados.perfis.length} pacientes e ${data.dados.sessoes.length} sessões.`);
            } catch (e) {
              toast(errorMessage(e), "error");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <DatabaseBackup aria-hidden className="size-4" />} Exportar backup
        </Button>
        <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong bg-surface px-5 font-semibold text-brand-strong hover:bg-mint focus-within:outline focus-within:outline-3 focus-within:outline-accent">
          <Upload aria-hidden className="size-4" /> Restaurar de arquivo…
          <input ref={inputRef} id="arquivo-backup" type="file" accept="application/json,.json" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      </div>
      {readError ? (
        <p role="alert" className="mt-3 rounded-lg bg-danger-bg p-3 text-sm text-danger">
          {readError}
        </p>
      ) : null}
      {preview ? (
        <div className="mt-4 rounded-2xl bg-canvas p-4 ring-1 ring-line/70" data-testid="previa-backup">
          <h3 className="font-bold">Prévia da restauração: {preview.name}</h3>
          {preview.result.exportadoEm ? <p className="text-sm text-muted">Exportado em {new Date(preview.result.exportadoEm).toLocaleString("pt-BR")}</p> : null}
          <ul className="mt-2 flex flex-wrap gap-2 text-sm">
            <li className="rounded-full bg-mint px-2.5 py-0.5">{preview.result.contagens.perfis} pacientes</li>
            <li className="rounded-full bg-mint px-2.5 py-0.5">{preview.result.contagens.grupos} grupos</li>
            <li className="rounded-full bg-mint px-2.5 py-0.5">{preview.result.contagens.sessoes} sessões</li>
            <li className="rounded-full bg-mint px-2.5 py-0.5">{preview.result.contagens.imagens} imagens</li>
            <li className="rounded-full bg-mint px-2.5 py-0.5">{preview.result.contagens.anotacoes} anotações</li>
          </ul>
          {preview.result.erros.length ? (
            <div role="alert" className="mt-3 rounded-lg bg-danger-bg p-3 text-sm text-danger">
              <p className="font-semibold">Arquivo inválido. Nada será importado.</p>
              <ul className="mt-1 list-disc pl-5">{preview.result.erros.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          ) : null}
          {preview.result.conflitos.length ? (
            <div role="alert" className="mt-3 rounded-2xl border border-amber-line bg-amber-bg p-3 text-sm text-amber-ink">
              <p className="font-semibold">Conflitos com dados existentes. Nada será sobrescrito.</p>
              <ul className="mt-1 list-disc pl-5">{preview.result.conflitos.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </div>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              disabled={!preview.result.ok || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await getRepository().importBackup(preview.file);
                  if (r.ok) {
                    toast(`Backup restaurado: ${r.contagens.perfis} pacientes e ${r.contagens.sessoes} sessões.`);
                    setPreview(null);
                  } else {
                    setPreview({ ...preview, result: r });
                  }
                } catch (e) {
                  setReadError(`A importação falhou e a base não foi alterada. ${errorMessage(e)}`);
                } finally {
                  setBusy(false);
                }
              }}
            >
              Importar agora
            </Button>
            <Button variant="secondary" onClick={() => setPreview(null)}>
              Descartar
            </Button>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function DemoSection() {
  const toast = useToast();
  const has = useLive(() => getRepository().hasDemo(), []);
  return (
    <Card>
      <h2 id="demonstracao" className="flex items-center gap-2 text-lg font-extrabold text-brand">
        <FlaskConical aria-hidden className="size-5" /> Dados de exemplo
      </h2>
      <p className="mt-1 text-[15px]">
        Cria quatro pacientes de exemplo no grupo “Exemplos”, com sessões já concluídas, para conhecer o sistema. Ficam marcados para remoção separada; seus cadastros não são alterados.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {has.data ? (
          <Confirm
            trigger={<Button variant="secondary">Remover dados de exemplo</Button>}
            title="Remover dados de exemplo?"
            description={<p>Apenas os pacientes, sessões e o grupo marcados como exemplo serão excluídos.</p>}
            confirmLabel="Remover"
            onConfirm={async () => {
              const r = await getRepository().removeDemo();
              toast(`${r.perfis} pacientes de exemplo removidos.`);
            }}
          />
        ) : (
          <Button
            variant="secondary"
            disabled={has.status !== "ok"}
            onClick={async () => {
              try {
                const r = await getRepository().seedDemo();
                toast(`Exemplos criados: ${r.perfis} pacientes e ${r.sessoes} sessões.`);
              } catch (e) {
                toast(errorMessage(e), "error");
              }
            }}
          >
            Carregar dados de exemplo
          </Button>
        )}
      </div>
    </Card>
  );
}

function StorageSection() {
  const [est, setEst] = useState<{ usage?: number; quota?: number; persisted?: boolean } | null>(null);
  useEffect(() => {
    (async () => {
      const e = await navigator.storage?.estimate?.().catch(() => undefined);
      const persisted = await navigator.storage?.persisted?.().catch(() => undefined);
      setEst({ usage: e?.usage, quota: e?.quota, persisted });
    })();
  }, []);
  const mb = (n?: number) => (n === undefined ? "—" : `${(n / 1024 / 1024).toFixed(1)} MB`);
  return (
    <Card>
      <h2 className="text-lg font-extrabold text-brand">Armazenamento local</h2>
      <p className="mt-1 text-[15px]">{STORAGE_NOTICE}</p>
      <p className="mt-2 text-sm text-muted">
        Uso estimado: {mb(est?.usage)} de {mb(est?.quota)} disponíveis · {est?.persisted ? "armazenamento persistente concedido" : "o navegador pode liberar estes dados sob pressão de espaço"}.
      </p>
      {!est?.persisted && typeof navigator !== "undefined" && navigator.storage?.persist ? (
        <Button
          variant="secondary"
          size="sm"
          className="mt-2"
          onClick={async () => {
            const ok = await navigator.storage.persist();
            setEst((x) => ({ ...x, persisted: ok }));
          }}
        >
          Pedir armazenamento persistente
        </Button>
      ) : null}
    </Card>
  );
}

export function SettingsPage() {
  const prefs = useLive(() => getRepository().getPrefs(), []);
  return (
    <div className="space-y-5">
      <h1 className="text-[32px] font-light leading-tight text-brand"><strong className="font-black">Configurações</strong></h1>
      {prefs.status === "loading" ? <Loading /> : null}
      {prefs.status === "error" ? <ErrorState error={prefs.error} onRetry={prefs.retry} /> : null}
      {prefs.status === "ok" ? <PrefsForm key={JSON.stringify(prefs.data)} initial={prefs.data} /> : null}
      <BackupSection />
      <DemoSection />
      <StorageSection />
    </div>
  );
}
