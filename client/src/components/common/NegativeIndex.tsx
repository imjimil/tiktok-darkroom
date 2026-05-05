// ──────────────────────────────────────────────
// TikTok Darkroom — Negative Index Label
// ──────────────────────────────────────────────

interface NegativeIndexProps {
  index: number;
  row?: number;
}

/** Generates film-strip style index labels like -01A-, -02B- */
export function NegativeIndex({ index, row = 0 }: NegativeIndexProps) {
  const num = String(index + 1).padStart(2, '0');
  const letter = String.fromCharCode(65 + (row % 26)); // A-Z

  return (
    <span className="negative-index opacity-60">
      -{num}{letter}-
    </span>
  );
}
