"use client";

import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getRepository } from "@/data/client";
import { CATALOG_LABEL } from "@/domain/catalog";
import { formatDate, formatDateTime } from "@/domain/format";
import { useLive } from "@/lib/use-live";
import { ProfileImage } from "./avatar";
import { useProfileDialog } from "./profile-dialog";
import { RunPanel } from "./run-panel";
import { SessionHistory } from "./session-history";
import { Button } from "./ui/button";
import { Confirm } from "./ui/dialog";
import { Card, Empty, ErrorState, Loading, inputClass } from "./ui/states";
import { useToast } from "./ui/toast";

export function ProfilePage({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const dialog = useProfileDialog();
  const data = useLive(async () => {
    const repo = getRepository();
    const profile = await repo.getProfile(id);
    if (!profile) return null;
    const [groups, sessoes] = await Promise.all([repo.listGroups(), repo.countSessions(id)]);
    return { profile, groups, sessoes };
  }, [id]);

  if (data.status === "loading") return <Loading label="Carregando perfil…" />;
  if (data.status === "error") return <ErrorState error={data.error} onRetry={data.retry} />;
  if (!data.data) {
    return (
      <Empty title="Perfil não encontrado" action={<Link className="font-semibold text-brand underline" href="/">Voltar aos perfis</Link>}>
        Ele pode ter sido excluído neste navegador.
      </Empty>
    );
  }
  const { profile: p, groups, sessoes } = data.data;
  const grupo = groups.find((g) => g.id === p.grupoId);

  return (
    <div className="space-y-5">
      <button type="button" onClick={() => router.back()} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand hover:bg-mint">
        <ArrowLeft aria-hidden className="size-4" /> Voltar
      </button>

      <Card>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <ProfileImage imagemId={p.imagemId} avatar={p.avatar} nome={p.nome} size={96} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-muted">Perfil fictício</p>
            <h1 className="break-words text-[29px] font-bold leading-tight">{p.nome}</h1>
            <dl className="mt-2 grid gap-x-6 gap-y-1 text-[15px] sm:grid-cols-2">
              <div className="flex gap-2"><dt className="text-muted">Idade:</dt><dd>{p.idade} {p.idade === 1 ? "ano" : "anos"}</dd></div>
              <div className="flex gap-2"><dt className="text-muted">Catálogo:</dt><dd>{CATALOG_LABEL[p.catalogo]}</dd></div>
              <div className="flex gap-2"><dt className="text-muted">Grupo:</dt><dd>{grupo?.nome ?? "Sem grupo"}</dd></div>
              <div className="flex gap-2"><dt className="text-muted">Cadastro:</dt><dd>{formatDate(p.criadoEm)}</dd></div>
              <div className="flex gap-2"><dt className="text-muted">Atualizado:</dt><dd>{formatDateTime(p.atualizadoEm)}</dd></div>
              <div className="flex gap-2"><dt className="text-muted">Sessões:</dt><dd>{sessoes === 0 ? "Nenhuma (somente cadastro)" : sessoes}</dd></div>
            </dl>
            <p className="mt-2 text-[13px] text-muted">
              Códigos demonstrativos: <span className="font-mono">{p.codigoA}</span> · <span className="font-mono">{p.codigoB}</span> — aleatórios, sem relação com a imagem ou com resultados. Não são assinaturas eletrônicas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:flex-col">
            <Button variant="secondary" onClick={() => dialog.openEdit(p)}>
              <Pencil aria-hidden className="size-4" /> Editar
            </Button>
            <Confirm
              trigger={
                <Button variant="secondary">
                  <Trash2 aria-hidden className="size-4 text-danger" /> Excluir
                </Button>
              }
              title={`Excluir o perfil “${p.nome}”?`}
              description={
                <p>
                  O perfil <strong>{p.nome}</strong> será excluído deste navegador junto com{" "}
                  <strong>
                    {sessoes} {sessoes === 1 ? "sessão" : "sessões"}
                  </strong>
                  , comentários e imagens sem outras referências. Esta ação não pode ser desfeita. Exporte um backup antes, se necessário.
                </p>
              }
              confirmLabel="Excluir perfil e sessões"
              onConfirm={async () => {
                const r = await getRepository().deleteProfile(p.id);
                toast(`Perfil excluído com ${r.sessoesRemovidas} sessão(ões).`);
                router.push("/");
              }}
            />
          </div>
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <label htmlFor="mover-grupo" className="mb-1 block text-sm font-semibold">
            Mover para grupo
          </label>
          <select
            id="mover-grupo"
            className={`${inputClass} sm:w-72`}
            value={p.grupoId ?? ""}
            onChange={async (e) => {
              await getRepository().moveProfile(p.id, e.target.value || null);
              toast("Grupo do perfil atualizado.");
            }}
          >
            <option value="">Sem grupo</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </select>
        </div>
      </Card>

      <RunPanel profile={p} />

      <section aria-labelledby="historico-titulo" className="space-y-3">
        <h2 id="historico-titulo" className="text-lg font-bold">
          Histórico de sessões
        </h2>
        <SessionHistory perfilId={p.id} />
      </section>
    </div>
  );
}
