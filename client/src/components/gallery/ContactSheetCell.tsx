import { memo, useEffect, useState } from 'react';
import type { DownloadedImage, LinkSource } from '../../types';
import { motion } from 'framer-motion';
import { BookmarkSimple, Heart, MagnifyingGlass } from '@phosphor-icons/react';
import { getImageUrl } from '../../services/imageCache';

interface ContactSheetCellProps {
  image: DownloadedImage;
  index: number;
  onClick: (index: number) => void;
}

const SOURCE_ICON = {
  favorites: BookmarkSimple,
  likes: Heart,
  creator: MagnifyingGlass,
} as const;

export const ContactSheetCell = memo(function ContactSheetCell({
  image,
  index,
  onClick,
}: ContactSheetCellProps) {
  const [src, setSrc] = useState<string | null>(image.blobUrl ?? null);
  const [loaded, setLoaded] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (image.blobUrl) {
      setSrc(image.blobUrl);
      return;
    }
    let cancelled = false;
    (async () => {
      const url = await getImageUrl(image.filename);
      if (cancelled) return;
      if (url) {
        setSrc(url);
      } else {
        setUnavailable(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [image.blobUrl, image.filename]);

  if (unavailable) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '100px' }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="w-full"
      >
        <div className="w-full aspect-[3/4] bg-dk-surface-hover rounded-2xl flex flex-col items-center justify-center px-4 text-center border border-black/5">
          <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">
            Archived to ZIP
          </p>
          <p className="font-body text-xs text-dk-silver-dim/80 leading-relaxed">
            Open the downloaded ZIP to view this frame.
          </p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '100px' }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      className="w-full h-full"
    >
      <div
        className="relative w-full bg-dk-surface overflow-hidden cursor-pointer group rounded-2xl shadow-[0_10px_20px_-10px_rgba(0,0,0,0.02)] hover:shadow-diffused hover:-translate-y-1 transition-all duration-700"
        onClick={() => onClick(index)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onClick(index)}
      >
        {!loaded && (
          <div className="absolute inset-0 bg-dk-surface-hover animate-pulse aspect-[3/4]" />
        )}

        {src && (
          <motion.img
            layoutId={`image-${image.postId}-${image.index}`}
            src={src}
            alt={`Post ${image.postId} Frame ${image.index}`}
            loading="lazy"
            onLoad={() => setLoaded(true)}
            className={`w-full h-auto object-cover transition-opacity duration-700 block ${
              loaded ? 'opacity-100' : 'opacity-0'
            }`}
          />
        )}

        <SourceBadge source={image.source} />

        <div className="absolute inset-0 rounded-2xl shadow-[inset_0_0_0_1px_rgba(0,0,0,0.03)] pointer-events-none" />
        <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors duration-500 z-10 pointer-events-none mix-blend-overlay" />
      </div>
    </motion.div>
  );
});

function SourceBadge({ source }: { source?: LinkSource }) {
  if (!source) return null;
  const Icon = SOURCE_ICON[source] ?? BookmarkSimple;
  return (
    <span
      className="absolute top-3 left-3 z-20 flex items-center justify-center w-7 h-7 rounded-full bg-white/85 backdrop-blur-sm border border-black/5 shadow-sm opacity-0 group-hover:opacity-100 transition-opacity duration-500"
      aria-label={source}
      title={source.charAt(0).toUpperCase() + source.slice(1)}
    >
      <Icon weight="light" className="w-3.5 h-3.5 text-dk-silver-dim" />
    </span>
  );
}
