"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { brand } from "@/config/brand";
import { BrandMark } from "./brand-mark";

/** Banner da marca: gradiente roxo → vinho → laranja, facetas geométricas e a profissional responsável. */
export function HeroBanner({ collapsed, onToggle, title, subtitle }: { collapsed: boolean; onToggle: () => void; title: string; subtitle: string }) {
  const p = brand.profissional;
  return (
    <section aria-label="Apresentação" className="bg-brand-gradient relative overflow-hidden rounded-[26px] text-white shadow-lift">
      {!collapsed ? (
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 800 220" preserveAspectRatio="xMidYMid slice" aria-hidden>
          <g opacity="0.16" fill="#fff">
            <polygon points="520,-20 640,40 560,130" />
            <polygon points="640,40 760,-10 720,120" opacity="0.6" />
            <polygon points="560,130 720,120 650,240" opacity="0.8" />
            <polygon points="430,220 560,130 520,260" opacity="0.5" />
          </g>
          <circle cx="760" cy="200" r="120" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="1.5" />
          <circle cx="760" cy="200" r="160" fill="none" stroke="#fff" strokeOpacity="0.08" strokeWidth="1.5" />
          <path d="M0 190 C120 150 220 210 340 175 S560 140 800 180" fill="none" stroke="#f7b552" strokeOpacity="0.45" strokeWidth="2" />
        </svg>
      ) : null}
      <div className={`relative flex justify-between gap-4 ${collapsed ? "items-center px-5 py-3" : "flex-col-reverse items-start px-6 py-6 sm:flex-row sm:items-center sm:px-8 sm:py-7"}`}>
        <div className="flex min-w-0 max-w-[620px] flex-1 items-start gap-4">
          {!collapsed ? (
            <span className="hidden rounded-2xl bg-white/95 p-2 shadow-soft sm:block">
              <BrandMark className="size-10" />
            </span>
          ) : null}
          <div className="min-w-0">
            <p className={`font-display ${collapsed ? "text-[15px] font-bold" : "text-[26px] font-light leading-tight sm:text-[30px]"}`}>
              {collapsed ? title : (
                <>
                  Cuidar de você <strong className="font-black">vai além</strong>
                </>
              )}
            </p>
            {!collapsed ? (
              <>
                <p className="mt-1 text-[13px] font-semibold uppercase tracking-[0.16em] text-white/80">{title}</p>
                <p className="mt-2 text-[15px] text-white/90">{subtitle}</p>
              </>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-4 self-end sm:self-auto">
          {!collapsed ? (
            <div className="hidden items-center gap-3 rounded-full bg-white/95 py-1.5 pl-1.5 pr-4 text-ink shadow-soft xl:flex">
              {/* eslint-disable-next-line @next/next/no-img-element -- imagem local estática */}
              <img src={p.foto} alt={`Foto de ${p.nome}`} width={44} height={44} className="size-11 rounded-full object-cover object-top" />
              <span className="leading-tight">
                <span className="block text-[13px] font-extrabold text-wine">{p.nome}</span>
                <span className="block text-[11.5px] text-muted">{p.registro}</span>
              </span>
            </div>
          ) : null}
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={!collapsed}
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-white/15 px-3.5 text-sm font-semibold backdrop-blur hover:bg-white/25"
          >
            {collapsed ? <ChevronDown aria-hidden className="size-4" /> : <ChevronUp aria-hidden className="size-4" />}
            {collapsed ? "Expandir" : "Recolher"}
          </button>
        </div>
      </div>
    </section>
  );
}
