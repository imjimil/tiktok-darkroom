// ──────────────────────────────────────────────
// TikTok Darkroom — Polaroid Card
// ──────────────────────────────────────────────

import { useMemo } from 'react';
import type { DownloadedImage } from '../../types';

interface PolaroidCardProps {
  image: DownloadedImage;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function PolaroidCard({ image, size = 'md', className = '' }: PolaroidCardProps) {
  // Randomize rotation on mount (-1deg to 1deg)
  const rotation = useMemo(() => -1 + Math.random() * 2, []);

  const sizes = {
    sm: { width: 176, imgHeight: 160 },
    md: { width: 264, imgHeight: 240 },
    lg: { width: 352, imgHeight: 320 },
  };

  const { width, imgHeight } = sizes[size];

  return (
    <div
      className={`paper-texture inline-block shadow-polaroid transition-darkroom hover:shadow-2xl ${className}`}
      style={{
        width: `${width}px`,
        padding: '10px 10px 40px 10px',
        transform: `rotate(${rotation}deg)`,
      }}
    >
      {/* Image area */}
      <div
        className="w-full bg-dk-bg overflow-hidden relative"
        style={{ height: `${imgHeight}px` }}
      >
        <img
          src={image.blobUrl}
          alt={`${image.postId}-${image.index}`}
          className="w-full h-full object-cover"
        />
      </div>

      {/* Bottom label area (heavy bottom margin) */}
      <div className="mt-3 px-1">
        <p
          className="text-[10px] text-dk-silver-dim/80 tracking-wider truncate"
          style={{ fontFamily: 'var(--dk-font-mono)' }}
        >
          {image.date ? formatDate(image.date) : 'NO DATE'}
        </p>
        <p
          className="text-[9px] text-dk-silver-dim/50 tracking-widest mt-0.5 truncate"
          style={{ fontFamily: 'var(--dk-font-mono)' }}
        >
          ID:{image.postId} — {String(image.index + 1).padStart(2, '0')}
        </p>
      </div>
    </div>
  );
}

function formatDate(dateStr: string): string {
  try {
    const d = new Date(dateStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return dateStr;
  }
}
