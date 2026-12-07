/** Marca facetada (estrela poligonal) nas cores da identidade: roxo, vinho, laranja. */
const PALETTE: [string, string][] = [
  ["#5a3f96", "#3a2a6a"],
  ["#8a2f63", "#6b1f45"],
  ["#d9562c", "#a6341f"],
  ["#f28a2e", "#d9562c"],
  ["#c8432b", "#8a2f63"],
  ["#6c4aa8", "#4e3a87"],
];

const N = 12;
const C = 16;
const pt = (r: number, a: number) => `${(C + r * Math.cos(a)).toFixed(2)},${(C + r * Math.sin(a)).toFixed(2)}`;

const FACETS = Array.from({ length: N }, (_, i) => {
  const step = (Math.PI * 2) / N;
  const a = i * step - Math.PI / 2;
  const [light, dark] = PALETTE[i % PALETTE.length]!;
  const tip = pt(15, a);
  const left = pt(8.2, a - step / 2);
  const right = pt(8.2, a + step / 2);
  const inner = pt(4.2, a);
  return { a: `${tip} ${left} ${inner}`, b: `${tip} ${inner} ${right}`, light, dark };
});

const CORE = Array.from({ length: N }, (_, i) => pt(8.2, ((Math.PI * 2) / N) * (i + 0.5) - Math.PI / 2)).join(" ");

export function BrandMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden>
      {FACETS.map((f, i) => (
        <g key={i}>
          <polygon points={f.a} fill={f.light} />
          <polygon points={f.b} fill={f.dark} />
        </g>
      ))}
      <polygon points={CORE} fill="#f39a3a" />
      <polygon points={`${pt(8.2, -Math.PI / 2 + Math.PI / 12)} ${pt(8.2, Math.PI / 2 + Math.PI / 12)} 16,16`} fill="#f7b552" opacity="0.8" />
      <polygon points={`16,16 ${pt(8.2, Math.PI / 4)} ${pt(8.2, Math.PI)}`} fill="#d9562c" opacity="0.55" />
    </svg>
  );
}
