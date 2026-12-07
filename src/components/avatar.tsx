"use client";

import { getRepository } from "@/data/client";
import { useLive, useObjectUrl } from "@/lib/use-live";

/** Avatares abstratos (sem rosto) nas cores da identidade, para quem prefere não usar foto. */
export const AVATARS: Array<{ key: string; label: string; bg: string; fg: string; accent: string; shape: string }> = [
  { key: "a1", label: "Anéis violeta", bg: "#efeaf8", fg: "#4e3a87", accent: "#b7a6e0", shape: "rings" },
  { key: "a2", label: "Blocos laranja", bg: "#fdeee4", fg: "#c8432b", accent: "#f4a46a", shape: "blocks" },
  { key: "a3", label: "Onda vinho", bg: "#f6e8ef", fg: "#6b1f45", accent: "#d39ab7", shape: "wave" },
  { key: "a4", label: "Pontos ameixa", bg: "#f2ecf7", fg: "#5d3f8f", accent: "#c9b3e8", shape: "dots" },
  { key: "a5", label: "Arco coral", bg: "#fdf0ea", fg: "#a6341f", accent: "#f0a58f", shape: "arc" },
  { key: "a6", label: "Grade lilás", bg: "#f1ecfa", fg: "#3a2a6a", accent: "#bba7e6", shape: "grid" },
  { key: "a7", label: "Diagonais âmbar", bg: "#fef3e6", fg: "#b35a12", accent: "#f2b765", shape: "diag" },
  { key: "a8", label: "Pétalas rosé", bg: "#fbecf1", fg: "#8a2f63", accent: "#e7a9c4", shape: "petal" },
];

export function avatarDef(key: string | null | undefined) {
  return AVATARS.find((a) => a.key === key) ?? AVATARS[0]!;
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function initials(nome: string) {
  const parts = nome.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase() || "?";
}

export function SyntheticAvatar({ avatar, size = 48, className = "" }: { avatar: string | null; size?: number; className?: string }) {
  const a = avatarDef(avatar);
  const shapes: Record<string, React.ReactNode> = {
    rings: (
      <>
        <circle cx="32" cy="32" r="20" fill="none" stroke={a.accent} strokeWidth="6" />
        <circle cx="32" cy="32" r="9" fill={a.fg} />
      </>
    ),
    blocks: (
      <>
        <rect x="12" y="14" width="20" height="20" rx="3" fill={a.accent} />
        <rect x="28" y="28" width="24" height="22" rx="3" fill={a.fg} />
      </>
    ),
    wave: <path d="M4 40 Q18 22 32 36 T60 30 V64 H4Z" fill={a.fg} opacity="0.9" />,
    dots: (
      <>
        {[16, 32, 48].flatMap((x) => [16, 32, 48].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r={(x + y) % 32 === 0 ? 6 : 4} fill={(x + y) % 32 === 0 ? a.fg : a.accent} />))}
      </>
    ),
    arc: (
      <>
        <path d="M10 50 A22 22 0 0 1 54 50" fill="none" stroke={a.fg} strokeWidth="8" strokeLinecap="round" />
        <circle cx="32" cy="22" r="6" fill={a.accent} />
      </>
    ),
    grid: (
      <>
        {[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3].map((j) => <rect key={`${i}-${j}`} x={10 + i * 12} y={10 + j * 12} width="8" height="8" rx="1.5" fill={(i + j) % 3 === 0 ? a.fg : a.accent} />))}
      </>
    ),
    diag: (
      <>
        {[-16, 0, 16, 32].map((o) => (
          <path key={o} d={`M${o} 64 L${o + 32} 0`} stroke={o === 0 ? a.fg : a.accent} strokeWidth="7" />
        ))}
      </>
    ),
    petal: (
      <>
        {[0, 72, 144, 216, 288].map((r) => (
          <ellipse key={r} cx="32" cy="20" rx="7" ry="13" fill={r === 0 ? a.fg : a.accent} transform={`rotate(${r} 32 32)`} />
        ))}
      </>
    ),
  };
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={`shrink-0 rounded-full ${className}`} aria-hidden>
      <rect width="64" height="64" fill={a.bg} />
      {shapes[a.shape]}
    </svg>
  );
}

/** Miniatura do paciente: foto processada (se houver) ou avatar abstrato. */
export function ProfileImage({
  imagemId,
  avatar,
  nome,
  size = 56,
  className = "",
}: {
  imagemId: string | null;
  avatar: string | null;
  nome: string;
  size?: number;
  className?: string;
}) {
  const img = useLive(async () => (imagemId ? ((await getRepository().getImage(imagemId)) ?? null) : null), [imagemId]);
  const url = useObjectUrl(img.data?.miniatura);
  if (imagemId && url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt={`Foto de ${nome}`} width={size} height={size} className={`shrink-0 rounded-full object-cover ring-2 ring-white ${className}`} style={{ width: size, height: size }} />
    );
  }
  if (imagemId && img.status === "loading") {
    return <div className={`shrink-0 animate-pulse rounded-full bg-mint ${className}`} style={{ width: size, height: size }} aria-hidden />;
  }
  return <SyntheticAvatar avatar={avatar} size={size} className={className} />;
}
