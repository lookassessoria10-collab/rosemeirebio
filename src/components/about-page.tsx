"use client";

import { Cpu, Info, Library, LockKeyhole, Sparkles, Hash } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { catalog, CATALOG_VERSION } from "@/catalog";
import { DISCLAIMER, STORAGE_NOTICE, brand, simulation } from "@/config/brand";
import { getRepository } from "@/data/client";
import { catalogStats } from "@/domain/catalog";
import { DESIGN_DISTRIBUTION, ENGINE } from "@/domain/engine";
import { formatDateTime } from "@/domain/format";
import { useBrand } from "@/lib/brand";
import { useLive } from "@/lib/use-live";
import { Card, SimulationNotice } from "./ui/states";

function Section({ icon: Icon, title, id, children }: { icon: LucideIcon; title: string; id?: string; children: ReactNode }) {
  return (
    <Card>
      <h2 id={id} className="flex items-center gap-2.5 text-lg font-extrabold text-brand">
        <span className="flex size-9 items-center justify-center rounded-xl bg-mint text-brand">
          <Icon aria-hidden className="size-5" />
        </span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </Card>
  );
}

export function AboutPage() {
  const { nome } = useBrand();
  const stats = useLive(() => getRepository().stats(), []);
  const cs = catalogStats(catalog);
  const s = stats.data;
  const v = (n: number | undefined) => (n === undefined ? "—" : String(n));
  return (
    <div className="space-y-5">
      <h1 className="text-[32px] font-light leading-tight text-brand">
        Sobre o <strong className="font-black">{nome}</strong>
      </h1>
      <SimulationNotice />
      <Section icon={Info} title="O que é">
        <p>
          Sistema de atendimento de {brand.profissional.nome} para cadastro de pacientes, sessões temporizadas, histórico, comparação entre sessões e relatórios em PDF. Em cada sessão o programa gera pontos inteiros de 0 a 100 para cada item do catálogo escolhido e os compara com a faixa de referência de {simulation.faixa.min} a {simulation.faixa.max}.
        </p>
        <p className="mt-2 text-sm text-muted">
          {DISCLAIMER} A foto, quando enviada, não é interpretada. O sistema não faz medição, exame, prescrição nem afirmação de melhora.
        </p>
      </Section>

      <Section icon={Hash} title="Contadores">
        <p className="text-sm text-muted">
          Cada paciente recebe, ao ser cadastrado, dois códigos internos aleatórios e independentes, estáveis após edição e sem relação com a imagem ou com os resultados. Não são assinaturas eletrônicas.
        </p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3" data-testid="contadores-sobre">
          {[
            ["Pacientes cadastrados", v(s?.perfis)],
            ["Códigos internos (categoria assinatura)", v(s?.codigosA)],
            ["Códigos internos (categoria sinal)", v(s?.codigosB)],
            ["Sessões concluídas", v(s?.sessoes)],
            ["Grupos", v(s?.grupos)],
            ["Última sessão", s?.ultimaSessao ? formatDateTime(s.ultimaSessao) : "Nenhuma"],
          ].map(([l, val]) => (
            <div key={l} className="rounded-2xl bg-canvas p-3.5">
              <dt className="text-[13px] text-muted">{l}</dt>
              <dd className="font-display text-xl font-extrabold text-brand-strong">{val}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section icon={LockKeyhole} title="Armazenamento e privacidade" id="armazenamento">
        <ul className="list-disc space-y-1 pl-5">
          <li>{STORAGE_NOTICE}</li>
          <li>Não há login, conta, chave de API, IA, banco remoto nem sincronização.</li>
          <li>Fotos, resultados e comentários nunca são enviados a servidores. PDFs e backups são gerados no próprio navegador.</li>
          <li>Não há analytics. Termos de busca ficam apenas em memória e não entram na barra de endereço.</li>
          <li>O funcionamento sem conexão não foi testado e não é prometido.</li>
        </ul>
      </Section>

      <Section icon={Cpu} title="Motor de geração">
        <p>
          Estratégia <code className="font-mono">{ENGINE.id}</code> versão {ENGINE.version}. Gerador reproduzível com semente própria por sessão, independente de nome, foto, idade ou datas. Distribuição por item (parâmetros do programa):
        </p>
        <ul className="mt-2 list-disc pl-5">
          {DESIGN_DISTRIBUTION.map((d) => (
            <li key={d.classe}>
              {Math.round(d.p * 100)}% {d.classe === "dentro" ? "dentro da faixa" : `a ${d.dist[0]}–${d.dist[1]} pontos da faixa (direção sorteada)`}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted">
          Os resultados são gravados uma única vez. Abrir, exportar ou trocar de sistema nunca gera valores novos. Cenários alternativos: tudo dentro, extremos e misto.
        </p>
      </Section>

      <Section icon={Library} title="Catálogo">
        <p>
          Versão {CATALOG_VERSION}: {cs.sistemas} sistemas e {cs.pares} pares na união; {cs.comuns.sistemas} sistemas comuns com {cs.comuns.itens} itens; Feminino com {cs.f.sistemas} sistemas e {cs.f.itens} itens; Masculino com {cs.m.sistemas} sistemas e {cs.m.itens} itens. Identificadores estáveis por par, atribuídos uma única vez.
        </p>
      </Section>

      <Section icon={Sparkles} title="Créditos">
        <p className="text-sm">
          Fonte da interface: Montserrat (SIL Open Font License, servida localmente). Fonte dos PDFs: DejaVu Sans (licença livre, ver <code className="font-mono">public/fonts/LICENSE-DejaVu.txt</code>). Ícones: Lucide.
        </p>
      </Section>
    </div>
  );
}
