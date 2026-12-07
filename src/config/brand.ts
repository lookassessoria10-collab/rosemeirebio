/**
 * Configuração única da marca e dos parâmetros de demonstração.
 * Altere este arquivo para personalizar nome, textos, cores e duração.
 * Preferências salvas em Configurações podem sobrescrever nome e subtítulo.
 */
export const brand = {
  nome: "Estúdio de Simulações",
  nomeCurto: "Estúdio",
  subtitulo: "Perfis fictícios, sessões simuladas e relatórios",
  /** Prefixo usado nos nomes de arquivos exportados. */
  prefixoArquivo: "estudio-simulacoes",
  cores: {
    primaria: "#0f5e4a",
    primariaEscura: "#0a4436",
    menta: "#e3f4ec",
    ambar: "#b45309",
    ambarFundo: "#fff7e6",
  },
} as const;

export const simulation = {
  /** Duração de produção da simulação temporizada (ms). Não reduzir para testes. */
  duracaoMs: 60_000,
  /** Escala de pontos simulados (inteiros, inclusiva). */
  escala: { min: 0, max: 100 },
  /** Faixa ilustrativa inclusiva. Parâmetro arbitrário de interface, não é referência médica. */
  faixa: { min: 40, max: 60 },
} as const;

/** Aviso obrigatório. Aparece em todas as telas de execução, resultados e páginas exportadas. */
export const DISCLAIMER =
  "Demonstração: valores simulados, gerados pelo programa, sem medição do corpo e sem finalidade diagnóstica ou terapêutica.";

export const DISCLAIMER_SHORT = "SIMULAÇÃO — valores fictícios gerados pelo programa";

export const STORAGE_NOTICE =
  "Os dados ficam apenas neste navegador, sem login e sem sincronização. Limpar os dados do navegador apaga tudo, e qualquer pessoa que use este mesmo navegador pode acessá-los. Exporte backups com frequência.";
