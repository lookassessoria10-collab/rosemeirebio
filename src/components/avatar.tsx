"use client";

import { getRepository } from "@/data/client";
import { useLive, useObjectUrl } from "@/lib/use-live";

/** Avatares sintéticos abstratos (sem rosto), para evitar o uso de fotos reais. */
export const AVATARS: Array<{ key: string; label: string; bg: string; fg: string; accent: string; shape: string }> = [
  { key: "a1", label: "Anéis verdes", bg: "#e3f4ec", fg: "#0f5e4a", accent: "#7fcfab", shape: "rings" },
  { key: "a2", label: "Blocos âmbar", bg: "#fff1d6", fg: "#a45a07", accent: "#f0b44c", shape: "blocks" },
  { key: "a3", label: "Onda azul", bg: "#e5eefc", fg: "#2954a3", accent: "#8cb0ee", shape: "wave" },
  { key: "a4", label: "Pontos menta", bg: "#e8f6f1", fg: "#14745b", accent: "#9fdcc4", shape: "dots" },
  { key: "a5", label: "Arco grafite", bg: "#eceff1", fg: "#37474f", accent: "#9aa9b1", shape: "arc" },
  { key: "a6", label: "Grade lilás", bg: "#f1ecfa", fg: "#5b3d99", accent: "#bba7e6", shape: "grid" },
  { key: "a7", label: "Diagonais terracota", bg: "#fbebe5", fg: "#9a3d1c", accent: "#e8a58a", shape: "diag" },
  { key: "a8", label: "Pétalas oliva", bg: "#f0f3e2", fg: "#55611b", accent: "#bfcc7a", shape: "petal" },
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
    <svg viewBox="0 0 64 64" width={size} height={size} className={`shrink-0 rounded-lg ${className}`} aria-hidden>
      <rect width="64" height="64" fill={a.bg} />
      {shapes[a.shape]}
    </svg>
  );
}

/** Miniatura do perfil: foto processada (se houver) ou avatar sintético. */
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
      <img src={url} alt={`Imagem do perfil fictício ${nome}`} width={size} height={size} className={`shrink-0 rounded-lg object-cover ${className}`} style={{ width: size, height: size }} />
    );
  }
  if (imagemId && img.status === "loading") {
    return <div className={`shrink-0 animate-pulse rounded-lg bg-mint ${className}`} style={{ width: size, height: size }} aria-hidden />;
  }
  return <SyntheticAvatar avatar={avatar} size={size} className={className} />;
}
