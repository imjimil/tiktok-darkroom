import { useExtractionStore } from '../../stores/useExtractionStore';
import { useIngestionStore } from '../../stores/useIngestionStore';
import { Play, Pause } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';

export function ExtractionPanel() {
  const { status: ingestionStatus } = useIngestionStore();
  const {
    phase, slideshows, identifyProgress, downloadProgress,
    startExtraction, pause, resume,
  } = useExtractionStore();

  const progressPercent =
    phase === 'identifying' && identifyProgress.total > 0
      ? (identifyProgress.current / identifyProgress.total) * 100
      : phase === 'downloading' && downloadProgress.total > 0
      ? (downloadProgress.current / downloadProgress.total) * 100
      : phase === 'complete' ? 100 : 0;

  const isWorking = phase === 'identifying' || phase === 'downloading';

  return (
    <div className="min-h-[100dvh] flex flex-col p-6 md:p-16 relative overflow-hidden">
      
      {/* Soft Ethereal Percentage Background */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-[0.03] z-0">
        <span className="font-display italic text-[50vw] text-dk-silver leading-none">
          {Math.round(progressPercent)}
        </span>
      </div>

      <div className="relative z-10 w-full max-w-5xl mx-auto flex flex-col h-full flex-1">
        
        {/* Header Area */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8 mb-16">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-dk-accent mb-4">
              {isWorking ? 'Active Sequence' : 'System Standby'}
            </p>
            <h2 className="font-display italic text-5xl md:text-7xl text-dk-silver leading-[1.1]">
              {phase === 'idle' ? 'Ready to begin'
                : phase === 'identifying' ? 'Analyzing film roll'
                : phase === 'downloading' ? 'Developing prints'
                : phase === 'complete' ? 'Archive complete'
                : 'Pipeline paused'}
            </h2>
          </div>

          <div className="flex gap-4">
            {phase === 'idle' && ingestionStatus === 'parsed' && (
              <button
                onClick={startExtraction}
                className="h-14 px-8 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-3"
              >
                <Play weight="fill" className="w-4 h-4" /> Start Extraction
              </button>
            )}
            {isWorking && (
              <button
                onClick={pause}
                className="h-14 px-8 bg-white text-red-400 border border-black/5 rounded-full font-body text-sm hover:bg-red-50 transition-all duration-500 shadow-sm flex items-center gap-3"
              >
                <Pause weight="fill" className="w-4 h-4" /> Pause
              </button>
            )}
            {phase === 'paused' && (
              <button
                onClick={resume}
                className="h-14 px-8 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-3"
              >
                <Play weight="fill" className="w-4 h-4" /> Resume
              </button>
            )}
          </div>
        </div>

        {/* Content Area - Soft Structuralism */}
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 flex-1 h-full min-h-0">
          
          {/* Progress Metrics Container */}
          <div className="w-full lg:w-1/3 flex flex-col gap-8">
            
            {/* Phase 1 */}
            <div className="bg-white p-8 rounded-[2rem] shadow-diffused border border-black/5">
              <p className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-widest mb-6">Phase 1 / Scanning</p>
              <div className="h-2 w-full bg-dk-bg rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-dk-silver rounded-full"
                  animate={{ width: `${identifyProgress.total > 0 ? (identifyProgress.current / identifyProgress.total) * 100 : 0}%` }}
                  transition={{ ease: "easeOut", duration: 0.5 }}
                />
              </div>
              <p className="font-body text-sm text-dk-silver mt-4">
                {identifyProgress.current} <span className="text-dk-silver-dim">/ {identifyProgress.total}</span>
              </p>
            </div>

            {/* Phase 2 */}
            <div className="bg-white p-8 rounded-[2rem] shadow-diffused border border-black/5">
              <p className="font-mono text-[10px] text-dk-accent uppercase tracking-widest mb-6">Phase 2 / Developing</p>
              <div className="h-2 w-full bg-dk-bg rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-dk-accent rounded-full"
                  animate={{ width: `${downloadProgress.total > 0 ? (downloadProgress.current / downloadProgress.total) * 100 : 0}%` }}
                  transition={{ ease: "easeOut", duration: 0.5 }}
                />
              </div>
              <p className="font-body text-sm text-dk-silver mt-4">
                {downloadProgress.current} <span className="text-dk-silver-dim">/ {downloadProgress.total}</span>
              </p>
            </div>

          </div>

          {/* Activity Log - Editorial List */}
          <div className="flex-1 bg-white rounded-[2rem] shadow-diffused border border-black/5 p-8 flex flex-col overflow-hidden">
            <h3 className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em] mb-8">Recent Activity</h3>
            
            <div className="flex-1 overflow-y-auto pr-4 custom-scrollbar relative">
              <div className="space-y-4">
                <AnimatePresence initial={false}>
                  {slideshows.slice(-15).reverse().map((ss, i) => (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ ease: [0.16, 1, 0.3, 1], duration: 0.5 }}
                      key={`${ss.link.id}-${i}`}
                      className="flex items-center justify-between pb-4 border-b border-black/5 last:border-0"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-8 h-8 rounded-full bg-dk-bg flex items-center justify-center">
                          <div className="w-1.5 h-1.5 bg-dk-accent rounded-full" />
                        </div>
                        <span className="font-body text-sm text-dk-silver truncate max-w-[200px] md:max-w-sm">{ss.link.id}</span>
                      </div>
                      <span className="font-mono text-[10px] text-dk-silver-dim bg-dk-bg px-3 py-1.5 rounded-full">
                        {ss.images.length} frames
                      </span>
                    </motion.div>
                  ))}
                </AnimatePresence>
                {slideshows.length === 0 && (
                  <div className="h-full flex items-center justify-center text-dk-silver-dim font-body text-sm italic py-12">
                    Waiting for sequence initiation...
                  </div>
                )}
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
