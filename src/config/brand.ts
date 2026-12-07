/**
 * Configuração única da marca e dos parâmetros da sessão.
 * Altere este arquivo para personalizar nome, profissional, textos, cores e duração.
 * Preferências salvas em Configurações podem sobrescrever nome e subtítulo.
 */
export const brand = {
  nome: "Bioressonância",
  nomeCurto: "Bioressonância",
  subtitulo: "Pacientes, sessões, histórico e relatórios em um só lugar",
  /** Prefixo usado nos nomes de arquivos exportados. */
  prefixoArquivo: "bioressonancia",
  profissional: {
    nome: "Dra. Rose Meire Sousa",
    registro: "Cirurgiã Dentista | CRO: 3331",
    foto: "/brand/dra-rose.jpg",
  },
  cores: {
    primaria: "#4e3a87",
    primariaEscura: "#3a2a6a",
    destaque: "#c8432b",
    vinho: "#6b1f45",
    lilas: "#f1edf8",
  },
} as const;

export const simulation = {
  /** Duração de produção da sessão temporizada (ms). Não reduzir para testes. */
  duracaoMs: 60_000,
  /** Escala de pontos (inteiros, inclusiva). */
  escala: { min: 0, max: 100 },
  /** Faixa de referência da interface (inclusiva). Parâmetro do programa, não é referência médica. */
  faixa: { min: 40, max: 60 },
} as const;

/**
 * Aviso obrigatório. Aparece nas telas de sessão, resultados, comparação e em todas as páginas exportadas.
 * Os pontos são sorteados pelo programa: nada é medido no corpo.
 */
export const DISCLAIMER =
  "Valores gerados pelo programa, sem medição do corpo e sem finalidade diagnóstica ou terapêutica. Não substitui avaliação clínica.";

export const DISCLAIMER_SHORT = "Valores gerados pelo programa · sem medição do corpo";

export const STORAGE_NOTICE =
  "Os dados ficam apenas neste navegador, sem login e sem sincronização. Limpar os dados do navegador apaga tudo, e qualquer pessoa que use este mesmo navegador pode acessá-los. Exporte backups com frequência.";
