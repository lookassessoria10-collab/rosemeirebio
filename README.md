# Bioressonância · Dra. Rose Meire Sousa

Sistema de atendimento com cadastro de pacientes, sessões temporizadas, histórico, comparação e relatórios em PDF, na identidade visual da Dra. Rose Meire Sousa (roxo, laranja-avermelhado e vinho, tipografia Montserrat). Os valores de cada sessão são gerados pelo programa, sem medição do corpo; o aviso aparece nas telas de sessão, resultado, comparação e em todas as páginas dos PDFs.

> Os valores são **simulados, gerados pelo programa**, sem medição do corpo e **sem finalidade diagnóstica ou terapêutica**. A foto, quando enviada, não é interpretada. Não use este produto com dados reais de pessoas.

Toda a interface está em português do Brasil. Os dados ficam só no navegador (IndexedDB). Não há login, conta, chave de API, IA, banco remoto nem analytics.

## Como rodar localmente

Requisitos: Node.js 20.9 ou mais recente (testado com o 24) e npm.

```powershell
npm install
```

```powershell
npm run dev
```

Abra http://localhost:3000. Para a versão de produção:

```powershell
npm run build
```

```powershell
npm run start
```

### Verificações

| Comando | O que faz |
| --- | --- |
| `npm run typecheck` | TypeScript estrito (`tsc --noEmit`) |
| `npm run lint` | ESLint (regras do Next.js e do React) |
| `npm test` | Testes unitários e de integração (Vitest + fake-indexeddb + extração de texto dos PDFs com pdf.js) |
| `npm run test:e2e` | Testes de navegador (Playwright). Gera o build antes: `npm run build` |
| `npm run catalog:check` | Confere o catálogo versionado com o inventário bruto e as contagens exigidas |
| `npm run verify` | typecheck + lint + testes + build |

Os testes de navegador usam o **Microsoft Edge** instalado (`channel: "msedge"`), sem baixar navegadores. Para usar o Chrome: `$env:PW_CHANNEL="chrome"; npm run test:e2e`. Em outro sistema, `npx playwright install chromium` e `PW_CHANNEL=chromium`.

## O que foi entregue

- **Painel** (`/`): três indicadores (perfis, sessões concluídas e data da última sessão), banner recolhível, abas de grupos com contagem (Todos, Sem grupo e cada grupo), busca que ignora caixa, espaços e acentos (“agata” encontra “Ágata”), filtro de catálogo, grade de 1 a 3 colunas ou lista (tabela no desktop, linhas compactas no celular), total global e filtrado, “Limpar filtros” e estados de carregamento, vazio, sem correspondência e erro com nova tentativa.
- **Link de entrada** compatível com `?q=&gender=&view=`. Os valores são validados, e `q` é lido e removido da barra. Novos termos de busca ficam só em memória. Voltar restaura filtros e rolagem.
- **Cadastro em modal** (512 px): nome de 1 a 120 caracteres após aparar espaços, idade inteira de 0 a 130, catálogo obrigatório, grupo opcional e **avatar sintético** (recomendado) ou foto. Uma foto tem o conteúdo validado, a orientação corrigida, as dimensões limitadas e o tamanho reduzido acima de 5 MB. É recodificada sem metadados e ganha miniatura, tudo no navegador. Na edição, a foto pode ser trocada, e as URLs temporárias são revogadas.
- **Grupos**: criar, renomear, mover e remover. Nomes vazios ou iguais após normalização são recusados. Remover um grupo desvincula os membros na mesma transação.
- **Exclusões confirmadas**: a de perfil nomeia o perfil, informa quantas sessões serão afetadas e apaga os dados associados e as imagens sem referência. A de sessão é uma ação separada.
- **Ficha** (`/perfis/[id]`): resumo, dois códigos demonstrativos, nova simulação com a contagem de sistemas e itens a gerar, histórico decrescente e acesso à comparação.
- **Simulação temporizada** de 60 s: barra de progresso, segundos restantes e cancelamento. O tempo é calculado pelo instante final, então a execução se recupera após recarga ou aba em segundo plano. Início duplicado é bloqueado (também por índice único no banco). A conclusão acontece uma única vez em transação, mesmo com duas abas abertas. Cancelar não gera resultado. Um erro de cota não exibe sucesso nem deixa sessão parcial, e mostra como exportar o backup e tentar de novo.
- **Resultado** (`/sessoes/[id]`): identificação do paciente, data, aviso, exportações e as abas Resumo, Sistemas (lista pesquisável com contagens e filtros de direção e intensidade), Histórico e Comparação. A barra é simétrica, com marcador limitado ao desenho e legenda.
- **Comparação** (`/comparar`): seletores A e B distintos, inversão, datas explícitas e união pelos IDs estáveis. Itens ausentes aparecem como “Sem valor” e não entram na diferença. Escalas diferentes aparecem como “Não comparável”. Há filtros de comuns, exclusivos, alterados e por sistema, além de impressão e PDF comparativo que identificam o filtro aplicado.
- **PDFs** (jsPDF com DejaVu Sans incorporada, carregados sob demanda): resumo, completo (índice navegável e marcadores) e comparativo. Formato A4, texto selecionável e acentuado, aviso e “Página X de Y” em todas as páginas, cabeçalho repetido, “(continuação)” em tabelas que atravessam páginas, linhas inteiras, cores legíveis em cinza, campos vazios omitidos, avatar opcional, prévia e nome de arquivo com data e código opaco.
- **Backup** (Configurações): JSON versionado com imagens. A restauração mostra uma prévia e valida tamanho, esquema, vínculos, versões, duplicidades e coerência das classificações. A importação é atômica, e conflitos são recusados sem sobrescrever nada.
- **Dados de exemplo** criados manualmente, com sementes próprias, marcados como `demo` e removíveis à parte.
- **Sobre**: contrato do produto, contadores de códigos demonstrativos (categorias “assinatura” e “sinal”), armazenamento, motor e catálogo.

## Arquitetura

```
src/
  config/brand.ts        Marca, cores, aviso e duração (arquivo único de personalização)
  catalog/               Catálogo versionado (catalogo.v1.json) com IDs estáveis
  domain/                Domínio puro: tipos, validação (Zod), texto, classificação,
                         motor demonstrativo, agregações, comparação, zonas da barra
  data/                  Persistência: Dexie (migrações), interface Repository,
                         adaptador LocalRepository, backup e demonstração
  media/                 Validação e processamento de imagens no navegador
  pdf/                   Diagramação (writer), relatórios de sessão e comparativo
  lib/                   Hooks de cliente (consulta reativa, marca, estado do painel, PDF sob demanda)
  components/            Interface (Radix Dialog/AlertDialog/Tabs, Lucide, Tailwind 4)
  app/                   Rotas do App Router
data/catalogo-bruto.json Inventário bruto preservado (idêntico ao catalogo.json da raiz)
scripts/catalog.ts       Importação única e conferência do catálogo
tests/unit/              Vitest
e2e/                     Playwright
```

### Decisões

- **Uma execução gera todos os sistemas aplicáveis.** O seletor de sistema só navega pelo resultado.
- **A sessão é imutável e congelada**: guarda o perfil, o catálogo, as faixas, a versão do motor, a semente e os itens com valor, direção, distância e classe. Editar o perfil só afeta as próximas sessões (corrige a falha observada na referência).
- **Motor substituível** (`GenerationStrategy`): mulberry32 semeado por execução, com um fluxo por item derivado de `(semente, id do item)`, independente de nome, foto, idade e datas. Os parâmetros de design por item são 55% dentro, 35% a 1–8 pontos, 8% a 9–20 e 2% a 21–40, com direção sorteada. São **arbitrários de interface**. Cenários de teste: tudo dentro, extremos e misto. O resultado é gravado uma vez: renderizar ou exportar nunca sorteia de novo.
- **Classificação** pelo valor armazenado, com distância zero dentro da faixa, `min − valor` abaixo e `valor − max` acima. Intervalos inválidos são rejeitados. Os desvios são ordenados pela distância normalizada pela largura da faixa, com desempate por ID.
- **Concorrência**: as execuções ativas têm índice único (`ativaKey`), e a sessão tem `runId` único. A conclusão roda em transação `rw` sobre execuções e sessões, o que garante uma única sessão por execução, também entre abas.
- **Sem leitura de IndexedDB no servidor**: as páginas são componentes de cliente e consultam o banco só após a montagem (`liveQuery`). O banco é aberto por um portão com estados de abertura e erro.
- **Catálogo**: os IDs opacos (`sis_…` e `itm_…`) foram atribuídos uma única vez pelo `npm run catalog:build`, que se recusa a rodar de novo. Correções editoriais mudam só o campo `nome`, e `nomeOriginal` preserva o inventário bruto.
- **Privacidade**: não há upload, analytics nem nomes na URL. A política de cabeçalhos desativa câmera, microfone e geolocalização.

### Migrações

`src/data/db.ts`: a v1 criou o esquema base. A v2 adicionou `exports`, `meta` e o índice `[perfilId+data]`, preencheu `demo: false` e registrou a versão do catálogo. Nunca edite uma versão existente: acrescente `db.version(n+1)`.

## Testes executados (5 de dezembro de 2026)

- `npm run typecheck`, `npm run lint`: sem erros.
- `npm test`: **48 testes aprovados**, entre eles:
  - idades 0 e 130 aceitas; 131, 12.5, 12,5, negativo e vazio recusados;
  - “agata” encontra “Ágata”;
  - limites 39, 40, 60 e 61 e fronteiras de classe;
  - exclusão de grupo, nomes duplicados e exclusão em cascata;
  - clique duplo, duas abas, cancelamento, recarga e cota excedida (sem sessão parcial, com nova tentativa);
  - identidade (ID e códigos) após editar e após reabrir o banco;
  - migração v1 → v2;
  - backup: restauração, conflitos, arquivos inválidos, vínculos quebrados, duplicidades e falha atômica;
  - **caso crítico**: sessão `f` com 252 itens, troca para `m` e sessão com 244; a primeira continua com 252; a comparação dá 262 pares (234 comuns, 18 só em A, 10 só em B); a inversão troca os exclusivos e o sinal da diferença;
  - **texto extraído dos PDFs**: aviso e “Página X de Y” em todas as páginas, 252 itens no PDF completo da primeira sessão, “(continuação)”, comentários de várias páginas, campos omitidos, “Sem valor” e filtro no comparativo.
- `npm run build`: aprovado.
- `npm run test:e2e`: **10 testes aprovados** no Edge, com relógio controlado (`page.clock`) e sem reduzir a duração de produção. Cobrem o fluxo completo com PDF, cancelamento, duas abas, cota, grupos, foto inválida e válida, backup, voltar restaurando filtros e larguras de 390, 768 e 1440 px.
- Verificação manual no navegador: link de entrada, dados de demonstração, **uma execução real de 60 s** até a conclusão, resultado, aba Sistemas e leitura no celular. Também foram renderizadas e inspecionadas páginas dos PDFs completo e comparativo.

## Limitações conhecidas

- Dados presos ao navegador e ao perfil do navegador. Limpar os dados do site apaga tudo. Não há sincronização.
- O funcionamento offline não foi testado e não é prometido.
- Não houve testes em aparelhos físicos nem em leitores de tela reais. A acessibilidade foi verificada por estrutura (rótulos, papéis, foco, Escape) e pelos testes automatizados.
- A conversão HEIC não é suportada (só JPG, PNG e WebP). O backup carrega as imagens inteiras em memória.
- A impressão do comparativo pela caixa do navegador depende do motor de impressão. O PDF comparativo é a saída recomendada.
- Os PDFs usam DejaVu Sans, não Montserrat, porque jsPDF exige TTF e a DejaVu cobre caracteres como α e γ.

## Personalização

- **Marca**: edite `src/config/brand.ts` (nome, subtítulo, prefixo de arquivos e cores de referência). As cores da interface estão em `src/app/globals.css` (`@theme`). Nome e subtítulo também podem ser trocados em Configurações.
- **Duração**: `simulation.duracaoMs` em `src/config/brand.ts` (padrão de 60 000 ms). As execuções em andamento mantêm a duração com que começaram.
- **Faixa e escala**: `simulation.faixa` e `simulation.escala`. São parâmetros de interface, não referências médicas.
- **Catálogo**: para corrigir um rótulo, edite `nome` em `src/catalog/catalogo.v1.json` sem tocar em `id` nem em `nomeOriginal`, e rode `npm run catalog:check`. Para um catálogo novo, crie um `catalogo.v2.json` com uma nova `version`, preserve os IDs existentes e acrescente IDs novos apenas para pares novos. As sessões antigas guardam seus próprios nomes e IDs.
- **Motor**: implemente `GenerationStrategy` em `src/domain/engine.ts` e troque `ENGINE`.

## Evolução para uso em equipe (não implementado)

Esta etapa **não** sincroniza dados e **não** está pronta para dados reais. O caminho sugerido:

1. **Autenticação**: Supabase Auth (e-mail com link mágico ou SSO), sessões curtas e MFA para administradores.
2. **Modelo multi-organização**: tabelas `organizations`, `memberships (user_id, org_id, role)` e `org_id NOT NULL` em `profiles`, `groups`, `sessions`, `images`, `annotations` e `exports`.
3. **RLS em Postgres** em todas as tabelas, por exemplo `using (org_id in (select org_id from memberships where user_id = auth.uid()))`, com políticas separadas para leitura e escrita por papel. **Testar entre duas clínicas**: suíte automatizada com dois usuários de organizações diferentes que tentam ler, alterar e apagar registros um do outro. Todas as tentativas devem falhar, inclusive por ID direto e via Storage.
4. **Armazenamento privado**: bucket privado com caminho `org_id/…` e política RLS no Storage. As imagens são servidas por **links temporários** (`createSignedUrl`, poucos minutos), nunca públicos.
5. **Sessões imutáveis no servidor**: inserção por função `security definer` que valida a execução e grava em transação, com `unique(run_id)`. Bloquear `update` em `sessions` por política.
6. **Auditoria**: tabela `audit_log` só de inserção (quem, quando, ação, entidade e org), preenchida por gatilhos. Nada de nomes em URLs, logs ou telemetria.
7. **Retenção**: política por organização (por exemplo, apagar sessões após N meses), um job agendado para expurgo, exportação antes da exclusão e registro do expurgo na auditoria.
8. **Migração do modo local**: importar o backup JSON atual para a organização do usuário, com a mesma validação de prévia e conflitos.
9. **Revisão de privacidade e segurança** (LGPD, bases legais, DPA com fornecedores) antes de aceitar qualquer dado real.

A hospedagem na Vercel, por si só, não sincroniza o banco local: cada navegador continua com seus próprios dados até que essa etapa seja feita.

## Licenças de terceiros

Montserrat (SIL OFL, via Fontsource), DejaVu Sans (ver `public/fonts/LICENSE-DejaVu.txt`), Lucide (ISC), Radix UI (MIT), Dexie (Apache-2.0), jsPDF (MIT) e Zod (MIT).

## Identidade visual

- Marca, profissional (nome, registro e foto em `public/brand/`), cores e textos ficam em `src/config/brand.ts`; os tokens de cor da interface ficam em `src/app/globals.css` (`@theme`).
- Paleta: roxo `#4e3a87`, laranja-avermelhado `#c8432b`, vinho `#6b1f45`, lilás `#f1edf8`. Tipografia Montserrat em pesos leve e black, como nas peças da marca.
- A marca facetada (`src/components/brand-mark.tsx`) é desenhada em SVG; nos PDFs, uma versão simplificada aparece no cabeçalho em degradê.
- O nome interno do banco (`estudio-simulacoes`) e o formato de backup foram mantidos para não perder dados já gravados.
