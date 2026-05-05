import { useCallback, useEffect, useState } from 'react';
import { useExtractionStore } from '../../stores/useExtractionStore';
import { useUIStore } from '../../stores/useUIStore';
import { PolaroidCard } from './PolaroidCard';
import { motion, AnimatePresence } from 'framer-motion';
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react';

export function PolaroidView() {
  const { downloaded } = useExtractionStore();
  const { selectedImageIndex, selectImage, setViewMode } = useUIStore();
  const [currentIndex, setCurrentIndex] = useState(selectedImageIndex ?? 0);
  const [direction, setDirection] = useState(0);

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

  if (downloaded.length === 0) return null;
  const currentImage = downloaded[currentIndex];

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
      rotate: direction > 0 ? 5 : -5,
      scale: 0.9,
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
      rotate: direction < 0 ? 5 : -5,
      scale: 0.9,
    }),
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-dk-bg/95 backdrop-blur-xl overflow-hidden"
    >
      {/* Top Bar */}
      <div className="absolute top-0 left-0 right-0 h-16 flex items-center justify-between px-6 z-40">
        <div className="font-mono text-xs text-dk-silver-dim tracking-widest bg-dk-surface px-4 py-2 rounded-full border border-white/5 shadow-2xl">
          {currentIndex + 1} / {downloaded.length}
        </div>
        <button
          onClick={goBack}
          className="w-10 h-10 bg-dk-surface border border-white/5 rounded-full flex items-center justify-center text-dk-silver hover:bg-white/10 hover:text-white transition-colors active:scale-90"
        >
          <X weight="bold" />
        </button>
      </div>

      {/* Swipe Stack Container */}
      <div className="relative w-full max-w-sm aspect-[3/4] flex items-center justify-center z-20 perspective-1000">
        <AnimatePresence initial={false} custom={direction}>
          <motion.div
            key={currentIndex}
            custom={direction}
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.8}
            onDragEnd={handleDragEnd}
            className="absolute cursor-grab active:cursor-grabbing will-change-transform"
          >
            {/* The layoutId links back to the ContactSheetCell */}
            <motion.div layoutId={`image-${currentImage.postId}-${currentImage.index}`}>
              <PolaroidCard image={currentImage} size="lg" className="shadow-2xl" />
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Desktop Navigation Arrows */}
      <button
        onClick={() => goTo(currentIndex - 1)}
        disabled={currentIndex === 0}
        className="hidden md:flex absolute left-8 top-1/2 -translate-y-1/2 w-16 h-16 bg-dk-surface border border-white/5 rounded-full items-center justify-center text-dk-silver hover:scale-110 active:scale-95 disabled:opacity-20 disabled:hover:scale-100 transition-all z-30"
      >
        <CaretLeft weight="bold" className="w-8 h-8" />
      </button>
      <button
        onClick={() => goTo(currentIndex + 1)}
        disabled={currentIndex === downloaded.length - 1}
        className="hidden md:flex absolute right-8 top-1/2 -translate-y-1/2 w-16 h-16 bg-dk-surface border border-white/5 rounded-full items-center justify-center text-dk-silver hover:scale-110 active:scale-95 disabled:opacity-20 disabled:hover:scale-100 transition-all z-30"
      >
        <CaretRight weight="bold" className="w-8 h-8" />
      </button>
    </motion.div>
  );
}
