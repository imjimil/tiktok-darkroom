import { useCallback, useMemo, useState, useEffect, useRef } from 'react';
import { useExtractionStore } from '../../stores/useExtractionStore';
import { useUIStore } from '../../stores/useUIStore';
import { ContactSheetCell } from './ContactSheetCell';
import type { DownloadedImage } from '../../types';

function sortByDate(images: DownloadedImage[]): DownloadedImage[] {
  return images.slice().sort((a, b) => {
    const ta = parseDate(a.date);
    const tb = parseDate(b.date);
    if (ta !== tb) return tb - ta;
    if (a.postId !== b.postId) return a.postId < b.postId ? 1 : -1;
    return a.index - b.index;
  });
}

function parseDate(date: string): number {
  if (!date) return 0;
  const t = new Date(date.replace(' ', 'T')).getTime();
  return Number.isFinite(t) ? t : 0;
}

export function ContactSheet() {
  const { downloaded } = useExtractionStore();
  const { setViewMode, selectImage } = useUIStore();
  const [displayLimit, setDisplayLimit] = useState(50);
  const observerTarget = useRef<HTMLDivElement>(null);

  const handleClick = useCallback(
    (index: number) => {
      selectImage(index);
      setViewMode('polaroid');
    },
    [selectImage, setViewMode]
  );

  const images = useMemo(() => sortByDate(downloaded), [downloaded]);
  const displayedImages = images.slice(0, displayLimit);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && displayLimit < images.length) {
          setDisplayLimit((prev) => Math.min(prev + 50, images.length));
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => observer.disconnect();
  }, [displayLimit, images.length]);

  if (images.length === 0) return null;

  return (
    <div className="min-h-[100dvh] w-full relative bg-dk-bg px-4 py-6 md:p-16">
      {/* Header strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 md:mb-16 border-b border-black/5 pb-5 md:pb-8 gap-3 md:gap-4">
        <h2 className="font-display italic text-5xl md:text-7xl text-dk-silver leading-none">
          Archive
        </h2>
        <span className="self-start md:self-auto font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em] bg-black/5 px-3 py-1.5 md:px-4 md:py-2 rounded-full">
          {images.length} Frames Extracted
        </span>
      </div>

      {/* Elegant Masonry Grid */}
      <div className="columns-2 sm:columns-2 lg:columns-3 xl:columns-4 gap-3 sm:gap-6 md:gap-8 pb-32">
        {displayedImages.map((image, index) => (
          <div key={`${image.postId}-${image.index}`} className="break-inside-avoid mb-3 sm:mb-6 md:mb-8">
            <ContactSheetCell
              image={image}
              index={index}
              onClick={handleClick}
            />
          </div>
        ))}
      </div>

      {/* Loading trigger */}
      {displayLimit < images.length && (
        <div ref={observerTarget} className="h-32 w-full flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-dk-accent border-t-transparent rounded-full animate-spin" />
        </div>
      )}
    </div>
  );
}
