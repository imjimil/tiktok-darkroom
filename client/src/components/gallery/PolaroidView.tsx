import { useCallback, useEffect, useState } from 'react';
import { useExtractionStore } from '../../stores/useExtractionStore';
import { useUIStore } from '../../stores/useUIStore';
import { motion, AnimatePresence } from 'framer-motion';
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react';
import { getImageUrl } from '../../services/imageCache';

export function PolaroidView() {
  const { downloaded } = useExtractionStore();
  const { selectedImageIndex, selectImage, setViewMode } = useUIStore();
  const [currentIndex, setCurrentIndex] = useState(selectedImageIndex ?? 0);
  const [direction, setDirection] = useState(0);
  const [src, setSrc] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const goTo = useCallback(
    (newIndex: number) => {
      const clamped = Math.max(0, Math.min(newIndex, downloaded.length - 1));
      setDirection(newIndex > currentIndex ? 1 : -1);
      setCurrentIndex(clamped);
      selectImage(clamped);
    },
    [currentIndex, downloaded.length, selectImage]
  );

  const goBack = useCallback(() => setViewMode('contact-sheet'), [setViewMode]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        goTo(currentIndex + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        goTo(currentIndex - 1);
      } else if (e.key === 'Escape') {
        goBack();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentIndex, goTo, goBack]);

  const currentImage = downloaded.length > 0 ? downloaded[currentIndex] : null;

  useEffect(() => {
    if (!currentImage) return;
    if (currentImage.blobUrl) {
      setSrc(currentImage.blobUrl);
      setUnavailable(false);
      return;
    }
    let cancelled = false;
    setSrc(null);
    setUnavailable(false);
    (async () => {
      const url = await getImageUrl(currentImage.filename);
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
  }, [currentImage]);

  if (downloaded.length === 0 || !currentImage) return null;

  const handleDragEnd = (_e: any, { offset, velocity }: any) => {
    const swipe = offset.x;
    if (swipe < -50 || velocity.x < -500) {
      goTo(currentIndex + 1);
    } else if (swipe > 50 || velocity.x > 500) {
      goTo(currentIndex - 1);
    }
  };

  const variants = {
    enter: (direction: number) => ({
      x: direction > 0 ? 300 : -300,
      opacity: 0,
      rotate: direction > 0 ? 2 : -2,
      scale: 0.95,
    }),
    center: {
      zIndex: 1,
      x: 0,
      opacity: 1,
      rotate: 0,
      scale: 1,
    },
    exit: (direction: number) => ({
      zIndex: 0,
      x: direction < 0 ? 300 : -300,
      opacity: 0,
      rotate: direction < 0 ? 2 : -2,
      scale: 0.95,
    }),
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-dk-bg/60 backdrop-blur-[32px] overflow-hidden"
    >
      {/* Elegant Top Bar */}
      <div className="absolute top-0 left-0 right-0 h-32 flex items-start justify-between p-8 md:p-12 z-40 pointer-events-none">
        <div className="flex flex-col">
          <span className="font-display italic text-5xl md:text-6xl text-dk-silver leading-none">
            {String(currentIndex + 1).padStart(3, '0')}
          </span>
          <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.3em] mt-2 ml-1">
            of {String(downloaded.length).padStart(3, '0')} total
          </span>
        </div>
        <button
          onClick={goBack}
          className="w-14 h-14 bg-white/80 backdrop-blur-md border border-black/5 shadow-diffused rounded-full flex items-center justify-center text-dk-silver hover:bg-white hover:scale-105 active:scale-95 transition-all duration-500 pointer-events-auto"
        >
          <X weight="light" className="w-6 h-6" />
        </button>
      </div>

      {/* Unconstrained Image Container */}
      <div className="relative w-full h-full flex items-center justify-center p-4 sm:p-24 z-20 perspective-1000">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={currentIndex}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 200, damping: 25 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.8}
            onDragEnd={handleDragEnd}
            className="absolute cursor-grab active:cursor-grabbing will-change-transform flex items-center justify-center w-full h-full max-h-[85vh] max-w-[90vw]"
          >
            {/* The layoutId links back to the ContactSheetCell */}
            <motion.div 
              layoutId={`image-${currentImage.postId}-${currentImage.index}`}
              className="relative shadow-diffused bg-white rounded-2xl md:rounded-[2rem] border border-black/5 overflow-hidden flex items-center justify-center min-w-[280px] min-h-[280px]"
            >
              {src && (
                <img
                  src={src}
                  alt={`Frame ${currentImage.index}`}
                  draggable={false}
                  className="max-w-full max-h-[85vh] w-auto h-auto object-contain select-none block"
                />
              )}
              {!src && !unavailable && (
                <div className="w-10 h-10 border-2 border-dk-accent border-t-transparent rounded-full animate-spin" />
              )}
              {unavailable && (
                <div className="px-12 py-16 text-center">
                  <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-3">Archived to ZIP</p>
                  <p className="font-body text-sm text-dk-silver-dim leading-relaxed max-w-xs">
                    This frame lives inside the ZIP file you downloaded. Open the ZIP to view it full-size.
                  </p>
                </div>
              )}
              {/* Soft Inner Shadow (Doppelrand core) */}
              <div className="absolute inset-0 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.02)] pointer-events-none rounded-2xl md:rounded-[2rem]" />
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Desktop Navigation Arrows */}
      <button
        onClick={() => goTo(currentIndex - 1)}
        disabled={currentIndex === 0}
        className="hidden md:flex absolute left-8 top-1/2 -translate-y-1/2 w-16 h-16 bg-white/50 backdrop-blur-md border border-black/5 shadow-diffused rounded-full items-center justify-center text-dk-silver hover:bg-white hover:scale-105 active:scale-95 disabled:opacity-0 transition-all duration-500 z-30"
      >
        <CaretLeft weight="light" className="w-8 h-8" />
      </button>
      <button
        onClick={() => goTo(currentIndex + 1)}
        disabled={currentIndex === downloaded.length - 1}
        className="hidden md:flex absolute right-8 top-1/2 -translate-y-1/2 w-16 h-16 bg-white/50 backdrop-blur-md border border-black/5 shadow-diffused rounded-full items-center justify-center text-dk-silver hover:bg-white hover:scale-105 active:scale-95 disabled:opacity-0 transition-all duration-500 z-30"
      >
        <CaretRight weight="light" className="w-8 h-8" />
      </button>

      {/* Soft Metadata Footer */}
      <div className="absolute bottom-0 left-0 right-0 p-8 md:p-12 flex justify-between items-end z-40 pointer-events-none">
        <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">
          POST ID: <br/> <span className="text-dk-silver">{currentImage.postId}</span>
        </span>
      </div>
    </motion.div>
  );
}
