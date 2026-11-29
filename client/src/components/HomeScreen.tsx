// The first screen: hero, the two export slots, and how it works.

import { memo, useState } from 'react';
import { motion, type Variants } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { ArrowRight, FileArrowDown, ClockCounterClockwise, ShieldCheck, MagnifyingGlass } from '@phosphor-icons/react';
import { useApp } from '../store';
import { Notice, Pill, Spinner, fmt, plural, spring } from './ui';

const container: Variants = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.07 } } };
const item: Variants = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: spring } };

export function HomeScreen() {
  const loadError = useApp((s) => s.loadError);
  const notice = useApp((s) => s.notice);
  const dismissNotice = useApp((s) => s.dismissNotice);
  const savedCount = useApp((s) => Object.values(s.ledger).filter((r) => r.status === 'done').length);

  return (
    <div className="relative">
      <section className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-14 items-center pt-2 md:pt-6">
        <motion.div initial="hidden" animate="show" variants={container} className="relative z-10">
          <motion.div variants={item} className="flex items-center gap-2 mb-5">
            <span className="eyebrow bg-white px-3 py-1.5 rounded-full border border-black/5 inline-flex items-center gap-2">
              <ShieldCheck weight="fill" className="w-3.5 h-3.5" />
              Stays on this device
            </span>
          </motion.div>
          <motion.h1 variants={item} className="font-display italic text-[2.6rem] sm:text-6xl md:text-7xl text-dk-silver leading-[0.95] tracking-tight mb-5 md:mb-6 text-balance">
            Your TikTok slideshows, developed locally.
          </motion.h1>
          <motion.p variants={item} className="font-body text-base md:text-lg text-dk-silver-dim max-w-lg leading-relaxed mb-8">
            Drop your TikTok data export and every photo slideshow you bookmarked is saved to your device.
            Next time, add the old export too, and only the new ones are downloaded.
          </motion.p>
          <motion.div variants={item}>
            <ExportSlots />
          </motion.div>
          {loadError && <div className="mt-4"><Notice tone="error">{loadError}</Notice></div>}
          {notice && <div className="mt-4"><Notice onDismiss={dismissNotice}>{notice}</Notice></div>}
          {savedCount > 0 && (
            <motion.p variants={item} className="font-body text-sm text-dk-silver-dim mt-5">
              This device remembers {plural(savedCount, 'slideshow')} you've already saved. They're always skipped.
            </motion.p>
          )}
        </motion.div>

        <div className="hidden lg:block" aria-hidden>
          <QuoteStrip />
        </div>
      </section>

      <HowItWorks />
      <CreatorLookup />
    </div>
  );
}

/** Two drop targets: the new export (required) and the older one (optional). */
function ExportSlots() {
  const loadExports = useApp((s) => s.loadExports);
  const loading = useApp((s) => s.loading);

  const dz = useDropzone({
    onDrop: (files) => files.length && void loadExports(files.slice(0, 4)),
    accept: { 'application/json': ['.json'] },
    multiple: true,
    noClick: true,
    disabled: loading,
  });

  return (
    <div
      {...dz.getRootProps()}
      className={`card p-2 transition-all duration-500 ${dz.isDragActive ? 'ring-2 ring-dk-accent shadow-lift scale-[1.01]' : ''}`}
    >
      <input {...dz.getInputProps()} />
      <div className="rounded-[1.6rem] border-2 border-dashed border-black/10 p-6 md:p-8">
        {loading ? (
          <div className="flex items-center gap-4 py-3" role="status">
            <Spinner />
            <p className="font-display italic text-2xl">Reading your export…</p>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-4 md:gap-5">
              <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-dk-bg border border-black/5 flex items-center justify-center shrink-0">
                <FileArrowDown weight="light" className="w-6 h-6 text-dk-silver" />
              </div>
              <div className="min-w-0">
                <p className="font-display italic text-2xl md:text-3xl leading-tight">
                  {dz.isDragActive ? 'Let go to load.' : 'Drop your export here.'}
                </p>
                <p className="font-body text-sm text-dk-silver-dim leading-relaxed mt-2">
                  One file downloads everything in it. Drop two (this time's and last time's) to download only the difference.
                  We work out which one is newer.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-6">
              <Pill onClick={dz.open} className="w-full sm:w-auto">
                Choose files
                <ArrowRight weight="bold" className="w-4 h-4" />
              </Pill>
              <span className="font-mono text-[11px] text-dk-silver-dim">usually user_data_tiktok.json</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

const STEPS = [
  {
    icon: FileArrowDown,
    title: 'Request your data',
    body: 'In TikTok: Settings and privacy, then Account, then Download your data. Choose JSON. It arrives in a few hours.',
  },
  {
    icon: ClockCounterClockwise,
    title: 'Add last time’s too',
    body: 'Kept the export from your last visit? Drop both. Anything in the old one is treated as already saved.',
  },
  {
    icon: ArrowRight,
    title: 'Develop the difference',
    body: 'Pick a folder (or ZIP on phones) and watch the new slideshows develop. Pause any time; progress is kept.',
  },
];

function HowItWorks() {
  return (
    <section className="mt-16 md:mt-24">
      <p className="eyebrow mb-3">How it works</p>
      <h2 className="font-display italic text-3xl md:text-5xl leading-tight max-w-2xl mb-8 md:mb-10 text-balance">
        Three steps, then come back in six months.
      </h2>
      <ol className="flex md:grid md:grid-cols-3 gap-3 md:gap-5 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-5 px-5 md:mx-0 md:px-0 pb-2 scrollbar-hide">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <motion.li
              key={step.title}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...spring, delay: 0.25 + idx * 0.06 }}
              className="card snap-start shrink-0 w-[80vw] sm:w-[60vw] md:w-auto p-6 md:p-7"
            >
              <div className="flex items-center justify-between mb-5">
                <div className="w-11 h-11 bg-dk-bg rounded-full flex items-center justify-center border border-black/5">
                  <Icon weight="light" className="w-4 h-4 text-dk-silver" />
                </div>
                <span className="eyebrow">Step {idx + 1}</span>
              </div>
              <h3 className="font-display italic text-2xl leading-tight mb-2">{step.title}</h3>
              <p className="font-body text-sm text-dk-silver-dim leading-relaxed">{step.body}</p>
            </motion.li>
          );
        })}
        <li className="md:hidden shrink-0 w-1" aria-hidden />
      </ol>
    </section>
  );
}

function CreatorLookup() {
  const loadCreator = useApp((s) => s.loadCreator);
  const loading = useApp((s) => s.loading);
  const [handle, setHandle] = useState('');
  const [scanned, setScanned] = useState<number | null>(null);
  const clean = handle.trim().replace(/^@+/, '').toLowerCase();
  const valid = /^[a-z0-9._]{2,24}$/.test(clean);

  return (
    <section className="card mt-10 md:mt-14 p-6 md:p-8 grid md:grid-cols-[1fr_1.1fr] gap-6 items-center">
      <div>
        <p className="eyebrow mb-2">Or a creator</p>
        <h3 className="font-display italic text-2xl md:text-3xl leading-tight">Save a public profile's slideshows.</h3>
        <p className="font-body text-sm text-dk-silver-dim mt-2">Up to their latest 800 posts. No export needed.</p>
      </div>
      <form
        className="flex flex-col sm:flex-row gap-3"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          setScanned(0);
          await loadCreator(clean, setScanned);
          setScanned(null);
        }}
      >
        <label className="flex-1 relative">
          <span className="sr-only">TikTok username</span>
          <MagnifyingGlass weight="light" className="w-4 h-4 text-dk-silver-dim absolute left-5 top-1/2 -translate-y-1/2" />
          <input
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-14 w-full rounded-full border border-black/10 bg-dk-bg pl-11 pr-5 font-body text-[15px] placeholder:text-dk-silver-dim/70 focus:border-dk-rose focus:bg-white outline-none transition-colors"
          />
        </label>
        <Pill type="submit" tone="light" disabled={!valid || loading}>
          {scanned !== null ? `Found ${fmt(scanned)}…` : 'Find posts'}
        </Pill>
      </form>
    </section>
  );
}

// ── Decorative strip of quote cards (desktop hero) ──

const QUOTES = [
  'what is meant for you will find you',
  'growth is quiet',
  'be gentle, you are still learning',
  'you are allowed to begin again',
  'slow down. it is not a race',
  'rest is productive too',
];

const QuoteStrip = memo(function QuoteStrip() {
  const frame = 176;
  const gap = 20;
  const height = QUOTES.length * (frame + gap);
  return (
    <div
      className="relative w-full max-w-[300px] mx-auto h-[480px] overflow-hidden"
      style={{
        maskImage: 'linear-gradient(to bottom, transparent, black 16%, black 84%, transparent)',
        WebkitMaskImage: 'linear-gradient(to bottom, transparent, black 16%, black 84%, transparent)',
      }}
    >
      <div className="absolute -inset-10 bg-glow" />
      <motion.div
        className="absolute inset-x-4 flex flex-col"
        style={{ gap }}
        animate={{ y: [0, -height] }}
        transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
      >
        {[...QUOTES, ...QUOTES].map((q, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl p-3 shadow-diffused border border-black/5"
            style={{ transform: `rotate(${i % 2 ? 1.5 : -1.5}deg)`, height: frame }}
          >
            <div className={`h-[118px] rounded-xl flex items-center justify-center px-5 text-center ${i % 3 === 0 ? 'bg-dk-silver text-white' : i % 3 === 1 ? 'bg-dk-accent/40' : 'bg-dk-surface-hover'}`}>
              <p className="font-display italic text-lg leading-snug">“{q}”</p>
            </div>
            <div className="flex items-center justify-between mt-2.5 px-1">
              <span className="font-mono text-[10px] text-dk-silver-dim tracking-[0.15em]">FRAME {String((i % QUOTES.length) + 1).padStart(2, '0')}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-dk-accent" />
            </div>
          </div>
        ))}
      </motion.div>
    </div>
  );
});
