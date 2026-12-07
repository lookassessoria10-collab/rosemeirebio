# Construa um simulador de perfis, sessões e relatórios

Trabalhe como responsável pelo produto, interface, implementação e testes. Inspecione o repositório e respeite suas convenções. Se estiver vazio, inicialize a aplicação. Faça um plano curto e execute até obter software funcional. Entregue código, persistência, testes, documentação e instruções para rodar. Preserve alterações existentes. Não publique nem conecte serviços externos sem autorização.

Referência funcional https://pocket-patient-atlas.lovable.app/?q=&gender=all&view=grid

A especificação abaixo basta para trabalhar mesmo sem acesso ao site. Construa uma identidade própria, nome provisório Estúdio de Simulações, configurável em um único arquivo. Não reutilize logotipo, artes, autoria, textos promocionais, código ou serviços da referência. Toda a interface deve estar em português do Brasil.

## 1. Contrato do produto

É uma demonstração de software com perfis fictícios. Na entrada, na execução, em cada resultado e em todas as páginas exportadas, exiba em texto legível que os valores são simulados, gerados pelo programa, sem medição do corpo e sem finalidade diagnóstica ou terapêutica. Não interprete a foto. Não use Hz, linguagem de exame real, prescrição, risco clínico, diagnóstico ou afirmação de melhora. Use pontos simulados e intervalos ilustrativos. Não calcule saúde ou condição da pessoa. O catálogo final é apenas nomenclatura de interface. Nunca apresente os intervalos artificiais como referências médicas.

A referência cria códigos de assinatura e sinal ao cadastrar e conta essas categorias separadamente. Seu algoritmo é desconhecido. Para compatibilidade, crie dois identificadores aleatórios independentes por perfil, rotulados como códigos demonstrativos, estáveis após edição e sem relação com a imagem ou os resultados. Disponibilize esses contadores em Sobre. Na tela principal mostre perfis, sessões concluídas e data da última sessão. Não confunda códigos, assinaturas eletrônicas e testes.

## 2. Base técnica

Preferir Next.js App Router, TypeScript estrito, Tailwind, componentes acessíveis Radix ou shadcn, ícones Lucide, Zod, IndexedDB com Dexie, Vitest e Playwright. Adapte se o repositório já tiver opções equivalentes. Use jsPDF com fonte Unicode incorporada ou biblioteca que produza texto selecionável. Hospedagem futura na Vercel. O primeiro uso não deve exigir chave, conta, API de IA ou banco remoto.

Separe domínio puro, persistência, componentes e documentos. Não leia IndexedDB na renderização do servidor. Use uma interface de repositório com operações transacionais e adaptador local. Carregue bibliotecas de PDF sob demanda. Não faça upload de fotos, resultados ou comentários. Não use analytics que capturem esses dados. Inclua aviso permanente de armazenamento local sem login e explique perda ao limpar navegador, ausência de sincronização e acesso por quem usar o mesmo navegador. Não prometa funcionamento offline sem testar.

## 3. Design e navegação

Crie um aplicativo de trabalho. Abra diretamente no painel. Fundo quase branco, superfícies brancas, verde profundo nas ações, menta nas seleções e âmbar nos avisos. Use Manrope para texto e DM Sans nos títulos, ou equivalentes locais. Referência desktop com lateral de 236 px, conteúdo de cerca de 1024 px, título de 29 px, cantos de 8 px, espaços de 16 a 24 px e modal de 512 px. Melhore o corpo para 14 a 16 px. Banner baixo com composição abstrata original, que possa ser recolhido. Evite ilustrações que sugiram escaneamento real.

Menu com Perfis, Novo perfil, Configurações e Sobre. Topo com contexto e indicação de armazenamento. Três indicadores, busca, filtros e alternância grade ou lista. Grade de uma a três colunas. Em celular substitua lateral por menu e tabela por linhas compactas. Use foco visível, rótulos acessíveis, Escape, restauração de foco, contraste, alvos de toque de 44 px, movimento reduzido e texto junto de cores. Valide em 390, 768 e 1440 px. Implemente estados de abertura do banco, vazio inicial, sem correspondência, carregamento, erro com nova tentativa e sucesso.

Rotas sugeridas /, /perfis/[id], /sessoes/[id], /comparar e /configuracoes. Use IDs opacos. Voltar deve restaurar a rolagem e os filtros. A referência usa q, gender e view. Aceite o link de entrada com esses parâmetros, valide valores e remova q da barra após ler. Por padrão mantenha novos termos de busca em memória para evitar nomes no histórico da URL. Persistir apenas preferências não identificáveis.

## 4. Perfis e grupos

Modal com nome obrigatório de 1 a 120 caracteres após aparar espaços, idade inteira de 0 a 130, seleção obrigatória do catálogo feminino ou masculino, grupo opcional e foto ou avatar sintético. A referência exige imagem e aceita JPG/PNG. Na nova versão permita escolher avatar para evitar dados reais. Se houver upload, valide conteúdo decodificável, corrija orientação, reduza imagens acima de 5 MB, limite dimensões, remova metadados por recodificação e gere miniatura. Informe falha antes de salvar. Permita trocar foto na edição e revogue URLs temporárias.

Mostre miniatura, nome, idade, perfil, grupo, data e estado real do histórico. Diferencie cadastro sem sessão de sessão concluída. Busque por trecho ignorando caixa, espaços e acentos. Combine busca, gênero e grupo com lógica E. Mostre total global e filtrado. Ofereça limpar filtros. Ordene por atualização com desempate estável.

Um perfil pertence a zero ou um grupo. Abas Todos, Sem grupo e grupos com contagem. Criar, renomear, mover e remover. Rejeitar nomes vazios ou iguais após normalização. Remover grupo exige confirmação e desvincula seus membros na mesma transação. Excluir perfil exige confirmação nominal na mensagem, contagem das sessões afetadas e remoção de dados associados e fotos sem referências. Excluir sessão é ação distinta e confirmada.

## 5. Modelo persistente

Use UUIDs, datas UTC e apresentação local pt-BR. Crie migrações versionadas, índices por perfil, grupo e data e validação dos dados ao ler backups.

- Perfil com id, nome, idade, seleção de catálogo, grupo opcional, referência de imagem, dois códigos, criação e atualização.
- Grupo com id, nome, chave normalizada única e criação.
- Imagem com id, blob processado, miniatura e tipo.
- Catálogo versionado com sistemas e itens. Atribua IDs estáveis uma única vez e persista no arquivo de catálogo. Não derive identidade da posição, do título editável ou de um nome de item isolado.
- Execução com id, perfil, início, vencimento, estado, semente e cópia das configurações no início. Limite a uma ativa por perfil.
- Sessão imutável com id da execução como chave única, data, perfil congelado, versão do catálogo e motor, lista persistida de sistemas, itens, limites, valor, direção e classe. Guarde a imagem histórica por referência imutável se usada. Mudanças futuras não devem alterar sessões anteriores.
- Preferências com marca, dados opcionais do responsável e escolhas visuais. Anotações e revisões de exportação separadas dos valores imutáveis. Não misture comentários de sessões distintas.

## 6. Motor demonstrativo e tempo

Na ficha exiba resumo, nova simulação, histórico decrescente e comparação. Antes da execução, informe quantos sistemas e itens serão gerados. O seletor visual serve para navegar no resultado. Uma única ação gera TODOS os sistemas aplicáveis. Não crie uma execução por sistema.

Use o JSON incluído ao final como fonte inicial. Valide 38 sistemas e 262 pares na união, 32 comuns com 234 itens, 35 e 252 para f, 35 e 244 para m. Permita escolher o catálogo independentemente de informações pessoais. Mantenha o conjunto selecionado no início até a conclusão.

Estados pronta, em andamento, concluída, cancelada e falha. Contagem padrão de 60 segundos com barra, segundos restantes e cancelar. Diga que é uma simulação temporizada. Calcule pelo instante final, recupere após recarga e retorno de aba em segundo plano. Bloqueie início duplicado. Ao vencer, finalize uma única vez em transação, inclusive em duas abas. Cancelar não cria resultado. Erro de cota não pode exibir sucesso nem sessão parcial. Mostre como exportar backup e tentar novamente.

Implemente uma estratégia substituível de geração fictícia. Use gerador reproduzível com semente por execução, independente de nome, foto, idade ou data de nascimento. Não afirme ter recuperado a fórmula do original. Para demonstração, use pontos inteiros de 0 a 100, faixa ilustrativa inclusiva de 40 a 60 e amostragem que cubra as classes. Exemplo de distribuição de design por item: 55% dentro, 35% distância de 1 a 8, 8% de 9 a 20 e 2% de 21 a 40. Fora da faixa, sorteie direção e distância dentro da classe. Documente que são parâmetros arbitrários de interface. Ofereça cenários de teste inteiramente dentro, extremos e mistos. Grave o resultado uma vez. Renderizar, exportar ou trocar sistema nunca sorteia novamente.

## 7. Leitura dos resultados

Página ampla com identificação fictícia, data, aviso, ações de exportação e abas Resumo, Sistemas, Histórico e Comparação. Na lateral ou seletor pesquisável liste sistemas com contagem. Mostre uma seção de cada vez, com item, pontos, intervalo ilustrativo, direção, distância e classificação textual. Barra horizontal simétrica com marcador, centro verde, laterais azul, amarela e vermelha. Limite o marcador no desenho sem truncar o valor textual. Adicione legenda e filtros de direção e intensidade.

Centralize agregações em funções puras compartilhadas pelo PDF. Distância é zero dentro da faixa, mínimo menos valor abaixo, valor menos máximo acima. Classifique pelo valor armazenado. Ao admitir intervalos variáveis no futuro, normalize por largura positiva antes de ordenar desvios. Rejeite intervalos inválidos. Mostre totais e percentuais, divisão abaixo e acima, contagem por classe, três sistemas com mais itens externos, proporção por sistema, sistemas totalmente internos e cinco maiores distâncias, com desempate por ID. Resumo por sistema inclui total, itens de cada lado e maior distância. Trate empates, vazio, ausência de externos e divisão por zero. Use frases factuais montadas por regras locais. Sem IA ou interpretações clínicas.

## 8. Histórico e comparação

Exiba data, hora, quantidade, abrir, exportar e excluir. Identifique sessões do mesmo minuto com segundos e código curto. Com duas ou mais sessões do mesmo perfil, habilite seletores A e B distintos, inversão, datas explícitas e impressão. Faça união por IDs estáveis. Para cada par, mostre sistema, item, limites de cada sessão, A, B, classes e diferença B menos A quando comparável. Para ausência mostre Sem valor e omita a diferença. Para escala incompatível indique Não comparável. Não trate ausência como zero. Permita filtrar comuns, exclusivos, alterados e sistema. Nunca conclua melhora ou piora. Preserve o histórico se o perfil mudar. Essa é uma correção deliberada de um problema observado na referência.

## 9. Exportações e portabilidade

Disponibilize PDF de resumo, PDF completo e comparativo imprimível. Campos opcionais de responsável, nome do espaço, contato, endereço e comentários. Não deixe linhas vazias para campos omitidos. Permita marca própria, prévia e escolha de incluir avatar. Nome do arquivo com data e código opaco.

Use A4, texto selecionável, acentos, numeração, aviso inequívoco em todas as páginas, resumo no início, índice por sistema na versão completa, cabeçalhos repetidos, gráficos legíveis também em cinza, legenda e continuação automática. Evite linhas partidas, títulos isolados, cortes e páginas vazias. Não fixe 43 páginas. O relatório completo sempre usa a sessão inteira, independentemente dos filtros. A impressão comparativa deve identificar eventual filtro. Teste valores longos, comentários multipágina e ausência de imagem.

Inclua backup local versionado com imagens e restauração por prévia. Avise que o arquivo contém dados da demonstração. Valide tamanho, esquema, vínculos, versões e duplicidades. Importe atomicamente, rejeitando conflitos sem sobrescrever silenciosamente. Falha não altera a base existente.

## 10. Execução e critérios obrigatórios

1. Implemente domínio, catálogo, persistência, testes unitários e migrações.
2. Construa painel, grupos e cadastro. Prossiga com temporizador, resultados e histórico.
3. Entregue comparação, PDFs, backup e restauração. Não deixe botões sem ação.
4. Execute verificação de tipos, lint, testes e build. Faça testes de navegador com relógio controlado e pelo menos uma verificação manual do fluxo. Corrija falhas e repita. Não reduza a duração de produção para facilitar testes.
5. Inclua testes para idade 0 e 130, rejeição de 131 e decimais, Ágata encontrada por agata, exclusão de grupo, arquivos inválidos, clique duplo, duas abas, cancelamento, recarga, cota excedida, limites 39/40/60/61, identidade após reabrir e restauração de backup.
6. Reproduza o caso crítico. Gere f com 252 itens. Altere para m e gere 244. A primeira sessão e seu PDF continuam com 252. Comparar deve listar 262, com 234 comuns, 18 só em A e 10 só em B. Inverter troca exclusivos e sinal da diferença. Teste comentários, paginação e aviso por extração do texto dos PDFs.
7. Inclua demonstração opcional com dados fictícios, acionada manualmente. Não misture sementes de teste com cadastros existentes. Entregue README com comandos, arquitetura, decisões, testes executados, limitações e instruções para personalizar marca, catálogo e duração.
8. Documente como evoluir para equipe usando Supabase Auth, Postgres, isolamento por organização, RLS testada entre duas clínicas, armazenamento privado, links temporários, auditoria e política de retenção. Não implemente sincronização automática nesta etapa. Não declare o produto pronto para dados reais.

## Catálogo inicial completo

Extraia o array abaixo para um arquivo JSON e transforme em catálogo versionado conforme especificado. Cada objeto informa sistema, perfis aplicáveis e nomes dos itens. Preserve o inventário bruto e permita correções editoriais sem alterar IDs. Se o arquivo catalogo.json também estiver na pasta, confira equivalência e importe uma única vez.

```json
[
  {
    "sistema": "Cardiovascular e Cerebrovascular",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Viscosidade do sangue",
      "Cristal de colesterol",
      "Gordura no sangue",
      "Resistência vascular",
      "Elasticidade vascular",
      "Demanda de sangue do miocárdio",
      "Volume de perfusão sanguínea do miocárdio",
      "Consumo de oxigênio do miocárdio",
      "Volume sistólico",
      "Impedância de ejeção do ventrículo esquerdo",
      "Potência efetiva de bombeamento do ventrículo esquerdo",
      "Elasticidade da artéria coronária",
      "Pressão de perfusão coronária",
      "Elasticidade dos vasos cerebrais",
      "Irrigação sanguínea do tecido cerebral"
    ]
  },
  {
    "sistema": "Função Gastrointestinal",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Coeficiente de secreção de pepsina",
      "Coeficiente de peristaltismo gástrico",
      "Coeficiente de absorção gástrica",
      "Coeficiente de peristaltismo do intestino delgado",
      "Coeficiente das funções de absorção do intestino delgado"
    ]
  },
  {
    "sistema": "Função do Intestino Grosso",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Coeficiente de peristaltismo do intestino grosso",
      "Coeficiente de absorção do cólon",
      "Coeficiente de bactérias intestinais",
      "Coeficiente de pressão intraluminal"
    ]
  },
  {
    "sistema": "Função Hepática",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Metabolismo de proteínas",
      "Função de desintoxicação",
      "Função de secreção biliar",
      "Teor de gordura no fígado",
      "Função de produção de energia"
    ]
  },
  {
    "sistema": "Função da Vesícula Biliar",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Globulina sérica (A/G)",
      "Bilirrubina total (BT)",
      "Bilirrubina direta (BD)",
      "Fosfatase alcalina (ALP)",
      "Ácido biliar total do soro sanguíneo (TBA)"
    ]
  },
  {
    "sistema": "Função Pancreática",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Insulina",
      "Glucagon",
      "polipeptídeo pancreático (PP)"
    ]
  },
  {
    "sistema": "Função Renal",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Índice de urobilinogênio",
      "Índice de ácido úrico",
      "Índice de proteinúria",
      "Nitrogênio uréico"
    ]
  },
  {
    "sistema": "Função Pulmonar",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Capacidade vital (CV)",
      "Capacidade pulmonar total (CPT)",
      "Teor de oxigênio arterial (PaCO2)",
      "Resistência das vias aéreas RAM"
    ]
  },
  {
    "sistema": "Nervos Cerebrais",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Irrigação sanguínea do tecido cerebral",
      "Arteriosclerose cerebral",
      "Estado funcional dos nervos cranianos",
      "Índice emocional",
      "Índice de memória (ZS)"
    ]
  },
  {
    "sistema": "Densidade Mineral Óssea",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Coeficiente de osteoclastos",
      "Grau de osteoporose",
      "Densidade mineral óssea",
      "Perda de cálcio",
      "Grau de hiperplasia óssea"
    ]
  },
  {
    "sistema": "Doença Óssea Reumatoide",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Coeficiente de osteoporose",
      "Coeficiente de reumatismo",
      "Calcificação coluna cervical",
      "Calcificação coluna lombar",
      "Coeficiente de hiperplasia óssea"
    ]
  },
  {
    "sistema": "Índice de Crescimento Ósseo",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Fosfatase alcalina óssea",
      "Osteocalcina",
      "Consolidação dos ossos longos",
      "Consolidação da cartilagem dos ossos curtos",
      "Linha epifisária"
    ]
  },
  {
    "sistema": "Glicemia",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Coeficiente de glicose no sangue",
      "Coeficiente de glicose na urina",
      "Coeficiente de secreção de insulina"
    ]
  },
  {
    "sistema": "Oligoelementos",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Cálcio",
      "Ferro",
      "Zinco",
      "Selênio",
      "Fósforo",
      "Potássio",
      "Magnésio",
      "Cobre",
      "Cobalto",
      "Manganês",
      "Iodo",
      "Níquel",
      "Flúor",
      "Molibdênio",
      "Vanádio",
      "Estanho",
      "Silício",
      "Estrôncio",
      "Boro"
    ]
  },
  {
    "sistema": "Vitaminas",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Vitamina A",
      "Vitamina B1",
      "Vitamina B2",
      "Vitamina B3",
      "Vitamina B6",
      "Vitamina B12",
      "Vitamina C",
      "Vitamina D3",
      "Vitamina E",
      "Vitamina K"
    ]
  },
  {
    "sistema": "Aminoácidos",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Lisina",
      "Triptofano",
      "Fenilalanina",
      "Metionina",
      "Treonina",
      "Isoleucina",
      "Leucina",
      "Valina",
      "Histidina",
      "Arginina"
    ]
  },
  {
    "sistema": "Coenzimas",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Nicotinamida",
      "Biotina",
      "Ácido pantotênico",
      "Ácido fólico",
      "Coenzima Q10",
      "Glutationa"
    ]
  },
  {
    "sistema": "Ácidos Graxos",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Ácido linoleico",
      "Ácido α-linolênico",
      "Ácido γ-linolênico",
      "Ácido araquidônico"
    ]
  },
  {
    "sistema": "Sistema Endócrino",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Índice de secreção da tireoide",
      "Índice de secreção do paratormônio",
      "Índice das glândulas suprarrenais",
      "Índice de secreção da hipófise",
      "Índice de secreção da pineal",
      "Índice de secreção do timo",
      "Índice de secreção glandular"
    ]
  },
  {
    "sistema": "Sistema Imunológico",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Índice dos linfonodos",
      "Índice imune das amígdalas",
      "Índice da medula óssea",
      "Índice do baço",
      "Índice do timo",
      "Índice de imunoglobulinas",
      "Índice imune das mucosas",
      "Índice de imunidade do trato respiratório",
      "Índice de imunidade gastrointestinal"
    ]
  },
  {
    "sistema": "Tireoide",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Tiroxina livre (T4L)",
      "Tireoglobulina",
      "Os anticorpos anti- tireoglobulina",
      "Triiodotironina (T3)"
    ]
  },
  {
    "sistema": "Toxinas",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Bebidas estimulantes",
      "Tabaco / nicotina",
      "Radiação eletromagnética",
      "Resíduos tóxicos de pesticida"
    ]
  },
  {
    "sistema": "Metais Pesados",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Chumbo",
      "Mercúrio",
      "Cádmio",
      "Cromo",
      "Arsênio",
      "Antimônio",
      "Tálio",
      "Alumínio"
    ]
  },
  {
    "sistema": "Alergias",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Índice de alergia a medicamentos",
      "Índice de alergia a álcool",
      "Índice de alergia a pólen",
      "Índice de alergia a injeções",
      "Índice de alergia a tinta",
      "Índice de alergia a poeira",
      "Índice de alergia a fumaça",
      "Índice de alergia a tintura de cabelo",
      "Índice de alergia a frutos do mar",
      "Índice de alergia a leite",
      "fibra química",
      "Índice alergia de contato",
      "Alergia a acessorios de metal"
    ]
  },
  {
    "sistema": "Obesidade",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Coeficiente de metabolismo lipídico anormal",
      "Coeficiente de alteração do tecido adiposo marrom",
      "Coeficiente de hiperinsulinemia",
      "Coeficiente de alteração do núcleo hipotalâmico",
      "Coeficiente de triglicerídeos anormais"
    ]
  },
  {
    "sistema": "Pele",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Índice de colágeno da pele",
      "Índice de oleosidade da pele",
      "Índice de imunidade da pele",
      "Índice de hidratação da pele",
      "Perda de hidratação da pele",
      "Índice de elasticidade da pele",
      "Índice de melanina da pele",
      "Índice de queratinização da pele",
      "Índice dos radicais livres da pele",
      "Índice de dilatação dos vasos sanguÍneos da pele"
    ]
  },
  {
    "sistema": "Olhos",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Bolsas sob os olhos",
      "Rugas nos olhos (colágeno)",
      "Olheiras",
      "Flacidez",
      "Edema",
      "Atividade celular dos olhos",
      "Fadiga visual",
      "Obstrução linfática"
    ]
  },
  {
    "sistema": "Colágeno",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Olhos",
      "Dentes",
      "Cabelo e pele",
      "Sistema endócrino",
      "Sistema circulatório",
      "Sistema digestivo",
      "Sistema imunológico",
      "Sistema locomotor",
      "Tecido muscular",
      "Metabolismo de gorduras",
      "Sistema reprodutor",
      "Sistema nervoso",
      "Esqueleto",
      "Desintoxicação e metabolismo"
    ]
  },
  {
    "sistema": "Meridianos",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Meridiano do Pulmão (Tai Yin da mão)",
      "Meridiano do Intestino Grosso (Yang Ming da mão)",
      "Meridiano do Estômago (Yang Ming do pé)",
      "Meridiano do Baço-Pâncreas (Tai Yin do pé)",
      "Meridiano do Coração (Shao Yin da mão)",
      "Meridiano do Intestino Delgado (Tai Yang da mão)",
      "Meridiano da Bexiga (Tai Yang do pé)",
      "Meridiano do Rim (Shao Yin do pé)",
      "Meridiano do Pericárdio (Jue Yin da mão)",
      "Meridiano do Triplo Aquecedor (Shao Yang da mão)",
      "Meridiano da Vesícula Biliar (Shao Yang do pé)",
      "Meridiano do Fígado (Jue Yin do pé)",
      "Vaso Concepção (Ren Mai)",
      "Vaso Governador (Du Mai)",
      "Vaso Penetrador (Chong Mai)",
      "Vaso da Cintura (Dai Mai)"
    ]
  },
  {
    "sistema": "Pulso Coração e Cérebro",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Índice sistólico",
      "Volume sistólico (VS)",
      "Resistência periférica (RPT)",
      "Coeficiente K da onda de pulso",
      "Saturação de oxigênio cerebrovascular (Sa)",
      "Volume de oxigênio cerebrovascular (CaCO2)",
      "Pressão de oxigênio cerebrovascular (PaO2)"
    ]
  },
  {
    "sistema": "Lipídios do Sangue",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Viscosidade do sangue",
      "Colesterol total (CT)",
      "Triglicerídeos (TG)",
      "Gordura neutra (MB)",
      "Complexo imune circulante (CIC)",
      "Lipoproteína de alta densidade (HDL-C)",
      "Lipoproteína de baixa densidade (LDL-C)"
    ]
  },
  {
    "sistema": "Ginecologia",
    "perfis": [
      "f"
    ],
    "itens": [
      "Hormônio feminino",
      "Gonadotrofina",
      "Prolactina",
      "Progesterona",
      "Coeficiente de vaginite",
      "Coeficiente de doença inflamatória pélvica",
      "Coeficiente de cervicite",
      "Coeficiente de anexite",
      "Coeficiente de quistos nos ovarios"
    ]
  },
  {
    "sistema": "Mamas",
    "perfis": [
      "f"
    ],
    "itens": [
      "Coeficiente de hiperplasia mamária",
      "Coeficiente de mastite aguda",
      "Coeficiente de mastite crônica",
      "Coeficiente de desequilíbrio endócrino",
      "Coeficiente de fibroadenoma mamário"
    ]
  },
  {
    "sistema": "Ciclo Menstrual",
    "perfis": [
      "f"
    ],
    "itens": [
      "Hormônio beta",
      "Proteína reativa",
      "Fibrinogênio",
      "Velocidade de sedimentação"
    ]
  },
  {
    "sistema": "Avaliação Física Básica",
    "perfis": [
      "f",
      "m"
    ],
    "itens": [
      "Capacidade de reação fisica",
      "Capacidade cerebral",
      "Falta de água",
      "Hipóxia",
      "PH"
    ]
  },
  {
    "sistema": "Próstata",
    "perfis": [
      "m"
    ],
    "itens": [
      "Grau de hiperplasia da próstata",
      "Grau de calcificação da próstata",
      "Prostatite"
    ]
  },
  {
    "sistema": "Função Sexual Masculina",
    "perfis": [
      "m"
    ],
    "itens": [
      "Testosterona",
      "Gonadotrofinaa",
      "Transmissor da ereção"
    ]
  },
  {
    "sistema": "Esperma e Sêmen",
    "perfis": [
      "m"
    ],
    "itens": [
      "Volume de sêmen",
      "Tempo de liquefação",
      "Número de espermatozóides",
      "Taxa de motilidade do esperma"
    ]
  }
]
```
