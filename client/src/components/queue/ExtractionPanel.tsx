import { useExtractionStore } from '../../stores/useExtractionStore';
import { Play, Pause, FolderOpen, Archive } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';
import { fileSystemService } from '../../services/fileSystem';

export function ExtractionPanel() {
  const {
    phase, cursorIndex, totalLinks, savedPhotos, slideshows,
    startExtraction, pause, resume, outputDir
  } = useExtractionStore();

  const progressPercent = totalLinks > 0 ? (cursorIndex / totalLinks) * 100 : 0;
  const isWorking = phase === 'extracting';
  const isSelectingStorage = phase === 'selecting-storage';

  return (
    <div className="min-h-[100dvh] flex flex-col p-6 md:p-16 relative overflow-hidden bg-dk-bg">
      
      {/* Soft Ethereal Percentage Background (only when extracting/paused/complete) */}
      {!isSelectingStorage && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-[0.03] z-0">
          <span className="font-display italic text-[50vw] text-dk-silver leading-none">
            {Math.round(progressPercent)}
          </span>
        </div>
      )}

      <div className="relative z-10 w-full max-w-5xl mx-auto flex flex-col h-full flex-1">
        
        {/* Header Area */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-8 mb-16">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-dk-accent mb-4">
              {isSelectingStorage ? 'Awaiting configuration'
                : isWorking ? 'Active Sequence' 
                : phase === 'complete' ? 'System Offline'
                : 'System Standby'}
            </p>
            <h2 className="font-display italic text-5xl md:text-7xl text-dk-silver leading-[1.1]">
              {isSelectingStorage ? 'Storage selection'
                : isWorking ? 'Developing prints'
                : phase === 'complete' ? 'Archive complete'
                : 'Pipeline paused'}
            </h2>
          </div>

          {!isSelectingStorage && (
            <div className="flex gap-4">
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
          )}
        </div>

        {/* Content Area */}
        <AnimatePresence mode="wait">
          {isSelectingStorage ? (
            <motion.div
              key="selecting-storage"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex-1 flex items-center justify-center"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full max-w-4xl">
                
                {fileSystemService.isNative && (
                  <button
                    onClick={() => startExtraction('native')}
                    className="group bg-white p-12 rounded-[2rem] shadow-diffused border border-black/5 hover:border-black/20 transition-all duration-500 flex flex-col items-center text-center"
                  >
                    <div className="w-16 h-16 bg-dk-bg rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
                      <FolderOpen weight="light" className="w-8 h-8 text-dk-silver" />
                    </div>
                    <h3 className="font-display italic text-3xl text-dk-silver mb-4">Save to Folder</h3>
                    <p className="font-body text-sm text-dk-silver-dim leading-relaxed">
                      Select an empty folder on your hard drive. Photos will drop directly into it as they are extracted.
                    </p>
                  </button>
                )}

                <button
                  onClick={() => startExtraction('zip')}
                  className="group bg-white p-12 rounded-[2rem] shadow-diffused border border-black/5 hover:border-black/20 transition-all duration-500 flex flex-col items-center text-center"
                >
                  <div className="w-16 h-16 bg-dk-bg rounded-full flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-500">
                    <Archive weight="light" className="w-8 h-8 text-dk-silver" />
                  </div>
                  <h3 className="font-display italic text-3xl text-dk-silver mb-4">Download as ZIP</h3>
                  <p className="font-body text-sm text-dk-silver-dim leading-relaxed">
                    Photos are bundled into 500MB ZIP chunks in your browser and automatically downloaded.
                  </p>
                </button>

              </div>
            </motion.div>
          ) : (
            <motion.div
              key="extracting"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col lg:flex-row gap-8 lg:gap-16 flex-1 h-full min-h-0"
            >
              {/* Progress Metrics Container */}
              <div className="w-full lg:w-1/3 flex flex-col gap-8">
                
                <div className="bg-white p-8 rounded-[2rem] shadow-diffused border border-black/5 relative overflow-hidden">
                  <p className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-widest mb-8">Unified Pipeline Progress</p>
                  
                  <div className="h-2 w-full bg-dk-bg rounded-full overflow-hidden mb-6">
                    <motion.div 
                      className="h-full bg-dk-accent rounded-full"
                      animate={{ width: `${progressPercent}%` }}
                      transition={{ ease: "easeOut", duration: 0.5 }}
                    />
                  </div>
                  
                  <div className="flex justify-between items-end">
                    <div>
                      <p className="font-display italic text-4xl text-dk-silver leading-none">
                        {cursorIndex}
                      </p>
                      <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-widest mt-2">of {totalLinks} links processed</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-[2rem] shadow-diffused border border-black/5 flex flex-col items-center text-center">
                  <p className="font-display italic text-6xl text-dk-accent mb-2">{savedPhotos}</p>
                  <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-widest">High-res photos saved</p>
                  {outputDir && (
                    <div className="mt-6 px-4 py-2 bg-dk-bg rounded-full border border-black/5 inline-block">
                      <p className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-widest">Dest: {outputDir}</p>
                    </div>
                  )}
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

            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
