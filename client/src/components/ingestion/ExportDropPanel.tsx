import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { FileArrowDown, Warning, X, Sparkle } from '@phosphor-icons/react';
import { useIngestionStore } from '../../stores/useIngestionStore';
import { rankExports } from '../../services/exportDiff';

export function ExportDropPanel() {
  const ingestFiles = useIngestionStore((s) => s.ingestFiles);
  const addExportFiles = useIngestionStore((s) => s.addExportFiles);
  const removeExport = useIngestionStore((s) => s.removeExport);
  const status = useIngestionStore((s) => s.status);
  const parseError = useIngestionStore((s) => s.parseError);
  const loadedExports = useIngestionStore((s) => s.loadedExports);
  const handleMismatch = useIngestionStore((s) => s.handleMismatch);

  const parsed = status === 'parsed' && loadedExports.length > 0;

  const onDrop = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      if (parsed) void addExportFiles(files);
      else void ingestFiles(files);
    },
    [parsed, addExportFiles, ingestFiles],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/json': ['.json'] },
    multiple: true,
    disabled: status === 'parsing',
  });

  const latestId = loadedExports.length > 0 ? rankExports(loadedExports).latest.id : null;

  return (
    <div className="flex flex-col gap-4">
      <section
        {...getRootProps()}
        className={`relative bg-white border-2 border-dashed rounded-[2rem] shadow-diffused transition-all duration-500 cursor-pointer ${
          parsed ? 'p-5 md:p-6' : 'p-6 md:p-12'
        } ${
          isDragActive
            ? 'border-dk-accent bg-dk-accent/5'
            : 'border-black/10 hover:border-black/20 hover:bg-dk-bg/30'
        }`}
      >
        <input {...getInputProps()} />

        <AnimatePresence mode="wait">
          {status === 'parsing' ? (
            <motion.div
              key="parsing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center text-center py-4"
            >
              <div className="w-10 h-10 border-2 border-dk-accent border-t-transparent rounded-full animate-spin mb-4" />
              <p className="font-display italic text-2xl text-dk-silver">Processing your export…</p>
            </motion.div>
          ) : parsed ? (
            <motion.div
              key="add-more"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-4"
            >
              <div className="w-11 h-11 rounded-full bg-dk-bg border border-black/5 flex items-center justify-center shrink-0">
                <FileArrowDown weight="light" className="w-5 h-5 text-dk-silver-dim" />
              </div>
              <div className="min-w-0">
                <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-1">
                  Older export
                </p>
                <p className="font-display italic text-xl md:text-2xl text-dk-silver leading-tight">
                  Drop the JSON from last time to download only the difference.
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex flex-col md:flex-row md:items-center gap-5 md:gap-8"
            >
              <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-dk-bg border border-black/5 flex items-center justify-center shrink-0">
                <FileArrowDown weight="light" className="w-7 h-7 md:w-8 md:h-8 text-dk-silver-dim" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">
                  New export, then older
                </p>
                <h3 className="font-display italic text-2xl md:text-4xl text-dk-silver leading-tight mb-3">
                  Drop the new JSON. Add the old one.
                </h3>
                <p className="font-body text-sm text-dk-silver-dim leading-relaxed max-w-xl mb-4">
                  One file downloads the entire export. Two files — new plus the one from last time —
                  download only posts that weren&apos;t in the older dump.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-2 bg-dk-accent/10 border border-dk-accent/20 rounded-full px-3 py-1.5 font-mono text-[10px] text-dk-accent tracking-wide">
                    New · user_data_tiktok.json
                  </span>
                  <span className="inline-flex items-center gap-2 bg-dk-bg border border-black/5 rounded-full px-3 py-1.5 font-mono text-[10px] text-dk-silver-dim tracking-wide">
                    Older · user_data.json
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {loadedExports.length > 0 && (
        <ul className="flex flex-col gap-2">
          {loadedExports.map((exp, idx) => {
            const isLatest = exp.id === latestId;
            const count = exp.favorites.length + exp.likes.length;
            const paired = loadedExports.length > 1;
            return (
              <motion.li
                layout
                key={exp.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 100, damping: 20, delay: idx * 0.04 }}
                className="flex items-center gap-3 bg-white border border-black/5 rounded-[1.25rem] px-4 py-3 shadow-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[11px] text-dk-silver truncate">{exp.fileName}</p>
                  <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.16em] mt-1">
                    {count.toLocaleString()} posts
                    {exp.identity.handle ? ` · @${exp.identity.handle}` : ''}
                  </p>
                </div>
                {paired && isLatest && (
                  <span className="shrink-0 inline-flex items-center gap-1.5 bg-dk-accent/10 text-dk-accent rounded-full px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.18em]">
                    <Sparkle weight="fill" className="w-3 h-3" />
                    New export
                  </span>
                )}
                {paired && !isLatest && (
                  <span className="shrink-0 inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.18em] bg-dk-bg text-dk-silver-dim border border-black/5">
                    Older
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => void removeExport(exp.id)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-dk-silver-dim hover:text-dk-silver hover:bg-black/5 transition-colors duration-200 active:translate-y-[1px]"
                  aria-label={`Remove ${exp.fileName}`}
                >
                  <X weight="bold" className="w-3.5 h-3.5" />
                </button>
              </motion.li>
            );
          })}
        </ul>
      )}

      {handleMismatch && (
        <p className="font-body text-xs text-dk-silver-dim leading-relaxed px-1">
          These exports belong to different TikTok handles. We&apos;ll use the latest file&apos;s
          profile and still match posts by ID.
        </p>
      )}

      {parseError && (status === 'error' || parsed) && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-3 bg-red-50 border border-red-100 rounded-[1.25rem] p-5"
        >
          <Warning weight="light" className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-mono text-[9px] text-red-500 uppercase tracking-[0.2em] mb-1">
              Couldn&apos;t parse
            </p>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed">{parseError}</p>
          </div>
        </motion.div>
      )}
    </div>
  );
}
