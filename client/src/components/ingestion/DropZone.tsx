import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useIngestionStore } from '../../stores/useIngestionStore';
import { useUIStore } from '../../stores/useUIStore';
import { useExtractionStore } from '../../stores/useExtractionStore';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight } from '@phosphor-icons/react';

export function DropZone() {
  const { ingestFile, status, parseError, stats, fileName, clearData } = useIngestionStore();
  const { setViewMode } = useUIStore();
  const startExtraction = useExtractionStore((s) => s.startExtraction);
  const phase = useExtractionStore((s) => s.phase);
  const cursorIndex = useExtractionStore((s) => s.cursorIndex);
  const totalLinks = useExtractionStore((s) => s.totalLinks);
  const savedPhotos = useExtractionStore((s) => s.savedPhotos);

  const isProcessing = phase === 'extracting' || phase === 'paused' || phase === 'selecting-storage';
  const isComplete = phase === 'complete';

  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        ingestFile(acceptedFiles[0]);
      }
    },
    [ingestFile]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/json': ['.json'] },
    multiple: false,
    disabled: status === 'parsing' || isProcessing,
    noClick: isProcessing,
    noKeyboard: isProcessing,
  });

  return (
    <div 
      {...getRootProps()}
      className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-6 md:px-16 relative"
    >
      <input {...getInputProps()} />

      {/* Soft Frosted Overlay on Drag */}
      <AnimatePresence>
        {isDragActive && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-dk-accent/10 backdrop-blur-sm z-10 pointer-events-none"
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {status === 'idle' || status === 'error' ? (
          <motion.div 
            key="idle"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, filter: 'blur(10px)', y: -20 }}
            transition={{ type: "spring", stiffness: 100, damping: 20 }}
            className="flex flex-col items-center text-center max-w-3xl z-20"
          >
            <h1 className="font-display italic text-6xl md:text-8xl lg:text-[10rem] text-dk-silver leading-[0.9] mb-8 drop-shadow-sm">
              Drop your film.
            </h1>
            
            <p className="font-body text-sm md:text-lg text-dk-silver-dim max-w-md mx-auto leading-relaxed">
              Drag your TikTok data export onto this canvas to initialize the extraction sequence.
            </p>

            {status === 'error' && parseError && (
              <div className="mt-8 bg-white shadow-diffused rounded-[2rem] p-6 max-w-md w-full border border-black/5">
                <p className="font-mono text-[10px] text-red-400 uppercase tracking-widest mb-2">Error Processing File</p>
                <p className="font-body text-sm text-dk-silver">{parseError}</p>
              </div>
            )}
          </motion.div>
        ) : status === 'parsing' ? (
          <motion.div 
            key="parsing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center z-20"
          >
            <div className="w-16 h-16 border-2 border-dk-accent border-t-transparent rounded-full animate-spin mb-8" />
            <h2 className="font-display italic text-4xl text-dk-silver animate-pulse">
              Processing...
            </h2>
          </motion.div>
        ) : (
          <motion.div 
            key="results"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 100, damping: 20 }}
            className="w-full max-w-4xl z-20"
          >
            <div className="bg-white shadow-diffused rounded-[3rem] p-8 md:p-16 border border-black/5 text-center flex flex-col items-center">
              
              <h2 className="font-display italic text-5xl md:text-7xl text-dk-silver mb-4">
                {isProcessing ? 'Pipeline running.' : isComplete ? 'Archive developed.' : 'Ready to extract.'}
              </h2>
              
              <div className={`inline-flex items-center gap-3 px-4 py-2 rounded-full mb-12 border ${
                isProcessing 
                  ? 'bg-dk-accent/10 border-dk-accent/20'
                  : 'bg-dk-bg border-black/5'
              }`}>
                {isProcessing ? (
                  <span className="relative flex w-2 h-2" aria-hidden>
                    <span className="absolute inline-flex w-full h-full rounded-full bg-dk-accent opacity-75 animate-ping" />
                    <span className="relative inline-flex w-2 h-2 rounded-full bg-dk-accent" />
                  </span>
                ) : (
                  <div className="w-2 h-2 bg-dk-accent rounded-full animate-pulse" />
                )}
                <span className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-widest">
                  {isProcessing ? `Processing ${fileName}` : fileName}
                </span>
              </div>
              
              {/* Elegant Stats - swap between parse stats and live extraction stats */}
              {isProcessing || isComplete ? (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-8 md:gap-16 w-full mb-12">
                  <div className="flex flex-col items-center">
                    <p className="font-display text-4xl text-dk-silver">{cursorIndex}<span className="text-dk-silver-dim/40">/{totalLinks || stats.total}</span></p>
                    <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.15em] mt-2">Links Processed</p>
                  </div>
                  <div className="flex flex-col items-center">
                    <p className="font-display text-4xl text-dk-accent">{savedPhotos}</p>
                    <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.15em] mt-2">Photos Saved</p>
                  </div>
                  <div className="flex flex-col items-center col-span-2 md:col-span-1">
                    <p className="font-display text-4xl text-dk-silver">{stats.total}</p>
                    <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.15em] mt-2">Total Links</p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-8 md:gap-16 w-full mb-16">
                  <div className="flex flex-col items-center">
                    <p className="font-display text-4xl text-dk-silver">{stats.total}</p>
                    <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.15em] mt-2">Total Links</p>
                  </div>
                  <div className="flex flex-col items-center">
                    <p className="font-display text-4xl text-dk-accent">{stats.favorites}</p>
                    <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.15em] mt-2">Bookmarks</p>
                  </div>
                  {stats.history > 0 && (
                    <div className="flex flex-col items-center">
                      <p className="font-display text-4xl text-dk-silver">{stats.history}</p>
                      <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.15em] mt-2">History</p>
                    </div>
                  )}
                  {stats.likes > 0 && (
                    <div className="flex flex-col items-center">
                      <p className="font-display text-4xl text-dk-silver">{stats.likes}</p>
                      <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.15em] mt-2">Likes</p>
                    </div>
                  )}
                </div>
              )}

              {isProcessing && (
                <p className="font-body text-sm text-dk-silver-dim max-w-md mx-auto leading-relaxed mb-12 -mt-4">
                  Your file is being processed. Keep this tab open—we'll save photos directly to your chosen destination as they're developed.
                </p>
              )}

              <div className="flex gap-4">
                {isProcessing ? (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setViewMode('queue');
                    }}
                    className="h-14 px-10 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-3 group"
                  >
                    Return to Pipeline
                    <ArrowRight weight="bold" className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                ) : isComplete ? (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setViewMode('contact-sheet');
                      }}
                      className="h-14 px-10 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-3 group"
                    >
                      View Archive
                      <ArrowRight weight="bold" className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        clearData();
                      }}
                      className="h-14 px-10 bg-transparent text-dk-silver-dim rounded-full font-body text-sm hover:text-dk-silver hover:bg-black/5 transition-all duration-500"
                    >
                      Start Over
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        startExtraction();
                        setViewMode('queue');
                      }}
                      className="h-14 px-10 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-lg"
                    >
                      Develop Archive
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        clearData();
                      }}
                      className="h-14 px-10 bg-transparent text-dk-silver-dim rounded-full font-body text-sm hover:text-dk-silver hover:bg-black/5 transition-all duration-500"
                    >
                      Clear
                    </button>
                  </>
                )}
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
