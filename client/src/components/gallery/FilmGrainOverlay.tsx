// ──────────────────────────────────────────────
// TikTok Darkroom — Film Grain Overlay
// ──────────────────────────────────────────────

interface FilmGrainOverlayProps {
  opacity?: number;
  className?: string;
}

export function FilmGrainOverlay({ opacity = 0.05, className = '' }: FilmGrainOverlayProps) {
  return (
    <div
      className={`absolute inset-0 pointer-events-none z-10 ${className}`}
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noise'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noise)' opacity='0.5'/%3E%3C/svg%3E")`,
        backgroundSize: '128px 128px',
        mixBlendMode: 'overlay',
        opacity,
        animation: 'grain-shift 0.3s steps(3) infinite',
      }}
    />
  );
}
