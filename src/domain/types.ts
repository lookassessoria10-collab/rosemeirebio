/** Tipos persistentes do domínio. Datas sempre em ISO 8601 UTC. */

export type CatalogKey = "f" | "m";
export type Direction = "abaixo" | "dentro" | "acima";
export type ClassKey = "dentro" | "leve" | "moderada" | "acentuada";
export type RunStatus = "pronta" | "em_andamento" | "concluida" | "cancelada" | "falha";
export type ScenarioKey = "padrao" | "dentro" | "extremos" | "misto";

export interface Profile {
  id: string;
  nome: string;
  idade: number;
  catalogo: CatalogKey;
  grupoId: string | null;
  imagemId: string | null;
  avatar: string | null;
  /** Código demonstrativo 1 (categoria “assinatura” da referência). Aleatório e estável. */
  codigoA: string;
  /** Código demonstrativo 2 (categoria “sinal” da referência). Aleatório e estável. */
  codigoB: string;
  criadoEm: string;
  atualizadoEm: string;
  demo?: boolean;
}

export interface Group {
  id: string;
  nome: string;
  /** Nome normalizado (sem acentos, caixa ou espaços extras). Único. */
  chave: string;
  criadoEm: string;
  demo?: boolean;
}

export interface ImageRecord {
  id: string;
  blob: Blob;
  miniatura: Blob;
  tipo: string;
  largura: number;
  altura: number;
  criadoEm: string;
}

export interface Range {
  min: number;
  max: number;
}

export interface CatalogItemSnapshot {
  id: string;
  nome: string;
}

export interface CatalogSystemSnapshot {
  id: string;
  nome: string;
  itens: CatalogItemSnapshot[];
}

export interface ProfileSnapshot {
  nome: string;
  idade: number;
  catalogo: CatalogKey;
  grupoNome: string | null;
  avatar: string | null;
  imagemId: string | null;
  codigoA: string;
  codigoB: string;
}

/** Configurações copiadas no início da execução. Não mudam até a conclusão. */
export interface RunConfig {
  catalogo: CatalogKey;
  catalogVersion: string;
  engineId: string;
  engineVersion: string;
  cenario: ScenarioKey;
  duracaoMs: number;
  faixa: Range;
  escala: Range;
  perfil: ProfileSnapshot;
  sistemas: CatalogSystemSnapshot[];
}

export interface Run {
  id: string;
  perfilId: string;
  inicio: string;
  vencimento: string;
  estado: RunStatus;
  semente: number;
  config: RunConfig;
  /** Igual a perfilId enquanto a execução está ativa; ausente caso contrário (índice único). */
  ativaKey?: string;
  erro?: string;
  sessaoId?: string;
  atualizadoEm: string;
}

export interface ResultItem {
  id: string;
  nome: string;
  min: number;
  max: number;
  escalaMin: number;
  escalaMax: number;
  valor: number;
  direcao: Direction;
  distancia: number;
  classe: ClassKey;
}

export interface ResultSystem {
  id: string;
  nome: string;
  itens: ResultItem[];
}

/** Sessão imutável. Nunca é alterada depois de gravada. */
export interface Session {
  id: string;
  runId: string;
  perfilId: string;
  codigo: string;
  inicio: string;
  data: string;
  perfil: ProfileSnapshot;
  catalogo: CatalogKey;
  catalogVersion: string;
  engineId: string;
  engineVersion: string;
  cenario: ScenarioKey;
  semente: number;
  imagemId: string | null;
  totalItens: number;
  sistemas: ResultSystem[];
  demo?: boolean;
}

export interface Annotation {
  sessaoId: string;
  comentarios: string;
  atualizadoEm: string;
}

export interface ExportRecord {
  id: string;
  sessaoId: string | null;
  tipo: "resumo" | "completo" | "comparativo";
  criadoEm: string;
  incluiuAvatar: boolean;
}

export interface Responsavel {
  nome: string;
  espaco: string;
  contato: string;
  endereco: string;
}

export interface Preferences {
  id: "prefs";
  marca: { nome: string; subtitulo: string };
  responsavel: Responsavel;
  incluirAvatar: boolean;
}
