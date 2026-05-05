import type { ReactNode } from 'react';
import { Header } from './Header';
import { useUIStore } from '../../stores/useUIStore';
import { useExtractionStore } from '../../stores/useExtractionStore';
import type { ViewMode } from '../../types';
import { FileArrowDown, Queue, GridFour, Cards, WarningOctagon, Icon } from '@phosphor-icons/react';
import { motion } from 'framer-motion';

interface NavItem {
  id: ViewMode;
  label: string;
  icon: Icon;
  enabled: boolean;
}

function getNavItems(hasData: boolean, hasImages: boolean, hasFailed: boolean): NavItem[] {
  return [
    { id: 'ingest', label: 'Ingest', icon: FileArrowDown, enabled: true },
    { id: 'queue', label: 'Queue', icon: Queue, enabled: hasData },
    { id: 'contact-sheet', label: 'Contact', icon: GridFour, enabled: hasImages },
    { id: 'polaroid', label: 'Prints', icon: Cards, enabled: hasImages },
    { id: 'failed', label: 'Failed', icon: WarningOctagon, enabled: hasFailed },
  ];
}

export function DarkroomShell({ children }: { children: ReactNode }) {
  const { viewMode, setViewMode } = useUIStore();
  const { downloaded, failed, phase } = useExtractionStore();

  const hasData = phase !== 'idle';
  const hasImages = downloaded.length > 0;
  const hasFailed = failed.length > 0;
  const navItems = getNavItems(hasData, hasImages, hasFailed);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-dk-bg text-dk-silver overflow-hidden selection:bg-dk-red/30">
      <Header />

      <main className="flex-1 w-full max-w-[1400px] mx-auto flex flex-col md:flex-row overflow-hidden relative">
        {/* Desktop Rail (Left side asymmetric spacing) */}
        <nav className="hidden md:flex flex-col w-24 shrink-0 py-8 items-center gap-6 border-r border-dk-silver-dim/10">
          {navItems.map((item) => (
            <button
              key={item.id}
              onClick={() => item.enabled && setViewMode(item.id)}
              disabled={!item.enabled}
              className={`relative flex flex-col items-center gap-2 p-2 group transition-darkroom
                ${!item.enabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer hover:scale-[1.05] active:scale-[0.95]'}
              `}
            >
              {viewMode === item.id && (
                <motion.div 
                  layoutId="activeTabDesktop"
                  className="absolute inset-0 bg-dk-surface-hover rounded-xl -z-10 border border-white/5"
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
              <item.icon weight={viewMode === item.id ? "duotone" : "regular"} className={`w-6 h-6 ${viewMode === item.id ? 'text-dk-red' : 'text-dk-silver-dim group-hover:text-dk-silver'}`} />
              <span className={`text-[10px] font-mono tracking-wider uppercase ${viewMode === item.id ? 'text-dk-silver' : 'text-dk-silver-dim'}`}>
                {item.label}
              </span>
            </button>
          ))}
        </nav>

        {/* Main Content Area */}
        <div className="flex-1 relative overflow-hidden pb-[80px] md:pb-0">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar (Liquid Glass) */}
      <nav className="md:hidden fixed bottom-6 left-4 right-4 liquid-glass rounded-full flex items-center justify-between px-2 py-2 z-50">
        {navItems.filter(n => n.enabled || n.id === 'queue').map((item) => (
          <button
            key={item.id}
            onClick={() => item.enabled && setViewMode(item.id)}
            disabled={!item.enabled}
            className={`relative flex flex-col items-center justify-center flex-1 h-12 transition-darkroom active:scale-[0.95] ${
              !item.enabled ? 'opacity-30' : ''
            }`}
          >
            {viewMode === item.id && (
              <motion.div 
                layoutId="activeTabMobile"
                className="absolute inset-1 bg-white/5 rounded-full -z-10"
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
              />
            )}
            <item.icon weight={viewMode === item.id ? "duotone" : "regular"} className={`w-5 h-5 mb-0.5 ${viewMode === item.id ? 'text-dk-red' : 'text-dk-silver-dim'}`} />
            <span className={`text-[9px] font-mono tracking-wide uppercase ${viewMode === item.id ? 'text-dk-silver' : 'text-dk-silver-dim'}`}>
              {item.label}
            </span>
          </button>
        ))}
      </nav>
    </div>
  );
}
