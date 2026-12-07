/**
 * Dados de demonstração fictícios, criados apenas por ação manual em Configurações.
 * Usam sementes próprias (faixa 0xDE00xxxx), separadas das execuções reais,
 * e ficam marcados com `demo: true` para remoção isolada.
 */
import { simulation } from "@/config/brand";
import { CATALOG_VERSION, catalog } from "@/catalog";
import { selectSystems } from "@/domain/catalog";
import type { GenerationStrategy } from "@/domain/engine";
import { groupKey } from "@/domain/text";
import { newId, randomCode } from "@/domain/rng";
import type { CatalogKey, Group, Profile, ScenarioKey, Session } from "@/domain/types";

export const DEMO_GROUP_NAME = "Demonstração";
export const DEMO_SEED_BASE = 0xde000000;

const PEOPLE: Array<{ nome: string; idade: number; catalogo: CatalogKey; avatar: string; sessoes: ScenarioKey[] }> = [
  { nome: "Ágata Fictícia Moreira", idade: 34, catalogo: "f", avatar: "a3", sessoes: ["padrao", "misto"] },
  { nome: "Bruno Exemplo Tavares", idade: 52, catalogo: "m", avatar: "a5", sessoes: ["padrao"] },
  { nome: "Celina Demonstração Prado", idade: 0, catalogo: "f", avatar: "a1", sessoes: [] },
  { nome: "Davi Modelo Nogueira", idade: 130, catalogo: "m", avatar: "a7", sessoes: ["extremos", "dentro"] },
];

export function buildDemoData(engine: GenerationStrategy) {
  const base = Date.now() - 3 * 24 * 3600 * 1000;
  const group: Group = { id: newId(), nome: DEMO_GROUP_NAME, chave: groupKey(DEMO_GROUP_NAME), criadoEm: new Date(base).toISOString(), demo: true };
  const profiles: Profile[] = [];
  const sessions: Session[] = [];
  let seedIndex = 1;
  PEOPLE.forEach((p, i) => {
    const created = new Date(base + i * 3600 * 1000).toISOString();
    const profile: Profile = {
      id: newId(),
      nome: p.nome,
      idade: p.idade,
      catalogo: p.catalogo,
      grupoId: group.id,
      imagemId: null,
      avatar: p.avatar,
      codigoA: `ASS-${randomCode(4)}-${randomCode(4)}`,
      codigoB: `SIN-${randomCode(4)}-${randomCode(4)}`,
      criadoEm: created,
      atualizadoEm: created,
      demo: true,
    };
    profiles.push(profile);
    p.sessoes.forEach((cenario, j) => {
      const inicio = new Date(base + i * 3600 * 1000 + (j + 1) * 24 * 3600 * 1000);
      const fim = new Date(inicio.getTime() + simulation.duracaoMs);
      const semente = (DEMO_SEED_BASE + seedIndex++) >>> 0;
      const sistemasCat = selectSystems(catalog, p.catalogo);
      const sistemas = engine.generate({ semente, cenario, faixa: { ...simulation.faixa }, escala: { ...simulation.escala }, sistemas: sistemasCat });
      sessions.push({
        id: newId(),
        runId: newId(),
        perfilId: profile.id,
        codigo: randomCode(6),
        inicio: inicio.toISOString(),
        data: fim.toISOString(),
        perfil: {
          nome: profile.nome,
          idade: profile.idade,
          catalogo: profile.catalogo,
          grupoNome: group.nome,
          avatar: profile.avatar,
          imagemId: null,
          codigoA: profile.codigoA,
          codigoB: profile.codigoB,
        },
        catalogo: p.catalogo,
        catalogVersion: CATALOG_VERSION,
        engineId: engine.id,
        engineVersion: engine.version,
        cenario,
        semente,
        imagemId: null,
        totalItens: sistemas.reduce((n, s) => n + s.itens.length, 0),
        sistemas,
        demo: true,
      });
    });
  });
  return { group, profiles, sessions };
}
