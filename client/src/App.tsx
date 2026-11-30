import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DownloadSimple, ImagesSquare, FolderOpen } from '@phosphor-icons/react';
import { useApp, type View } from './store';
import { HomeScreen } from './components/HomeScreen';
import { ReviewScreen } from './components/ReviewScreen';
import { DevelopScreen } from './components/DevelopScreen';
import { ArchiveScreen } from './components/ArchiveScreen';
import { Pill, Segmented, Spinner, fmt, spring } from './components/ui';
import { Logo } from './components/Logo';

export default function App() {
  const booted = useApp((s) => s.booted);
  const view = useApp((s) => s.view);
  const source = useApp((s) => s.source);
  const job = useApp((s) => s.job);
  const running = useApp((s) => s.running);
  const folder = useApp((s) => s.folder);
  const archivePosts = useApp((s) => s.folderPostIds.size);
  const remembered = useApp((s) => s.rememberedFolder);
  const setView = useApp((s) => s.setView);
  const [draw, setDraw] = useState(0);

  useEffect(() => {
    void useApp.getState().boot();
  }, []);

  const hasArchive = !!folder && archivePosts > 0;
  useEffect(() => {
    if (view === 'archive' && !hasArchive) setView('develop');
  }, [view, hasArchive, setView]);

  if (!booted) {
    return (
      <div className="min-h-[100dvh] grid place-items-center" role="status" aria-label="Loading">
        <Spinner className="w-8 h-8" />
      </div>
    );
  }

  const screen =
    view === 'archive' && hasArchive ? 'archive' : job && source ? 'develop' : source ? 'review' : 'home';
  const needsReconnect = !folder && !!remembered && screen !== 'home';

  return (
    <div className="flex min-h-[100dvh] w-full">
      <aside className="hidden md:flex flex-col justify-between w-[280px] lg:w-[300px] shrink-0 h-[100dvh] sticky top-0 border-r border-black/5 p-10 lg:p-12 bg-dk-bg shadow-[20px_0_40px_-30px_rgba(0,0,0,0.06)] z-20">
        <button
          type="button"
          onClick={() => setView('develop')}
          onMouseEnter={() => setDraw((d) => d + 1)}
          className="text-left rounded-lg"
          aria-label="Darkroom, go to Develop"
        >
          <Logo draw={draw} />
          <span className="label block mt-3 pl-px">Your TikTok slideshows, kept.</span>
        </button>

        <nav aria-label="Sections" className="flex flex-col gap-6 flex-1 mt-20">
          <RailItem
            active={view === 'develop'}
            onClick={() => setView('develop')}
            icon={DownloadSimple}
            label="Develop"
            pulse={running}
          />
          <RailItem
            active={view === 'archive'}
            onClick={() => setView('archive')}
            icon={ImagesSquare}
            label="Archive"
            disabled={!hasArchive}
            count={hasArchive ? archivePosts : undefined}
          />
        </nav>

        <p className="label leading-relaxed max-w-[14rem]">
          Everything happens in this browser. Your files never leave this device.
        </p>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col relative overflow-x-clip">
        <div aria-hidden className="pointer-events-none absolute -top-40 -right-40 w-[70vw] h-[70vh] bg-glow opacity-70" />

        <header className="md:hidden sticky top-0 z-40 liquid-glass border-x-0 border-t-0 px-5 h-16 flex items-center justify-between gap-3">
          <button type="button" onClick={() => setView('develop')} aria-label="Darkroom, go to Develop" className="rounded-lg">
            <Logo size="sm" />
          </button>
          {hasArchive && (
            <Segmented<View>
              id="mobile-nav"
              label="Sections"
              value={view}
              onChange={setView}
              options={[
                { value: 'develop', label: running ? 'Develop •' : 'Develop' },
                { value: 'archive', label: 'Archive' },
              ]}
            />
          )}
        </header>

        <main className={`relative flex-1 w-full mx-auto px-5 md:px-12 lg:px-16 py-8 md:py-14 ${screen === 'archive' || screen === 'home' ? 'max-w-7xl' : 'max-w-5xl'}`}>
          {needsReconnect && (
            <div className="card p-5 md:p-6 mb-8 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-11 h-11 rounded-full bg-dk-bg border border-black/5 flex items-center justify-center shrink-0">
                <FolderOpen weight="light" className="w-5 h-5" />
              </div>
              <p className="flex-1 text-sm leading-relaxed">
                Reconnect <strong className="font-semibold">“{remembered!.name}”</strong> so we can skip what's already in it
                and keep saving there. Your browser asks again after every reload.
              </p>
              <Pill tone="light" className="h-12" onClick={() => void useApp.getState().reconnectFolder()}>
                Reconnect
              </Pill>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={screen}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
              transition={spring}
            >
              {screen === 'home' && <HomeScreen />}
              {screen === 'review' && <ReviewScreen />}
              {screen === 'develop' && <DevelopScreen />}
              {screen === 'archive' && <ArchiveScreen />}
            </motion.div>
          </AnimatePresence>
        </main>

        <footer className={`relative px-5 md:px-12 lg:px-16 py-6 border-t border-black/5 flex items-center justify-between gap-3 ${screen === 'review' ? 'pb-32 md:pb-6' : ''}`}>
          <span className="label">Not affiliated with TikTok</span>
          <span className="label hidden sm:inline">Nothing is uploaded</span>
        </footer>
      </div>
    </div>
  );
}

function RailItem({
  active,
  onClick,
  icon: Icon,
  label,
  disabled,
  pulse,
  count,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof DownloadSimple;
  label: string;
  disabled?: boolean;
  pulse?: boolean;
  count?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={active ? 'page' : undefined}
      style={{ fontStretch: '112%', letterSpacing: '-0.02em' }}
      className={`group relative w-full flex items-center gap-4 text-left text-lg transition-colors duration-300 ${
        disabled ? 'opacity-30 cursor-not-allowed' : active ? 'text-dk-silver font-semibold' : 'text-dk-silver-dim font-medium hover:text-dk-silver'
      }`}
    >
      {active && (
        <motion.span layoutId="rail-indicator" transition={spring} className="absolute -left-10 lg:-left-12 w-1 h-full bg-dk-accent rounded-r-full" />
      )}
      <Icon
        weight={active ? 'fill' : 'light'}
        className={`w-5 h-5 transition-transform duration-300 ${disabled || active ? '' : 'group-hover:-rotate-6 group-hover:scale-110'}`}
      />
      <span className="flex-1">{label}</span>
      {pulse && (
        <span className="relative flex w-2 h-2" aria-label="Developing">
          <span className="absolute inline-flex w-full h-full rounded-full bg-dk-accent opacity-75 animate-ping" />
          <span className="relative inline-flex w-2 h-2 rounded-full bg-dk-rose" />
        </span>
      )}
      {count !== undefined && <span className="text-sm font-normal text-dk-silver-dim tabular">{fmt(count)}</span>}
    </button>
  );
}
