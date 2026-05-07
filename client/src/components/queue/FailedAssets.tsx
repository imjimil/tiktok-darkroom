import { useExtractionStore } from '../../stores/useExtractionStore';
import { motion, AnimatePresence } from 'framer-motion';
import { WarningCircle, CheckCircle, ArrowClockwise, MagnifyingGlass, DownloadSimple } from '@phosphor-icons/react';

export function FailedAssets() {
  const failed = useExtractionStore((s) => s.failed);
  const retryFailed = useExtractionStore((s) => s.retryFailed);

  if (failed.length === 0) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-6 md:px-16 relative bg-dk-bg">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="flex flex-col items-center text-center max-w-2xl"
        >
          <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mb-10 shadow-diffused border border-black/5">
            <CheckCircle weight="light" className="w-9 h-9 text-dk-silver" />
          </div>
          <h2 className="font-display italic text-5xl md:text-7xl text-dk-silver leading-[0.95] mb-6">
            Nothing went wrong.
          </h2>
          <p className="font-body text-base text-dk-silver-dim leading-relaxed max-w-md">
            Every link in your archive developed cleanly. If anything ever fails during extraction, it'll surface here as a quiet log entry.
          </p>
        </motion.div>
      </div>
    );
  }

  const identifyCount = failed.filter((f) => f.phase === 'identify').length;
  const downloadCount = failed.filter((f) => f.phase === 'download').length;

  return (
    <div className="min-h-[100dvh] w-full p-6 md:p-16 bg-dk-bg">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 border-b border-black/5 pb-8 gap-6">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-red-400 mb-4">
              Developing log
            </p>
            <h2 className="font-display italic text-5xl md:text-7xl text-dk-silver leading-[1.05]">
              Errors
            </h2>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em] bg-white/60 px-4 py-2 rounded-full border border-black/5">
              {failed.length} {failed.length === 1 ? 'failure' : 'failures'}
            </span>
            <button
              onClick={retryFailed}
              className="h-12 px-6 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-2 group"
            >
              <ArrowClockwise weight="light" className="w-4 h-4 group-hover:rotate-180 transition-transform duration-700" />
              Retry all
            </button>
          </div>
        </div>

        {/* Phase breakdown */}
        <div className="grid grid-cols-2 gap-4 md:gap-6 mb-10">
          <PhaseCard
            label="Identification"
            count={identifyCount}
            description={identifyCount === 1 ? 'link never resolved' : 'links never resolved'}
            Icon={MagnifyingGlass}
          />
          <PhaseCard
            label="Download"
            count={downloadCount}
            description={downloadCount === 1 ? 'image failed to save' : 'images failed to save'}
            Icon={DownloadSimple}
          />
        </div>

        {/* Failure log */}
        <div className="bg-white rounded-[2rem] shadow-diffused border border-black/5 overflow-hidden">
          <div className="px-8 pt-8 pb-5 border-b border-black/5 flex items-center justify-between">
            <h3 className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em]">Failure log</h3>
            <span className="font-mono text-[9px] text-dk-silver-dim/70 uppercase tracking-[0.15em]">
              {String(failed.length).padStart(3, '0')} entries
            </span>
          </div>
          <ul className="divide-y divide-black/5">
            <AnimatePresence initial={false}>
              {failed.map((item, i) => (
                <motion.li
                  key={`${item.postId ?? item.url}-${i}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-start gap-4 px-6 md:px-8 py-5 hover:bg-dk-bg/40 transition-colors duration-500"
                >
                  <div className="mt-0.5 shrink-0">
                    <WarningCircle weight="light" className="w-5 h-5 text-red-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-3 flex-wrap">
                      <span className="font-mono text-[11px] text-dk-silver tracking-[0.05em]">
                        {item.postId ?? 'unknown'}
                      </span>
                      <span className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em] bg-dk-bg px-2 py-0.5 rounded-full border border-black/5">
                        {item.phase}
                      </span>
                    </div>
                    <p className="font-body text-sm text-dk-silver mt-2 leading-relaxed">
                      {item.error}
                    </p>
                    <p className="font-mono text-[10px] text-dk-silver-dim/70 mt-2 truncate">
                      {item.url}
                    </p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      </div>
    </div>
  );
}

interface PhaseCardProps {
  label: string;
  count: number;
  description: string;
  Icon: typeof MagnifyingGlass;
}

function PhaseCard({ label, count, description, Icon }: PhaseCardProps) {
  return (
    <div className="bg-white p-6 md:p-8 rounded-[2rem] shadow-diffused border border-black/5 relative">
      <div className="flex items-start justify-between mb-4">
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-dk-silver-dim">{label}</p>
        <div className="w-9 h-9 bg-dk-bg rounded-full flex items-center justify-center border border-black/5">
          <Icon weight="light" className="w-4 h-4 text-dk-silver-dim" />
        </div>
      </div>
      <p className={`font-display italic text-5xl md:text-6xl leading-none ${count === 0 ? 'text-dk-silver-dim/40' : 'text-dk-silver'}`}>
        {count}
      </p>
      <p className="font-body text-xs text-dk-silver-dim mt-3">{description}</p>
    </div>
  );
}
