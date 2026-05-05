import { memo, useState } from 'react';
import type { DownloadedImage } from '../../types';
import { motion } from 'framer-motion';

interface ContactSheetCellProps {
  image: DownloadedImage;
  index: number;
  onClick: (index: number) => void;
}

export const ContactSheetCell = memo(function ContactSheetCell({
  image,
  index,
  onClick,
}: ContactSheetCellProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "100px" }}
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
        {/* Soft Skeleton */}
        {!loaded && (
          <div className="absolute inset-0 bg-dk-surface-hover animate-pulse aspect-[3/4]" />
        )}

        {/* LayoutID for shared element transition */}
        <motion.img
          layoutId={`image-${image.postId}-${image.index}`}
          src={image.blobUrl}
          alt={`Post ${image.postId} Frame ${image.index}`}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          className={`w-full h-auto object-cover transition-opacity duration-700 block ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Soft Inner Shadow (Doppelrand core) */}
        <div className="absolute inset-0 rounded-2xl shadow-[inset_0_0_0_1px_rgba(0,0,0,0.03)] pointer-events-none" />

        {/* Hover overlay - Soft White Wash */}
        <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-colors duration-500 z-10 pointer-events-none mix-blend-overlay" />
      </div>
    </motion.div>
  );
});
