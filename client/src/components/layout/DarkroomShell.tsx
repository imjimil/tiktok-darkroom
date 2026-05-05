import { ReactNode } from 'react';
import { useUIStore } from '../../stores/useUIStore';
import { useExtractionStore } from '../../stores/useExtractionStore';
import type { ViewMode } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';
import { DownloadSimple, ListDashes, ImagesSquare, Warning } from '@phosphor-icons/react';

interface NavItem {
  id: ViewMode;
  label: string;
  icon: any;
  enabled: boolean;
}

export function DarkroomShell({ children }: { children: ReactNode }) {
  const { viewMode, setViewMode } = useUIStore();
  const { downloaded, failed } = useExtractionStore();
  const hasImages = downloaded.length > 0;
  const hasFailed = failed.length > 0;
  const hasData = useExtractionStore.getState().slideshows.length > 0;

  const navItems: NavItem[] = [
    { id: 'ingest', label: 'Source', icon: DownloadSimple, enabled: true },
    { id: 'queue', label: 'Pipeline', icon: ListDashes, enabled: hasData },
    { id: 'contact-sheet', label: 'Archive', icon: ImagesSquare, enabled: hasImages },
    { id: 'failed', label: 'Errors', icon: Warning, enabled: hasFailed },
  ];

  if (viewMode === 'polaroid') {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col md:flex-row min-h-[100dvh] w-full overflow-hidden bg-dk-bg">
      {/* Desktop Left Rail - Elegant Editorial */}
      <nav className="hidden md:flex flex-col justify-between w-1/4 min-w-[280px] max-w-[320px] border-r border-black/5 p-12 relative z-20 h-[100dvh] sticky top-0 bg-dk-bg shadow-[20px_0_40px_-15px_rgba(0,0,0,0.02)]">
        <div>
          <h1 className="font-display italic text-4xl text-dk-silver leading-none mb-3">
            Darkroom
          </h1>
          <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">
            Extraction Core v2.0
          </p>
        </div>

        <ul className="flex flex-col gap-6 w-full mt-24 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = viewMode === item.id;
            return (
              <li key={item.id} className="relative w-full">
                <button
                  onClick={() => item.enabled && setViewMode(item.id)}
                  disabled={!item.enabled}
                  className={`w-full flex items-center gap-4 text-left font-body text-lg transition-all duration-500 relative z-10
                    ${!item.enabled ? 'opacity-30 cursor-not-allowed' : 
                      isActive ? 'text-dk-silver font-medium' : 'text-dk-silver-dim hover:text-dk-silver'}
                  `}
                >
                  <Icon weight={isActive ? "fill" : "light"} className="w-5 h-5" />
                  {item.label}
                  {isActive && (
                    <motion.div 
                      layoutId="nav-indicator"
                      className="absolute -left-12 w-1 h-full bg-dk-accent rounded-r-full"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.15em] leading-relaxed">
          Local-first architecture.<br/>All files remain on disk.
        </div>
      </nav>

      {/* Mobile Top Banner - Elegant Editorial */}
      <header className="md:hidden flex flex-col items-center justify-center pt-12 pb-6 px-6 relative z-40 bg-dk-bg">
        <h1 className="font-display italic text-5xl text-dk-silver leading-none mb-2">
          Darkroom
        </h1>
        <p className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em]">
          Extraction Core v2.0
        </p>
      </header>

      {/* Right Content Pane */}
      <main className="flex-1 relative bg-dk-bg w-full pb-24 md:pb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={viewMode}
            initial={{ opacity: 0, y: 10, filter: 'blur(5px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -10, filter: 'blur(5px)' }}
            transition={{ type: 'spring', stiffness: 100, damping: 20 }}
            className="w-full h-full"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Bottom Pill Bar - Liquid Glass */}
      <nav className="md:hidden fixed bottom-6 left-1/2 -translate-x-1/2 w-[90%] max-w-sm h-16 liquid-glass rounded-[2rem] z-50 flex items-center justify-around px-2 shadow-diffused">
        {navItems.filter(i => i.enabled).map((item) => {
          const Icon = item.icon;
          const isActive = viewMode === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setViewMode(item.id)}
              className="relative w-12 h-12 flex items-center justify-center rounded-full transition-all duration-500"
            >
              <Icon 
                weight={isActive ? "fill" : "light"} 
                className={`w-6 h-6 transition-colors duration-500 z-10 ${isActive ? 'text-dk-silver' : 'text-dk-silver-dim'}`} 
              />
              {isActive && (
                <motion.div 
                  layoutId="mobile-nav-pill"
                  className="absolute inset-0 bg-white/50 rounded-full shadow-[inset_0_1px_2px_rgba(255,255,255,0.8)]"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
