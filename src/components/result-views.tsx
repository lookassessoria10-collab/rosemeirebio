"use client";

import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { SessionSummary } from "@/domain/aggregate";
import { CLASS_LABEL, DIRECTION_LABEL } from "@/domain/classify";
import type { ClassKey, Direction, ResultItem, ResultSystem } from "@/domain/types";
import { markerPercent, zones } from "@/domain/zones";
import { Card, inputClass } from "./ui/states";

const ZONE_BG: Record<ClassKey, string> = {
  dentro: "bg-z-dentro",
  leve: "bg-z-leve",
  moderada: "bg-z-moderada",
  acentuada: "bg-z-acentuada",
};

/** Barra simétrica com marcador limitado ao desenho; o valor textual fica ao lado. */
export function ResultBar({ item }: { item: ResultItem }) {
  const span = item.escalaMax - item.escalaMin;
  return (
    <div className="relative h-3.5 w-full min-w-28" aria-hidden>
      <div className="absolute inset-0 flex overflow-hidden rounded-sm border border-[#333]">
        {zones(item).map((z, i) => (
          <div key={i} className={`${ZONE_BG[z.key]} border-r border-white last:border-r-0`} style={{ width: `${((z.to - z.from) / span) * 100}%` }} />
        ))}
      </div>
      <div className="absolute -top-1 bottom-[-4px] w-[3px] -translate-x-1/2 rounded bg-black" style={{ left: `${markerPercent(item.valor, item)}%` }} />
    </div>
  );
}

export function Legend() {
  const items: Array<[ClassKey, string]> = [
    ["dentro", "Centro: dentro da faixa"],
    ["leve", "Desvio leve (1–8 pontos)"],
    ["moderada", "Desvio moderado (9–20)"],
    ["acentuada", "Desvio acentuado (21+)"],
  ];
  return (
    <div className="rounded-2xl bg-canvas p-4 text-sm ring-1 ring-line/70">
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {items.map(([k, l]) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className={`inline-block h-3 w-5 rounded-sm border border-[#333] ${ZONE_BG[k]}`} aria-hidden /> {l}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-4 w-[3px] rounded bg-black" aria-hidden /> Marcador: pontos da sessão
        </li>
      </ul>
      <p className="mt-1 text-[13px] text-muted">
        Esquerda: abaixo da faixa · Direita: acima da faixa. Escala de 0 a 100 pontos gerados pelo programa. A faixa de referência (40–60) e as classes são parâmetros do programa, não referências médicas.
      </p>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-soft ring-1 ring-line/80">
      <p className="text-[13px] font-semibold text-muted">{label}</p>
      <p className="font-display text-2xl font-bold">{value}</p>
      {sub ? <p className="text-[13px] text-muted">{sub}</p> : null}
    </div>
  );
}

export function SummaryView({ sum, onOpenSystem }: { sum: SessionSummary; onOpenSystem: (id: string) => void }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Itens avaliados" value={String(sum.total)} sub={`${sum.totalSistemas} sistemas`} />
        <Stat label="Dentro da faixa" value={`${sum.pctDentro}%`} sub={`${sum.dentro} itens`} />
        <Stat label="Fora da faixa" value={`${sum.pctFora}%`} sub={`${sum.fora} itens`} />
        <Stat label="Abaixo · Acima" value={`${sum.abaixo} · ${sum.acima}`} sub="itens fora da faixa" />
      </div>
      <Card>
        <h3 className="mb-2 font-bold">Contagem por classe</h3>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(["dentro", "leve", "moderada", "acentuada"] as const).map((k) => (
            <li key={k} className="flex items-center gap-2 rounded-xl bg-canvas p-2.5">
              <span className={`inline-block h-3 w-5 rounded-sm border border-[#333] ${ZONE_BG[k]}`} aria-hidden />
              <span className="text-sm">{CLASS_LABEL[k]}</span>
              <strong className="ml-auto">{sum.porClasse[k]}</strong>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h3 className="mb-2 font-bold">Síntese factual</h3>
        <ul className="list-disc space-y-1 pl-5">
          {sum.frases.map((f, i) => (
            <li key={i}>{f}</li>
          ))}
        </ul>
        <p className="mt-2 text-[13px] text-muted">Frases montadas por regras locais de contagem. Não há interpretação, diagnóstico nem recomendação.</p>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-2 font-bold">Sistemas com mais itens fora da faixa</h3>
          {sum.topSistemasFora.length ? (
            <ol className="space-y-1">
              {sum.topSistemasFora.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <button type="button" className="min-h-11 text-left font-semibold text-brand underline-offset-2 hover:underline sm:min-h-0" onClick={() => onOpenSystem(s.id)}>
                    {s.nome}
                  </button>
                  <span className="ml-auto text-sm text-muted">
                    {s.fora} de {s.total} ({s.pctFora}%)
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted">Nenhum item ficou fora da faixa.</p>
          )}
        </Card>
        <Card>
          <h3 className="mb-2 font-bold">Cinco maiores distâncias</h3>
          {sum.maioresDistancias.length ? (
            <ol className="space-y-1 text-[15px]">
              {sum.maioresDistancias.map((h) => (
                <li key={h.id} className="flex gap-2">
                  <span className="min-w-0 flex-1">
                    <strong>{h.nome}</strong> <span className="text-sm text-muted">({h.sistemaNome})</span>
                  </span>
                  <span className="whitespace-nowrap text-sm">
                    {h.valor} pts · {DIRECTION_LABEL[h.direcao].toLowerCase()} · {h.distancia}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-muted">Sem distâncias: todos os itens estão dentro da faixa.</p>
          )}
        </Card>
      </div>
      <Card>
        <h3 className="mb-2 font-bold">Sistemas totalmente dentro da faixa ({sum.sistemasTotalmenteDentro.length})</h3>
        <p className="text-[15px]">{sum.sistemasTotalmenteDentro.length ? sum.sistemasTotalmenteDentro.map((s) => s.nome).join(" · ") : "Nenhum sistema ficou com todos os itens dentro da faixa."}</p>
      </Card>
      <Card className="overflow-x-auto">
        <h3 className="mb-2 font-bold">Resumo por sistema</h3>
        <table className="w-full min-w-[560px] text-left text-sm">
          <caption className="sr-only">Proporção de itens fora da faixa por sistema</caption>
          <thead className="bg-mint text-brand-strong">
            <tr>
              <th scope="col" className="px-2 py-2">Sistema</th>
              <th scope="col" className="px-2 py-2 text-right">Itens</th>
              <th scope="col" className="px-2 py-2 text-right">Abaixo</th>
              <th scope="col" className="px-2 py-2 text-right">Acima</th>
              <th scope="col" className="px-2 py-2 text-right">% fora</th>
              <th scope="col" className="px-2 py-2 text-right">Maior distância</th>
            </tr>
          </thead>
          <tbody>
            {sum.sistemas.map((s) => (
              <tr key={s.id} className="border-t border-line">
                <th scope="row" className="px-2 py-1.5 font-normal">
                  <button type="button" className="text-left font-semibold text-brand hover:underline" onClick={() => onOpenSystem(s.id)}>
                    {s.nome}
                  </button>
                </th>
                <td className="px-2 py-1.5 text-right">{s.total}</td>
                <td className="px-2 py-1.5 text-right">{s.abaixo}</td>
                <td className="px-2 py-1.5 text-right">{s.acima}</td>
                <td className="px-2 py-1.5 text-right">{s.pctFora}%</td>
                <td className="px-2 py-1.5 text-right">{s.maiorDistancia}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

type DirFilter = "todas" | Direction;
type IntFilter = "todas" | Exclude<ClassKey, "dentro">;

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
      <span className="mr-1 self-center text-sm font-semibold text-muted">{label}:</span>
      {options.map(([k, l]) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          onClick={() => onChange(k)}
          className={`min-h-11 rounded-full px-3 text-sm font-semibold transition-all sm:min-h-8 ${value === k ? "bg-brand text-white" : "bg-surface ring-1 ring-line hover:bg-mint"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function SystemsView({ sistemas, selectedId, onSelect }: { sistemas: ResultSystem[]; selectedId: string; onSelect: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [dir, setDir] = useState<DirFilter>("todas");
  const [int, setInt] = useState<IntFilter>("todas");
  const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const visible = useMemo(() => sistemas.filter((s) => fold(s.nome).includes(fold(q.trim()))), [sistemas, q]);
  const sel = sistemas.find((s) => s.id === selectedId) ?? sistemas[0]!;
  const items = sel.itens.filter((it) => (dir === "todas" || it.direcao === dir) && (int === "todas" || it.classe === int));

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <div className="space-y-2">
        <label htmlFor="busca-sistema" className="block text-sm font-semibold">
          Buscar sistema
        </label>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input id="busca-sistema" type="search" className={`${inputClass} pl-9`} value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        </div>
        {/* Celular: seletor compacto */}
        <label htmlFor="seletor-sistema" className="sr-only">
          Sistema exibido
        </label>
        <select id="seletor-sistema" className={`${inputClass} lg:hidden`} value={sel.id} onChange={(e) => onSelect(e.target.value)}>
          {visible.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome} ({s.itens.length})
            </option>
          ))}
        </select>
        <nav aria-label="Sistemas da sessão" className="hidden max-h-[70vh] overflow-y-auto rounded-[22px] bg-surface p-1.5 shadow-soft ring-1 ring-line/80 lg:block">
          <ul>
            {visible.map((s) => {
              const fora = s.itens.filter((i) => i.direcao !== "dentro").length;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(s.id)}
                    aria-current={s.id === sel.id ? "true" : undefined}
                    className={`flex min-h-11 w-full items-center gap-2 border-b border-line px-3 py-2 text-left text-sm last:border-b-0 ${s.id === sel.id ? "bg-mint font-bold text-brand-strong" : "hover:bg-canvas"}`}
                  >
                    <span className="flex-1">{s.nome}</span>
                    <span className="whitespace-nowrap text-[13px] text-muted">
                      {s.itens.length} · {fora} fora
                    </span>
                  </button>
                </li>
              );
            })}
            {!visible.length ? <li className="p-3 text-sm text-muted">Nenhum sistema encontrado.</li> : null}
          </ul>
        </nav>
      </div>

      <section aria-labelledby="sistema-titulo" className="min-w-0 space-y-3">
        <div className="sticky top-14 z-10 -mx-1 bg-canvas/95 px-1 py-2 backdrop-blur">
          <h3 id="sistema-titulo" className="text-xl font-bold">
            {sel.nome} <span className="text-base font-semibold text-muted">({sel.itens.length} itens)</span>
          </h3>
        </div>
        <Legend />
        <div className="flex flex-col gap-2">
          <Segmented<DirFilter>
            label="Direção"
            value={dir}
            onChange={setDir}
            options={[
              ["todas", "Todas"],
              ["abaixo", "Abaixo"],
              ["dentro", "Dentro"],
              ["acima", "Acima"],
            ]}
          />
          <Segmented<IntFilter>
            label="Intensidade"
            value={int}
            onChange={setInt}
            options={[
              ["todas", "Todas"],
              ["leve", "Leve"],
              ["moderada", "Moderada"],
              ["acentuada", "Acentuada"],
            ]}
          />
        </div>
        <p className="text-sm text-muted" aria-live="polite">
          {items.length} de {sel.itens.length} itens exibidos.
        </p>
        <div className="hidden overflow-hidden rounded-[22px] bg-surface shadow-soft ring-1 ring-line/80 md:block">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Itens do sistema {sel.nome}</caption>
            <thead className="bg-mint text-brand-strong">
              <tr>
                <th scope="col" className="px-3 py-2">Item</th>
                <th scope="col" className="px-2 py-2 text-right">Pontos</th>
                <th scope="col" className="px-2 py-2 text-center">Faixa de referência</th>
                <th scope="col" className="px-2 py-2">Direção</th>
                <th scope="col" className="px-2 py-2 text-right">Distância</th>
                <th scope="col" className="px-2 py-2">Classificação</th>
                <th scope="col" className="w-40 px-3 py-2">Posição</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 font-semibold">{it.nome}</th>
                  <td className="px-2 py-2 text-right font-mono">{it.valor}</td>
                  <td className="px-2 py-2 text-center">{it.min}–{it.max}</td>
                  <td className="px-2 py-2">{DIRECTION_LABEL[it.direcao]}</td>
                  <td className="px-2 py-2 text-right">{it.distancia}</td>
                  <td className="px-2 py-2">{CLASS_LABEL[it.classe]}</td>
                  <td className="px-3 py-2"><ResultBar item={it} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="space-y-2 md:hidden">
          {items.map((it) => (
            <li key={it.id} className="rounded-2xl bg-surface p-3 shadow-soft ring-1 ring-line/80">
              <p className="font-semibold">{it.nome}</p>
              <p className="mt-0.5 text-sm">
                <strong>{it.valor} pts</strong> · faixa {it.min}–{it.max} · {DIRECTION_LABEL[it.direcao]} · distância {it.distancia}
              </p>
              <p className="text-sm text-muted">{CLASS_LABEL[it.classe]}</p>
              <div className="mt-2"><ResultBar item={it} /></div>
            </li>
          ))}
        </ul>
        {!items.length ? <p className="rounded-2xl border border-dashed border-line-strong p-4 text-center text-muted">Nenhum item corresponde aos filtros de direção e intensidade.</p> : null}
      </section>
    </div>
  );
}
