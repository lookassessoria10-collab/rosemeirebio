"use client";

import { ChevronDown, ChevronUp } from "lucide-react";

/** Banner baixo com composição abstrata original (formas geométricas, sem alusão a escaneamento). */
export function HeroBanner({ collapsed, onToggle, title, subtitle }: { collapsed: boolean; onToggle: () => void; title: string; subtitle: string }) {
  return (
    <section aria-label="Apresentação" className="relative overflow-hidden rounded-lg border border-mint-strong bg-gradient-to-r from-[#0f5e4a] to-[#1d7a60] text-white">
      {!collapsed ? (
        <svg className="pointer-events-none absolute inset-y-0 right-0 h-full w-[62%] max-w-[560px]" viewBox="0 0 560 140" preserveAspectRatio="xMaxYMid slice" aria-hidden>
          <g opacity="0.9">
            <rect x="300" y="18" width="92" height="92" rx="14" fill="#c3e7d5" opacity="0.18" transform="rotate(12 346 64)" />
            <rect x="420" y="-20" width="120" height="120" rx="18" fill="#ffd58a" opacity="0.22" transform="rotate(-8 480 40)" />
            <path d="M210 130 C260 70 320 150 380 96 S500 60 560 110" fill="none" stroke="#c3e7d5" strokeWidth="3" opacity="0.6" />
            <path d="M240 140 C290 92 340 160 400 116 S510 88 560 128" fill="none" stroke="#ffd58a" strokeWidth="2" opacity="0.5" />
            {Array.from({ length: 6 }).map((_, i) => (
              <circle key={i} cx={260 + i * 48} cy={30 + (i % 2) * 14} r={4 + (i % 3)} fill="#e3f4ec" opacity={0.35 + (i % 3) * 0.15} />
            ))}
            <rect x="470" y="78" width="70" height="46" rx="10" fill="none" stroke="#e3f4ec" strokeWidth="2" opacity="0.45" />
          </g>
        </svg>
      ) : null}
      <div className={`relative flex items-start justify-between gap-4 ${collapsed ? "px-4 py-2.5" : "px-5 py-5 sm:px-6"}`}>
        <div className="max-w-[560px]">
          <p className={`font-display font-bold ${collapsed ? "text-[15px]" : "text-xl"}`}>{title}</p>
          {!collapsed ? <p className="mt-1 text-[15px] text-white/90">{subtitle}</p> : null}
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={!collapsed}
          className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg bg-white/12 px-3 text-sm font-semibold hover:bg-white/20"
        >
          {collapsed ? <ChevronDown aria-hidden className="size-4" /> : <ChevronUp aria-hidden className="size-4" />}
          {collapsed ? "Expandir" : "Recolher"}
        </button>
      </div>
    </section>
  );
}
