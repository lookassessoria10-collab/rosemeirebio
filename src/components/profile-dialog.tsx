"use client";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { getRepository } from "@/data/client";
import type { ImageChange } from "@/data/repository";
import { AGE_MAX, AGE_MIN, NAME_MAX, parseProfileInput } from "@/domain/profile";
import type { Profile } from "@/domain/types";
import { ImageError, processImage, type ProcessedImage } from "@/media/image";
import { errorMessage, useLive, useObjectUrl } from "@/lib/use-live";
import { AVATARS, ProfileImage, SyntheticAvatar } from "./avatar";
import { Button } from "./ui/button";
import { Modal } from "./ui/dialog";
import { Field, inputClass } from "./ui/states";
import { useToast } from "./ui/toast";

type Errors = Partial<Record<"nome" | "idade" | "catalogo" | "avatar" | "foto" | "geral", string>>;

interface Ctx {
  openCreate: (opts?: { grupoId?: string | null; onCreated?: (p: Profile) => void }) => void;
  openEdit: (p: Profile) => void;
}
const ProfileDialogCtx = createContext<Ctx>({ openCreate: () => undefined, openEdit: () => undefined });
export const useProfileDialog = () => useContext(ProfileDialogCtx);

export function ProfileDialogProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ open: boolean; editing: Profile | null; grupoId: string | null; key: number; onCreated?: (p: Profile) => void }>({
    open: false,
    editing: null,
    grupoId: null,
    key: 0,
  });
  const openCreate = useCallback<Ctx["openCreate"]>((opts) => {
    setState((s) => ({ open: true, editing: null, grupoId: opts?.grupoId ?? null, key: s.key + 1, onCreated: opts?.onCreated }));
  }, []);
  const openEdit = useCallback((p: Profile) => setState((s) => ({ open: true, editing: p, grupoId: p.grupoId, key: s.key + 1 })), []);
  const value = useMemo(() => ({ openCreate, openEdit }), [openCreate, openEdit]);
  return (
    <ProfileDialogCtx.Provider value={value}>
      {children}
      <Modal
        open={state.open}
        onOpenChange={(o) => setState((s) => ({ ...s, open: o }))}
        title={state.editing ? "Editar paciente" : "Novo paciente"}
        description="Os dados ficam somente neste navegador, sem envio para servidores."
      >
        <ProfileForm
          key={state.key}
          editing={state.editing}
          defaultGroup={state.grupoId}
          onDone={(p) => {
            setState((s) => ({ ...s, open: false }));
            if (!state.editing) state.onCreated?.(p);
          }}
          onCancel={() => setState((s) => ({ ...s, open: false }))}
        />
      </Modal>
    </ProfileDialogCtx.Provider>
  );
}

function ProfileForm({ editing, defaultGroup, onDone, onCancel }: { editing: Profile | null; defaultGroup: string | null; onDone: (p: Profile) => void; onCancel: () => void }) {
  const toast = useToast();
  const groups = useLive(() => getRepository().listGroups(), []);
  const [nome, setNome] = useState(editing?.nome ?? "");
  const [idade, setIdade] = useState(editing ? String(editing.idade) : "");
  const [catalogo, setCatalogo] = useState<"f" | "m" | "">(editing?.catalogo ?? "");
  const [grupoId, setGrupoId] = useState<string>(editing?.grupoId ?? defaultGroup ?? "");
  const [mode, setMode] = useState<"avatar" | "foto">(editing?.imagemId ? "foto" : "avatar");
  const [avatar, setAvatar] = useState<string>(editing?.avatar ?? "a1");
  const [foto, setFoto] = useState<ProcessedImage | null>(null);
  const [removeFoto, setRemoveFoto] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const fileRef = useRef<HTMLInputElement>(null);
  const previewUrl = useObjectUrl(foto?.miniatura);
  const hasExistingPhoto = !!editing?.imagemId && !removeFoto;
  const temImagem = mode === "foto" && (!!foto || hasExistingPhoto);

  useEffect(() => {
    const first = (["nome", "idade", "catalogo", "avatar", "foto"] as const).find((k) => errors[k]);
    if (first) document.getElementById(`perfil-${first}`)?.focus();
  }, [errors]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setProcessing(true);
    setErrors((e) => ({ ...e, foto: undefined }));
    try {
      const img = await processImage(file);
      setFoto(img);
      setRemoveFoto(false);
    } catch (e) {
      setFoto(null);
      setErrors((x) => ({ ...x, foto: e instanceof ImageError ? e.message : "Não foi possível processar a imagem." }));
    } finally {
      setProcessing(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (processing || saving) return;
    if (mode === "foto" && !temImagem) {
      setErrors({ foto: "Envie uma foto ou escolha um avatar." });
      return;
    }
    const parsed = parseProfileInput({
      nome,
      idade,
      catalogo: catalogo || undefined,
      grupoId: grupoId || null,
      avatar: mode === "avatar" ? avatar : null,
      temImagem,
    });
    if (!parsed.success) {
      const errs: Errors = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? "geral") as keyof Errors;
        errs[k] ??= issue.message;
      }
      setErrors(errs);
      return;
    }
    const data = parsed.data;
    let image: ImageChange = { kind: "keep" };
    if (mode === "foto" && foto) image = { kind: "set", ...foto };
    else if (mode === "avatar" && editing?.imagemId) image = { kind: "remove" };
    else if (mode === "foto" && removeFoto) image = { kind: "remove" };
    setSaving(true);
    try {
      const repo = getRepository();
      const write = { nome: data.nome, idade: data.idade, catalogo: data.catalogo, grupoId: data.grupoId, avatar: data.avatar ?? avatar };
      const p = editing ? await repo.updateProfile(editing.id, write, image) : await repo.createProfile(write, image);
      toast(editing ? "Paciente atualizado." : "Paciente cadastrado.");
      onDone(p);
    } catch (err) {
      setErrors({ geral: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  const describedBy = (k: keyof Errors, hint = false) => (errors[k] ? `perfil-${k}-error` : hint ? `perfil-${k}-hint` : undefined);

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field id="perfil-nome" label="Nome do paciente" required error={errors.nome} hint={`${nome.trim().length}/${NAME_MAX} caracteres`}>
        <input
          id="perfil-nome"
          className={inputClass}
          value={nome}
          maxLength={NAME_MAX + 20}
          autoComplete="off"
          onChange={(e) => setNome(e.target.value)}
          aria-invalid={!!errors.nome}
          aria-describedby={describedBy("nome", true)}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="perfil-idade" label="Idade (anos)" required error={errors.idade} hint={`Número inteiro de ${AGE_MIN} a ${AGE_MAX}.`}>
          <input
            id="perfil-idade"
            className={inputClass}
            inputMode="numeric"
            value={idade}
            onChange={(e) => setIdade(e.target.value)}
            aria-invalid={!!errors.idade}
            aria-describedby={describedBy("idade", true)}
          />
        </Field>
        <Field id="perfil-grupo" label="Grupo (opcional)">
          <select id="perfil-grupo" className={inputClass} value={grupoId} onChange={(e) => setGrupoId(e.target.value)}>
            <option value="">Sem grupo</option>
            {groups.data?.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <fieldset aria-describedby={describedBy("catalogo")}>
        <legend className="mb-1 text-sm font-semibold">
          Catálogo <span className="text-danger">*</span>
        </legend>
        <p className="mb-2 text-sm text-muted">Define o catálogo de itens usado nas sessões deste paciente.</p>
        <div className="grid grid-cols-2 gap-2">
          {(["f", "m"] as const).map((k, i) => (
            <label key={k} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 transition-all ${catalogo === k ? "border-brand bg-mint text-brand-strong" : "border-line-strong hover:border-brand/40"}`}>
              <input
                id={i === 0 ? "perfil-catalogo" : undefined}
                type="radio"
                name="catalogo"
                value={k}
                checked={catalogo === k}
                onChange={() => setCatalogo(k)}
                className="size-4 accent-[var(--color-brand)]"
              />
              {k === "f" ? "Feminino" : "Masculino"}
            </label>
          ))}
        </div>
        {errors.catalogo ? (
          <p id="perfil-catalogo-error" className="mt-1 text-sm font-medium text-danger">
            {errors.catalogo}
          </p>
        ) : null}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">
          Imagem <span className="text-danger">*</span>
        </legend>
        <div role="radiogroup" aria-label="Tipo de imagem" className="mb-3 grid grid-cols-2 gap-2">
          {(
            [
              ["avatar", "Avatar"],
              ["foto", "Foto"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={mode === k}
              onClick={() => setMode(k)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-all ${mode === k ? "border-brand bg-brand text-white" : "border-line-strong hover:border-brand/40"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === "avatar" ? (
          <div>
            <p className="mb-2 text-sm text-muted">Escolha um avatar abstrato, sem foto.</p>
            <div role="radiogroup" aria-label="Avatar" className="grid grid-cols-4 gap-2" id="perfil-avatar">
              {AVATARS.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  role="radio"
                  aria-checked={avatar === a.key}
                  aria-label={a.label}
                  onClick={() => setAvatar(a.key)}
                  className={`flex min-h-11 items-center justify-center rounded-full border-2 p-1 transition-all ${avatar === a.key ? "border-brand shadow-soft" : "border-transparent hover:border-line-strong"}`}
                >
                  <SyntheticAvatar avatar={a.key} size={52} />
                </button>
              ))}
            </div>
            {errors.avatar ? <p className="mt-1 text-sm font-medium text-danger">{errors.avatar}</p> : null}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="Prévia da foto processada" className="size-16 rounded-full object-cover" />
              ) : hasExistingPhoto && editing ? (
                <ProfileImage imagemId={editing.imagemId} avatar={editing.avatar} nome={editing.nome} size={64} />
              ) : (
                <div className="flex size-16 items-center justify-center rounded-full border border-dashed border-line-strong text-brand">
                  <ImagePlus aria-hidden className="size-6" />
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong px-4 text-sm font-semibold text-brand-strong hover:bg-mint focus-within:outline focus-within:outline-3 focus-within:outline-accent">
                  {processing ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <ImagePlus aria-hidden className="size-4" />}
                  {foto || hasExistingPhoto ? "Trocar foto" : "Escolher foto"}
                  <input
                    id="perfil-foto"
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(e) => onFile(e.target.files?.[0])}
                    aria-describedby="perfil-foto-hint"
                  />
                </label>
                {foto || hasExistingPhoto ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setFoto(null);
                      setRemoveFoto(true);
                    }}
                  >
                    <Trash2 aria-hidden className="size-4" /> Remover foto
                  </Button>
                ) : null}
              </div>
            </div>
            <p id="perfil-foto-hint" className="text-sm text-muted">
              JPG, PNG ou WebP até 25 MB. A imagem é corrigida, reduzida e recodificada neste navegador, sem metadados, e nunca é enviada. Ela não é analisada.
            </p>
            {processing ? <p role="status" className="text-sm text-muted">Processando imagem…</p> : null}
            {errors.foto ? (
              <p id="perfil-foto-error" role="alert" className="text-sm font-medium text-danger">
                {errors.foto}
              </p>
            ) : null}
          </div>
        )}
      </fieldset>

      {errors.geral ? (
        <p role="alert" className="rounded-lg bg-danger-bg p-3 text-sm text-danger">
          {errors.geral}
        </p>
      ) : null}

      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={saving || processing}>
          {saving ? "Salvando…" : editing ? "Salvar alterações" : "Cadastrar paciente"}
        </Button>
      </div>
    </form>
  );
}
