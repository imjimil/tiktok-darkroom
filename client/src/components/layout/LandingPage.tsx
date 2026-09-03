// ──────────────────────────────────────────────
// LandingPage
// ──────────────────────────────────────────────
// One-fold hero with an isolated kinetic film-strip (right column on desktop,
// faded full-bleed background on mobile), a scroll-revealed narrative below,
// and a sticky CTA that fades in once the user scrolls past the hero.

import { memo, useMemo, useState } from 'react';
import { motion, useScroll, useMotionValueEvent, type Variants } from 'framer-motion';
import {
  ArrowRight,
  ShieldCheck,
  DownloadSimple,
  ImagesSquare,
  CaretRight,
  Copy,
} from '@phosphor-icons/react';
import { useUIStore } from '../../stores/useUIStore';

export function LandingPage() {
  const setViewMode = useUIStore((s) => s.setViewMode);
  const [scrolled, setScrolled] = useState(false);

  const { scrollY } = useScroll();
  useMotionValueEvent(scrollY, 'change', (latest) => {
    setScrolled(latest > 240);
  });

  const enter = () => setViewMode('ingest');

  return (
    <div className="min-h-[100dvh] w-full bg-dk-bg relative overflow-x-hidden">
      <BackgroundGlow />
      <StickyHeader scrolled={scrolled} onEnter={enter} />
      <Hero onEnter={enter} />
      <NarrativeSection />
      <PrivacyStrip />
      <Footer />
    </div>
  );
}

// ── Hero ──────────────────────────────────────

function Hero({ onEnter }: { onEnter: () => void }) {
  return (
    <section className="min-h-[100dvh] w-full pt-16 md:pt-24 pb-12 md:pb-16 px-5 md:px-12 lg:px-16 flex items-center relative z-10">
      {/* Mobile-only background visual */}
      <div className="lg:hidden absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -right-12 top-16 w-[55vw] max-w-[260px] opacity-25">
          <FilmStripVisual orientation="vertical" itemHeight={150} />
        </div>
      </div>

      <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr] gap-10 lg:gap-12 items-center relative">
        <motion.div
          initial="hidden"
          animate="show"
          variants={heroContainer}
          className="flex flex-col items-start relative z-10"
        >
          <motion.div variants={heroItem} className="flex items-center gap-2 mb-5">
            <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] bg-white px-3 py-1.5 rounded-full border border-black/5">
              Local · 0 uploads
            </span>
            <span className="font-mono text-[9px] text-dk-silver-dim/70 uppercase tracking-[0.2em] hidden sm:inline">
              Darkroom v2
            </span>
          </motion.div>

          <motion.h2
            variants={heroItem}
            className="font-display italic text-[2.75rem] sm:text-6xl md:text-7xl text-dk-silver leading-[0.95] tracking-tight mb-5 md:mb-6"
          >
            Your TikTok archive,
            <br />
            developed locally.
          </motion.h2>

          <motion.p
            variants={heroItem}
            className="font-body text-base md:text-lg text-dk-silver-dim max-w-md md:max-w-lg leading-relaxed mb-7 md:mb-8"
          >
            Recover the slideshows you saved. Drop a new TikTok JSON next to the
            older one — we download only the difference.
          </motion.p>

          <motion.div variants={heroItem} className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <button
              onClick={onEnter}
              className="h-14 px-7 bg-dk-silver text-white rounded-full font-body text-sm md:text-base hover:bg-black transition-all duration-500 shadow-diffused flex items-center justify-center gap-3 group active:translate-y-[1px]"
            >
              Enter Darkroom
              <ArrowRight
                weight="bold"
                className="w-4 h-4 group-hover:translate-x-1 transition-transform"
              />
            </button>
            <a
              href="#how-it-works"
              className="h-14 px-6 text-dk-silver-dim hover:text-dk-silver rounded-full font-body text-sm hover:bg-black/5 transition-all duration-500 flex items-center justify-center gap-2"
            >
              How it works
            </a>
          </motion.div>

          <motion.p
            variants={heroItem}
            className="font-mono text-[9px] text-dk-silver-dim/70 uppercase tracking-[0.2em] mt-7 md:mt-8"
          >
            Free · No login · Open source
          </motion.p>
        </motion.div>

        {/* Desktop hero visual */}
        <div className="hidden lg:block">
          <FilmStripVisual orientation="vertical" itemHeight={188} />
        </div>
      </div>

      {/* Mobile scroll hint */}
      <motion.div
        className="lg:hidden absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none"
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6, type: 'spring', stiffness: 100, damping: 20 }}
      >
        <span className="font-mono text-[9px] text-dk-silver-dim/70 uppercase tracking-[0.2em]">Scroll</span>
        <motion.div
          animate={{ y: [0, 5, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          className="w-px h-5 bg-dk-silver-dim/30"
        />
      </motion.div>
    </section>
  );
}

// ── Sticky header ─────────────────────────────

function StickyHeader({ scrolled, onEnter }: { scrolled: boolean; onEnter: () => void }) {
  const setViewMode = useUIStore((s) => s.setViewMode);
  return (
    <header className="sticky top-0 z-30 w-full">
      <motion.div
        animate={{
          backgroundColor: scrolled ? 'rgba(248,247,243,0.88)' : 'rgba(248,247,243,0)',
          borderColor: scrolled ? 'rgba(0,0,0,0.05)' : 'rgba(0,0,0,0)',
        }}
        transition={{ duration: 0.3 }}
        className="backdrop-blur-md border-b"
      >
        <div className="max-w-7xl mx-auto w-full px-5 md:px-12 py-3.5 md:py-4 flex items-center justify-between">
          <button
            onClick={() => setViewMode('landing')}
            aria-label="Return to home"
            className="group focus:outline-none flex items-center gap-2"
          >
            <span className="font-display italic text-xl md:text-2xl text-dk-silver group-hover:opacity-70 transition-opacity">
              Darkroom
            </span>
          </button>

          <div className="flex items-center gap-3">
            <span className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-white rounded-full border border-black/5">
              <ShieldCheck weight="fill" className="text-dk-silver-dim w-3.5 h-3.5" />
              <span className="font-mono text-[9px] uppercase tracking-widest text-dk-silver-dim">Local</span>
            </span>

            <motion.button
              initial={false}
              animate={{
                opacity: scrolled ? 1 : 0,
                scale: scrolled ? 1 : 0.92,
                pointerEvents: scrolled ? 'auto' : 'none',
              }}
              transition={{ type: 'spring', stiffness: 100, damping: 20 }}
              onClick={onEnter}
              className="h-10 px-5 bg-dk-silver text-white rounded-full font-body text-xs hover:bg-black transition-colors duration-500 flex items-center gap-2 active:translate-y-[1px]"
            >
              Enter
              <ArrowRight weight="bold" className="w-3.5 h-3.5" />
            </motion.button>
          </div>
        </div>
      </motion.div>
    </header>
  );
}

// ── Narrative ─────────────────────────────────

const STEPS = [
  {
    icon: DownloadSimple,
    title: 'Get a new JSON',
    body: 'TikTok → Settings → Account → Download your data. Pick JSON. That’s the new export.',
  },
  {
    icon: Copy,
    title: 'Drop old + new',
    body: 'Drop the new file, then the JSON from last time. One file is a full download. Two files is the difference.',
  },
  {
    icon: ImagesSquare,
    title: 'Download the difference',
    body: 'We match posts by ID and pull only slideshows that weren’t in the older export. Same folder still skips files you already saved.',
  },
];

function NarrativeSection() {
  return (
    <section
      id="how-it-works"
      className="relative z-10 pt-8 md:pt-20 pb-14 md:pb-24 px-5 md:px-12 lg:px-16"
    >
      <div className="max-w-7xl mx-auto">
        <header className="mb-7 md:mb-12 max-w-2xl flex items-end justify-between gap-6">
          <div>
            <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-3">Process</p>
            <h3 className="font-display italic text-3xl md:text-5xl text-dk-silver leading-tight">
              Three moves. No accounts, no servers, no waiting room.
            </h3>
          </div>
          <span className="md:hidden flex items-center gap-1 font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] shrink-0 pb-1">
            Swipe <CaretRight weight="bold" className="w-3 h-3" />
          </span>
        </header>

        {/* Mobile: snap-x carousel; desktop: 3-col grid. */}
        <ol className="flex md:grid md:grid-cols-3 gap-3 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory pb-2 md:pb-0 -mx-5 md:mx-0 px-5 md:px-0 scrollbar-hide">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <motion.li
                key={step.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ type: 'spring', stiffness: 100, damping: 20, delay: idx * 0.06 }}
                className="snap-start shrink-0 w-[78vw] sm:w-[62vw] md:w-auto bg-white border border-black/5 rounded-[2rem] p-6 md:p-7 shadow-diffused flex flex-col"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-10 h-10 md:w-11 md:h-11 bg-dk-bg rounded-full flex items-center justify-center border border-black/5">
                    <Icon weight="light" className="w-4 h-4 text-dk-silver" />
                  </div>
                  <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">
                    0{idx + 1}
                  </span>
                </div>
                <h4 className="font-display italic text-xl md:text-2xl text-dk-silver leading-tight mb-2">
                  {step.title}
                </h4>
                <p className="font-body text-sm text-dk-silver-dim leading-relaxed">{step.body}</p>
              </motion.li>
            );
          })}
          {/* Trailing whitespace card so the last real card can fully snap on mobile. */}
          <li className="md:hidden shrink-0 w-1" aria-hidden />
        </ol>

        <div className="mt-6 md:mt-10 grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-5">
          <div className="bg-white border border-black/5 rounded-[2rem] p-6 md:p-8 shadow-diffused">
            <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-3">Older export</p>
            <h4 className="font-display italic text-2xl md:text-3xl text-dk-silver leading-tight mb-3">
              The JSON you already developed.
            </h4>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed max-w-md">
              Last time&apos;s file — often named user_data.json. We treat every post ID in it as
              already seen. Nothing from it is downloaded again.
            </p>
          </div>
          <div className="bg-white border border-dk-accent/20 rounded-[2rem] p-6 md:p-8 shadow-diffused">
            <p className="font-mono text-[9px] text-dk-accent uppercase tracking-[0.2em] mb-3">New export</p>
            <h4 className="font-display italic text-2xl md:text-3xl text-dk-silver leading-tight mb-3">
              The JSON TikTok just sent.
            </h4>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed max-w-md">
              Often named user_data_tiktok.json. We download only posts that are in this file and
              not in the older one.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Privacy strip ─────────────────────────────

function PrivacyStrip() {
  return (
    <section className="relative z-10 px-5 md:px-12 lg:px-16 pb-16 md:pb-24">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white border border-black/5 rounded-[2rem] p-6 md:p-10 shadow-diffused grid grid-cols-1 md:grid-cols-[1.2fr_1fr] gap-7 md:gap-10 items-center">
          <div>
            <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">Privacy</p>
            <h4 className="font-display italic text-2xl md:text-3xl text-dk-silver leading-tight mb-3">
              Your data never touches a server we own.
            </h4>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed max-w-md">
              Parsing happens in your browser. Image downloads go directly to a folder you pick. We proxy
              TikTok image URLs only to dodge CORS — no caching, no logging.
            </p>
          </div>

          <ul className="grid grid-cols-2 gap-2.5 md:gap-3">
            <PrivacyTile label="Uploads" value="0" />
            <PrivacyTile label="Accounts" value="0" />
            <PrivacyTile label="Cloud storage" value="None" />
            <PrivacyTile label="Cookies" value="None" />
          </ul>
        </div>
      </div>
    </section>
  );
}

function PrivacyTile({ label, value }: { label: string; value: string }) {
  return (
    <li className="bg-dk-bg border border-black/5 rounded-[1.25rem] p-4 md:p-5">
      <p className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em] mb-1.5">{label}</p>
      <p className="font-display italic text-xl md:text-2xl text-dk-silver leading-none">{value}</p>
    </li>
  );
}

// ── Footer ────────────────────────────────────

function Footer() {
  return (
    <footer className="relative z-10 border-t border-black/5">
      <div className="max-w-7xl mx-auto w-full px-5 md:px-12 py-5 flex items-center justify-between gap-3">
        <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">
          Open source · MIT
        </span>
        <span className="hidden sm:inline font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">
          Built for the archive
        </span>
      </div>
    </footer>
  );
}

// ── Background ────────────────────────────────

function BackgroundGlow() {
  return (
    <div
      aria-hidden
      className="fixed top-0 right-0 w-[80vw] h-[80vh] bg-gradient-radial from-dk-accent/15 to-transparent opacity-50 pointer-events-none blur-3xl rounded-full translate-x-1/3 -translate-y-1/4"
    />
  );
}

// ── Hero animation variants ───────────────────

const heroContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.07, delayChildren: 0.05 },
  },
};

const heroItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 100, damping: 20 },
  },
};

// ──────────────────────────────────────────────
// FilmStripVisual (isolated leaf — perpetual motion)
// ──────────────────────────────────────────────
// Vertical film-strip of placeholder frames cascading upward in an infinite
// loop. Pure transform animation, GPU-friendly. Memoized so the parent's
// scroll-driven re-renders never hit it.

interface FilmStripVisualProps {
  orientation?: 'vertical';
  itemHeight?: number;
}

const FRAME_COUNT = 6;
const FRAME_GAP_PX = 20;

const FilmStripVisual = memo(function FilmStripVisual({
  itemHeight = 188,
}: FilmStripVisualProps) {
  const seeds = useMemo(
    () => Array.from({ length: FRAME_COUNT }, (_, i) => `darkroom-${i}-${Math.floor(Math.random() * 1e6)}`),
    [],
  );

  const stripHeight = FRAME_COUNT * (itemHeight + FRAME_GAP_PX);
  const duration = Math.max(24, FRAME_COUNT * 5);

  return (
    <div
      className="relative w-full max-w-[280px] mx-auto h-[440px] overflow-hidden"
      style={{
        maskImage: 'linear-gradient(to bottom, transparent, black 18%, black 82%, transparent)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 18%, black 82%, transparent)',
      }}
    >
      <motion.div
        className="absolute inset-x-0 flex flex-col"
        style={{ gap: FRAME_GAP_PX }}
        animate={{ y: [0, -stripHeight] }}
        transition={{ duration, repeat: Infinity, ease: 'linear' }}
      >
        {[...seeds, ...seeds].map((seed, i) => (
          <FilmFrame
            key={`${seed}-${i}`}
            seed={seed}
            index={i}
            height={itemHeight}
          />
        ))}
      </motion.div>
    </div>
  );
});

const FilmFrame = memo(function FilmFrame({
  seed,
  index,
  height,
}: {
  seed: string;
  index: number;
  height: number;
}) {
  const tilt = index % 2 === 0 ? -1.5 : 1.5;
  const imgHeight = Math.round(height * 0.72);
  return (
    <div
      className="bg-white rounded-2xl p-3 shadow-diffused border border-black/5"
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <img
        src={`https://picsum.photos/seed/${seed}/520/520`}
        alt=""
        loading="lazy"
        decoding="async"
        className="w-full object-cover rounded-xl bg-dk-bg"
        style={{ height: imgHeight }}
      />
      <div className="flex items-center justify-between mt-2 px-1">
        <span className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em]">
          frame {String(index + 1).padStart(2, '0')}
        </span>
        <span className="w-1.5 h-1.5 rounded-full bg-dk-accent/70" />
      </div>
    </div>
  );
});
