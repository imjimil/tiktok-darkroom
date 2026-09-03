import { useExtractionStore } from '../../stores/useExtractionStore';
import { useIngestionStore } from '../../stores/useIngestionStore';
import { useUIStore } from '../../stores/useUIStore';
import { Play, Pause, FolderOpen, Archive, ArrowRight, BookmarkSimple, Clock, Lightning } from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'framer-motion';
import { fileSystemService } from '../../services/fileSystem';

const RATE_LIMIT_MS = 1500; // mirrors server/src/middleware/rateLimiter.ts
const PREFLIGHT_THRESHOLD = 500;

export function ExtractionPanel() {
  const phase = useExtractionStore((s) => s.phase);
  const cursorIndex = useExtractionStore((s) => s.cursorIndex);
  const totalLinks = useExtractionStore((s) => s.totalLinks);
  const savedPhotos = useExtractionStore((s) => s.savedPhotos);
  const slideshows = useExtractionStore((s) => s.slideshows);
  const outputDir = useExtractionStore((s) => s.outputDir);
  const startExtraction = useExtractionStore((s) => s.startExtraction);
  const beginStorageSelection = useExtractionStore((s) => s.beginStorageSelection);
  const pause = useExtractionStore((s) => s.pause);
  const resume = useExtractionStore((s) => s.resume);
  const shelve = useExtractionStore((s) => s.shelve);
  const setViewMode = useUIStore((s) => s.setViewMode);
  const queueScope = useIngestionStore((s) => s.queueScope);
  const isDifference = queueScope === 'difference';

  const progressPercent = totalLinks > 0 ? (cursorIndex / totalLinks) * 100 : 0;
  const isWorking = phase === 'extracting';
  const isSelectingStorage = phase === 'selecting-storage';
  const isPreflight = phase === 'preflight';
  const isPaused = phase === 'paused';

  const handleShelve = () => {
    shelve();
    setViewMode('landing');
  };

  const headerLabel = isPreflight
    ? isDifference
      ? 'Difference'
      : 'Entire export'
    : isSelectingStorage
      ? 'Awaiting configuration'
      : isWorking
        ? isDifference
          ? 'Difference'
          : 'Entire export'
        : phase === 'complete'
          ? 'System offline'
          : 'System standby';

  const headerTitle = isPreflight
    ? isDifference
      ? 'Downloading the difference'
      : 'Downloading the entire export'
    : isSelectingStorage
      ? 'Storage selection'
      : isWorking
        ? isDifference
          ? 'Developing new frames'
          : 'Developing the full set'
        : phase === 'complete'
          ? 'Archive complete'
          : 'Pipeline paused';

  return (
    <div className="min-h-[100dvh] flex flex-col px-4 py-6 md:p-16 relative overflow-hidden bg-dk-bg">
      {/* Soft Ethereal Percentage Background */}
      {!isSelectingStorage && !isPreflight && (
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none opacity-[0.03] z-0">
          <span className="font-display italic text-[50vw] text-dk-silver leading-none">
            {Math.round(progressPercent)}
          </span>
        </div>
      )}

      <div className="relative z-10 w-full max-w-5xl mx-auto flex flex-col h-full flex-1">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 md:gap-8 mb-8 md:mb-16">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-dk-accent mb-3 md:mb-4">{headerLabel}</p>
            <h2 className="font-display italic text-4xl sm:text-5xl md:text-7xl text-dk-silver leading-[1.05]">{headerTitle}</h2>
          </div>

          {!isSelectingStorage && !isPreflight && (
            <div className="flex gap-3 flex-wrap">
              {isWorking && (
                <button
                  onClick={pause}
                  className="h-14 px-8 bg-white text-red-400 border border-black/5 rounded-full font-body text-sm hover:bg-red-50 transition-all duration-500 shadow-sm flex items-center gap-3"
                >
                  <Pause weight="fill" className="w-4 h-4" /> Pause
                </button>
              )}
              {isPaused && (
                <button
                  onClick={resume}
                  className="h-14 px-8 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-3"
                >
                  <Play weight="fill" className="w-4 h-4" /> Resume
                </button>
              )}
              {(isWorking || isPaused) && (
                <button
                  onClick={handleShelve}
                  className="h-14 px-6 bg-transparent text-dk-silver-dim hover:text-dk-silver rounded-full font-body text-sm hover:bg-black/5 transition-all duration-500 flex items-center gap-2"
                  title="Save your progress and exit. You can pick up where you left off next visit."
                >
                  <BookmarkSimple weight="light" className="w-4 h-4" />
                  Shelve
                </button>
              )}
            </div>
          )}
        </div>

        {/* Content */}
        <AnimatePresence mode="wait">
          {isPreflight ? (
            <PreflightCard
              key="preflight"
              totalLinks={totalLinks}
              isDifference={isDifference}
              onContinue={beginStorageSelection}
              onCancel={() => setViewMode('ingest')}
            />
          ) : isSelectingStorage ? (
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
              <div className="w-full lg:w-1/3 flex flex-col gap-4 md:gap-8">
                <div className="bg-white p-6 md:p-8 rounded-[2rem] shadow-diffused border border-black/5 relative overflow-hidden">
                  <p className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-widest mb-6 md:mb-8">Unified pipeline progress</p>

                  <div className="h-2 w-full bg-dk-bg rounded-full overflow-hidden mb-6">
                    <motion.div
                      className="h-full bg-dk-accent rounded-full"
                      animate={{ width: `${progressPercent}%` }}
                      transition={{ ease: 'easeOut', duration: 0.5 }}
                    />
                  </div>

                  <div className="flex justify-between items-end">
                    <div>
                      <p className="font-display italic text-4xl text-dk-silver leading-none">{cursorIndex}</p>
                      <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-widest mt-2">
                        of {totalLinks} bookmarks processed
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-6 md:p-8 rounded-[2rem] shadow-diffused border border-black/5 flex flex-col items-center text-center">
                  <p className="font-display italic text-5xl md:text-6xl text-dk-accent mb-2">{savedPhotos}</p>
                  <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-widest">High-res photos saved</p>
                  {outputDir && (
                    <div className="mt-5 md:mt-6 px-4 py-2 bg-dk-bg rounded-full border border-black/5 inline-block max-w-full">
                      <p className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-widest truncate">Dest: {outputDir}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Activity Log */}
              <div className="flex-1 bg-white rounded-[2rem] shadow-diffused border border-black/5 p-6 md:p-8 flex flex-col overflow-hidden min-h-[260px]">
                <h3 className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em] mb-8">Recent activity</h3>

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
                        Waiting for sequence initiation…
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

interface PreflightCardProps {
  totalLinks: number;
  isDifference: boolean;
  onContinue: () => void;
  onCancel: () => void;
}

function PreflightCard({ totalLinks, isDifference, onContinue, onCancel }: PreflightCardProps) {
  const estimatedMinutes = Math.ceil((totalLinks * RATE_LIMIT_MS) / 60000);
  const hours = Math.floor(estimatedMinutes / 60);
  const minutes = estimatedMinutes % 60;
  const timeText =
    hours > 0
      ? `roughly ${hours} ${hours === 1 ? 'hour' : 'hours'}${minutes > 0 ? ` ${minutes} min` : ''}`
      : `roughly ${estimatedMinutes} minutes`;
  const isLargeArchive = totalLinks > PREFLIGHT_THRESHOLD * 4;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="flex-1 flex items-center justify-center"
    >
      <div className="w-full max-w-3xl bg-white shadow-diffused rounded-[2.5rem] border border-black/5 p-6 md:p-14">
        <p className="font-mono text-[9px] text-dk-accent uppercase tracking-[0.2em] mb-4">
          {isDifference ? 'Difference only' : 'Entire export'}
        </p>
        <h3 className="font-display italic text-3xl md:text-5xl text-dk-silver leading-tight mb-8">
          {isDifference ? (
            <>
              {totalLinks.toLocaleString()} new {totalLinks === 1 ? 'post' : 'posts'} — not in the older
              export.
            </>
          ) : (
            <>
              You&apos;ve got <span className="text-dk-accent">{totalLinks.toLocaleString()}</span>{' '}
              posts in this export.
            </>
          )}
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
          <div className="bg-dk-bg rounded-[1.5rem] p-6 border border-black/5">
            <div className="flex items-center gap-3 mb-3">
              <Clock weight="light" className="w-5 h-5 text-dk-silver-dim" />
              <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">Estimated time</p>
            </div>
            <p className="font-display italic text-3xl text-dk-silver leading-none">{timeText}</p>
            <p className="font-body text-xs text-dk-silver-dim mt-3 leading-relaxed">
              We respect TikTok's rate limits to keep your archive accessible. One request every 1.5 seconds.
            </p>
          </div>

          <div className="bg-dk-bg rounded-[1.5rem] p-6 border border-black/5">
            <div className="flex items-center gap-3 mb-3">
              <Lightning weight="light" className="w-5 h-5 text-dk-silver-dim" />
              <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">It's safe to interrupt</p>
            </div>
            <p className="font-display italic text-3xl text-dk-silver leading-none">Pause anytime</p>
            <p className="font-body text-xs text-dk-silver-dim mt-3 leading-relaxed">
              Progress is saved every 10 links. Close the tab; you'll be offered a resume on next visit.
            </p>
          </div>
        </div>

        {isLargeArchive && (
          <div className="bg-dk-accent/10 rounded-[1.5rem] p-5 mb-8 border border-dk-accent/20">
            <p className="font-mono text-[9px] text-dk-silver uppercase tracking-[0.2em] mb-2">Recommendation</p>
            <p className="font-body text-sm text-dk-silver leading-relaxed">
              For an archive this size, choose <strong className="font-semibold">Save to Folder</strong> over the ZIP option. It's more memory-efficient and lets you browse photos as they're saved.
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={onContinue}
            className="h-14 px-8 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-3 group"
          >
            Got it, continue
            <ArrowRight weight="bold" className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </button>
          <button
            onClick={onCancel}
            className="h-14 px-6 bg-transparent text-dk-silver-dim hover:text-dk-silver rounded-full font-body text-sm hover:bg-black/5 transition-all duration-500"
          >
            Back to source
          </button>
        </div>
      </div>
    </motion.div>
  );
}
