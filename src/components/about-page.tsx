"use client";

import { catalog, CATALOG_VERSION } from "@/catalog";
import { DISCLAIMER, STORAGE_NOTICE, simulation } from "@/config/brand";
import { getRepository } from "@/data/client";
import { catalogStats } from "@/domain/catalog";
import { DESIGN_DISTRIBUTION, ENGINE } from "@/domain/engine";
import { formatDateTime } from "@/domain/format";
import { useBrand } from "@/lib/brand";
import { useLive } from "@/lib/use-live";
import { Card, SimulationNotice } from "./ui/states";

export function AboutPage() {
  const { nome } = useBrand();
  const stats = useLive(() => getRepository().stats(), []);
  const cs = catalogStats(catalog);
  const s = stats.data;
  const v = (n: number | undefined) => (n === undefined ? "—" : String(n));
  return (
    <div className="space-y-5">
      <h1 className="text-[29px] font-bold leading-tight">Sobre o {nome}</h1>
      <SimulationNotice />
      <Card>
        <h2 className="text-lg font-bold">O que é</h2>
        <p className="mt-1">
          Uma demonstração de software com perfis fictícios. Uma simulação temporizada sorteia pontos inteiros de 0 a 100 para cada item do catálogo escolhido e os compara com uma faixa ilustrativa de {simulation.faixa.min} a {simulation.faixa.max}. {DISCLAIMER} A foto, quando enviada, não é interpretada. Não há medição, exame, prescrição nem afirmação de melhora. O catálogo é apenas nomenclatura de interface.
        </p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Contadores</h2>
        <p className="mt-1 text-sm text-muted">
          Cada perfil recebe, ao ser cadastrado, dois códigos demonstrativos aleatórios e independentes, estáveis após edição e sem relação com a imagem ou com os resultados. Eles existem só por compatibilidade com as categorias “assinatura” e “sinal” de um produto de referência. Não são assinaturas eletrônicas, nem testes, nem sessões.
        </p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3" data-testid="contadores-sobre">
          {[
            ["Perfis cadastrados", v(s?.perfis)],
            ["Códigos demonstrativos (categoria assinatura)", v(s?.codigosA)],
            ["Códigos demonstrativos (categoria sinal)", v(s?.codigosB)],
            ["Sessões concluídas", v(s?.sessoes)],
            ["Grupos", v(s?.grupos)],
            ["Última sessão", s?.ultimaSessao ? formatDateTime(s.ultimaSessao) : "Nenhuma"],
          ].map(([l, val]) => (
            <div key={l} className="rounded-lg border border-line p-3">
              <dt className="text-sm text-muted">{l}</dt>
              <dd className="font-display text-xl font-bold">{val}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card>
        <h2 id="armazenamento" className="text-lg font-bold">Armazenamento e privacidade</h2>
        <ul className="mt-1 list-disc space-y-1 pl-5">
          <li>{STORAGE_NOTICE}</li>
          <li>Não há login, conta, chave de API, IA, banco remoto nem sincronização.</li>
          <li>Fotos, resultados e comentários nunca são enviados a servidores. PDFs e backups são gerados no próprio navegador.</li>
          <li>Não há analytics. Termos de busca ficam apenas em memória e não entram na barra de endereço.</li>
          <li>O funcionamento sem conexão não foi testado e não é prometido.</li>
        </ul>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Motor demonstrativo</h2>
        <p className="mt-1">
          Estratégia <code className="font-mono">{ENGINE.id}</code> versão {ENGINE.version}. Gerador reproduzível semeado por execução, independente de nome, foto, idade ou datas. Não reproduz nenhuma fórmula de outro produto. Distribuição de design por item (parâmetros arbitrários de interface):
        </p>
        <ul className="mt-2 list-disc pl-5">
          {DESIGN_DISTRIBUTION.map((d) => (
            <li key={d.classe}>
              {Math.round(d.p * 100)}% {d.classe === "dentro" ? "dentro da faixa" : `a ${d.dist[0]}–${d.dist[1]} pontos da faixa (direção sorteada)`}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-muted">
          Os resultados são gravados uma única vez. Renderizar, exportar ou trocar de sistema nunca sorteia de novo. Cenários de teste: tudo dentro, extremos e misto.
        </p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Catálogo</h2>
        <p className="mt-1">
          Versão {CATALOG_VERSION}: {cs.sistemas} sistemas e {cs.pares} pares na união; {cs.comuns.sistemas} sistemas comuns com {cs.comuns.itens} itens; Feminino com {cs.f.sistemas} sistemas e {cs.f.itens} itens; Masculino com {cs.m.sistemas} sistemas e {cs.m.itens} itens. Identificadores estáveis por par, atribuídos uma única vez.
        </p>
      </Card>

      <Card>
        <h2 className="text-lg font-bold">Créditos</h2>
        <p className="mt-1 text-sm">
          Fontes da interface: Manrope e DM Sans (SIL Open Font License, servidas localmente). Fonte dos PDFs: DejaVu Sans (licença livre, ver <code className="font-mono">public/fonts/LICENSE-DejaVu.txt</code>). Ícones: Lucide. Projeto independente, sem vínculo com outros produtos.
        </p>
      </Card>
    </div>
  );
}
