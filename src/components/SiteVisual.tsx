// Drawn "site plan" graphic used as the picture for stories and projects.
// Deterministic from a seed string, so each record always gets the same plan. No remote images.
export function SiteVisual({ seed, label, sub }: { seed: string; label?: string; sub?: string }) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => ((h = (h * 1103515245 + 12345) >>> 0) / 4294967296);
  const blocks = Array.from({ length: 5 }, (_, i) => ({
    x: 150 + (i % 3) * 110 + rnd() * 20,
    y: 90 + Math.floor(i / 3) * 110 + rnd() * 16,
    w: 70 + rnd() * 40,
    d: 50 + rnd() * 30,
  }));
  const iso = (x: number, y: number) => `${x - y * 0.55},${y * 0.6 + x * 0.18}`;
  return (
    <svg viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label ? `Site plan graphic: ${label}` : 'Site plan graphic'}>
      <defs>
        <pattern id={`g-${seed.length}`} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="#1f3d66" strokeWidth="1" />
        </pattern>
        <linearGradient id="sv-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b1f3a" />
          <stop offset="1" stopColor="#12294a" />
        </linearGradient>
      </defs>
      <rect width="600" height="360" fill="url(#sv-sky)" />
      <rect width="600" height="360" fill={`url(#g-${seed.length})`} opacity="0.55" />
      {/* roads */}
      <path d="M-20 300 L640 180" stroke="#24466f" strokeWidth="26" />
      <path d="M-20 300 L640 180" stroke="#3a5f8f" strokeWidth="1.5" strokeDasharray="10 10" />
      {/* plot boundary */}
      <polygon points={[iso(260, 40), iso(640, 40), iso(640, 360), iso(260, 360)].join(' ')} fill="#0f8b7d" fillOpacity="0.10" stroke="#5fd3c3" strokeWidth="1.5" strokeDasharray="6 5" />
      {/* buildings: top face, side shadow, light edge */}
      {blocks.map((b, i) => {
        const hgt = 18 + (i % 3) * 10;
        const top = [iso(b.x + 120, b.y), iso(b.x + 120 + b.w, b.y), iso(b.x + 120 + b.w, b.y + b.d), iso(b.x + 120, b.y + b.d)]
          .map((p) => { const [x, y] = p.split(',').map(Number); return `${x},${y - hgt}`; }).join(' ');
        const [ax, ay] = iso(b.x + 120, b.y + b.d).split(',').map(Number);
        const [bx, by] = iso(b.x + 120 + b.w, b.y + b.d).split(',').map(Number);
        const [cx, cy] = iso(b.x + 120 + b.w, b.y).split(',').map(Number);
        return (
          <g key={i}>
            <polygon points={`${ax},${ay} ${bx},${by} ${bx},${by - hgt} ${ax},${ay - hgt}`} fill="#0a1a31" />
            <polygon points={`${bx},${by} ${cx},${cy} ${cx},${cy - hgt} ${bx},${by - hgt}`} fill="#143158" />
            <polygon points={top} fill={i === 0 ? '#5fd3c3' : '#8fb3df'} fillOpacity={i === 0 ? 0.9 : 0.75} stroke="#e6ecf4" strokeOpacity="0.6" strokeWidth="1" />
          </g>
        );
      })}
      {/* sports pitch */}
      {(() => {
        const pts = [iso(470, 250), iso(600, 250), iso(600, 330), iso(470, 330)].join(' ');
        return <polygon points={pts} fill="#1f7a4d" fillOpacity="0.55" stroke="#9fe0bf" strokeOpacity="0.5" />;
      })()}
      {label && (
        <g>
          <rect x="20" y="20" width={Math.min(560, 16 + label.length * 8.2)} height="30" rx="3" fill="#071528" fillOpacity="0.85" />
          <text x="30" y="40" fill="#ffffff" fontFamily="IBM Plex Sans, sans-serif" fontSize="14" fontWeight="600">{label}</text>
        </g>
      )}
      {sub && <text x="22" y="340" fill="#9fb0c8" fontFamily="IBM Plex Sans, sans-serif" fontSize="12">{sub}</text>}
    </svg>
  );
}
