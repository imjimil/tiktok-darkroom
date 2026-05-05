import { useExtractionStore } from '../../stores/useExtractionStore';
import { useIngestionStore } from '../../stores/useIngestionStore';
import { Play, Pause, Folder, LinkBreak, ImagesSquare, CheckCircle, Warning, Hash } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';

function StatCard({ value, label, icon: Icon, accent = false }: { value: number | string; label: string; icon: any; accent?: boolean }) {
  return (
    <div className="bg-dk-surface border border-white/5 rounded-2xl p-4 flex flex-col items-center justify-center relative overflow-hidden group">
      <Icon className={`absolute -right-2 -bottom-2 w-12 h-12 transition-transform group-hover:scale-110 ${accent ? 'text-dk-red/10' : 'text-white/5'}`} weight="fill" />
      <p className={`font-mono text-2xl font-bold ${accent ? 'text-dk-red' : 'text-dk-silver'}`}>{value}</p>
      <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-widest mt-1">{label}</p>
    </div>
  );
}

export function ExtractionPanel() {
  const { status: ingestionStatus, stats } = useIngestionStore();
  const {
    phase, slideshows, skippedVideos, identifyProgress, downloadProgress,
    downloaded, failed, outputDir, startExtraction, pause, resume,
  } = useExtractionStore();

  const progressPercent =
    phase === 'identifying' && identifyProgress.total > 0
      ? (identifyProgress.current / identifyProgress.total) * 100
      : phase === 'downloading' && downloadProgress.total > 0
      ? (downloadProgress.current / downloadProgress.total) * 100
      : phase === 'complete' ? 100 : 0;

  const isWorking = phase === 'identifying' || phase === 'downloading';

  return (
    <div className="min-h-[100dvh] overflow-y-auto p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6 md:space-y-8">
        
        {/* Header & Main Control */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <h2 className="font-mono text-xl font-bold text-dk-silver tracking-widest uppercase">
              Extraction Pipeline
            </h2>
            <div className="flex items-center gap-2 mt-2">
              <div className={`w-2 h-2 rounded-full ${isWorking ? 'bg-dk-red animate-pulse' : phase === 'complete' ? 'bg-emerald-500' : 'bg-dk-silver-dim'}`} />
              <p className="font-mono text-xs text-dk-silver-dim uppercase tracking-wider">
                {phase === 'idle' ? 'Ready to Process'
                  : phase === 'identifying' ? 'Scanning Film Roll...'
                  : phase === 'downloading' ? 'Developing Images...'
                  : phase === 'complete' ? 'Development Complete'
                  : phase === 'selecting-dir' ? 'Awaiting Output Directory...'
                  : 'Pipeline Paused'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {phase === 'idle' && ingestionStatus === 'parsed' && (
              <button
                onClick={startExtraction}
                className="h-10 px-6 bg-dk-silver text-dk-bg font-mono text-xs uppercase tracking-widest font-bold rounded-full transition-darkroom hover:scale-[1.02] active:scale-[0.98] flex items-center gap-2"
              >
                <Play weight="fill" className="w-4 h-4" /> Start
              </button>
            )}
            {isWorking && (
              <button
                onClick={pause}
                className="h-10 px-6 bg-transparent border border-dk-red/30 text-dk-red font-mono text-xs uppercase tracking-widest rounded-full transition-darkroom hover:bg-dk-red/10 active:scale-[0.98] flex items-center gap-2"
              >
                <Pause weight="fill" className="w-4 h-4" /> Pause
              </button>
            )}
            {phase === 'paused' && (
              <button
                onClick={resume}
                className="h-10 px-6 bg-dk-silver text-dk-bg font-mono text-xs uppercase tracking-widest font-bold rounded-full transition-darkroom hover:scale-[1.02] active:scale-[0.98] flex items-center gap-2"
              >
                <Play weight="fill" className="w-4 h-4" /> Resume
              </button>
            )}
          </div>
        </div>

        {/* Progress Display */}
        <AnimatePresence>
          {phase !== 'idle' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="bg-dk-surface/30 border border-white/5 rounded-3xl p-6 overflow-hidden relative"
            >
              {/* Perpetual Shimmer if working */}
              {isWorking && (
                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/[0.02] to-transparent -translate-x-full animate-[shimmer_2s_infinite]" />
              )}
              
              <div className="space-y-4 relative z-10">
                <div className="flex justify-between items-end">
                  <span className="font-mono text-xs text-dk-silver-dim uppercase tracking-widest">
                    {phase === 'identifying' ? 'Phase 1: Identify' : phase === 'downloading' ? 'Phase 2: Develop' : 'Completed'}
                  </span>
                  <span className="font-mono text-2xl font-light text-dk-silver">
                    {Math.round(progressPercent)}%
                  </span>
                </div>
                
                <div className="h-1.5 bg-dk-bg rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full ${phase === 'complete' ? 'bg-emerald-500' : 'bg-dk-red'}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ type: "spring", stiffness: 50, damping: 15 }}
                  />
                </div>

                <div className="flex justify-between font-mono text-[10px] text-dk-silver-dim uppercase">
                  <span>
                    {phase === 'identifying' ? `${identifyProgress.current} / ${identifyProgress.total} Scanned`
                      : phase === 'downloading' ? `${downloadProgress.current} / ${downloadProgress.total} Saved`
                      : ''}
                  </span>
                  {outputDir && (
                    <span className="flex items-center gap-1.5">
                      <Folder weight="fill" /> {outputDir}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bento Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard value={ingestionStatus === 'parsed' ? stats.total : '—'} label="Total Links" icon={Hash} />
          <StatCard value={slideshows.length} label="Slideshows" icon={ImagesSquare} accent />
          <StatCard value={skippedVideos.length} label="Videos (Skip)" icon={LinkBreak} />
          <StatCard value={downloaded.length} label="Prints Saved" icon={CheckCircle} accent={downloaded.length > 0} />
        </div>

        {/* Failed items & Activity Log side-by-side on desktop */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Failed Items */}
          {failed.length > 0 && (
            <div className="bg-dk-red/5 border border-dk-red/20 rounded-3xl p-6">
              <div className="flex items-center gap-2 mb-4 text-dk-red">
                <Warning weight="fill" className="w-5 h-5" />
                <h3 className="font-mono text-xs uppercase tracking-widest font-bold">Failed Assets ({failed.length})</h3>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                {failed.map((f, i) => (
                  <div key={i} className="bg-dk-bg/50 rounded-xl p-3">
                    <p className="font-mono text-[10px] text-dk-silver truncate mb-1">ID: {f.postId || 'Unknown'}</p>
                    <p className="font-body text-xs text-dk-red/80 leading-snug">{f.error}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Activity Log */}
          {slideshows.length > 0 && (
            <div className="bg-dk-surface/20 border border-white/5 rounded-3xl p-6">
              <h3 className="font-mono text-xs text-dk-silver-dim uppercase tracking-widest mb-4">Recent Activity</h3>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                {slideshows.slice(-20).reverse().map((ss, i) => (
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    key={`${ss.link.id}-${i}`}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                      <p className="font-mono text-[11px] text-dk-silver truncate">{ss.link.id}</p>
                    </div>
                    <span className="font-mono text-[10px] text-dk-silver-dim bg-dk-bg px-2 py-1 rounded-md shrink-0">
                      {ss.images.length} frames
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
