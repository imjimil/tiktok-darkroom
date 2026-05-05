import { memo, useState } from 'react';
import type { DownloadedImage } from '../../types';
import { NegativeIndex } from '../common/NegativeIndex';
import { motion } from 'framer-motion';

interface ContactSheetCellProps {
  image: DownloadedImage;
  index: number;
  row: number;
  onClick: (index: number) => void;
  style: React.CSSProperties;
}

export const ContactSheetCell = memo(function ContactSheetCell({
  image,
  index,
  row,
  onClick,
  style,
}: ContactSheetCellProps) {
  const [loaded, setLoaded] = useState(false);

  return (
    <motion.div 
      style={style} 
      initial={{ opacity: 0, scale: 0.9 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, margin: "50px" }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <div
        className="relative w-full h-full bg-dk-surface rounded-xl overflow-hidden cursor-pointer group hover:ring-2 hover:ring-dk-red/40 hover:shadow-2xl transition-all duration-300 active:scale-[0.98]"
        onClick={() => onClick(index)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && onClick(index)}
      >
        {/* Skeleton */}
        {!loaded && (
          <div className="absolute inset-0 bg-dk-surface animate-pulse" />
        )}

        {/* LayoutID for shared element transition */}
        <motion.img
          layoutId={`image-${image.postId}-${image.index}`}
          src={image.blobUrl}
          alt={`${image.postId}-${image.index}`}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          className={`w-full h-full object-cover transition-opacity duration-500 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Inner shadow for physical edge */}
        <div className="absolute inset-0 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.05)] pointer-events-none rounded-xl" />

        {/* Negative index */}
        <div className="absolute bottom-1.5 left-2 z-20">
          <NegativeIndex index={index} row={row} />
        </div>

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-300 z-10 pointer-events-none" />
      </div>
    </motion.div>
  );
});
