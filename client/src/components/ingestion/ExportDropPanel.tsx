import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { FileArrowDown, Warning } from '@phosphor-icons/react';
import { useIngestionStore } from '../../stores/useIngestionStore';

export function ExportDropPanel() {
  const ingestFile = useIngestionStore((s) => s.ingestFile);
  const status = useIngestionStore((s) => s.status);
  const parseError = useIngestionStore((s) => s.parseError);

  const onDrop = useCallback(
    (files: File[]) => {
      if (files.length > 0) ingestFile(files[0]);
    },
    [ingestFile],
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/json': ['.json'] },
    multiple: false,
    disabled: status === 'parsing',
  });

  return (
    <section
      {...getRootProps()}
      className={`relative bg-white border-2 border-dashed rounded-[2rem] p-6 md:p-12 shadow-diffused transition-all duration-500 cursor-pointer ${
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
            className="flex flex-col items-center text-center py-6"
          >
            <div className="w-12 h-12 border-2 border-dk-accent border-t-transparent rounded-full animate-spin mb-6" />
            <p className="font-display italic text-2xl text-dk-silver">Processing your export…</p>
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
              <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">Your data export</p>
              <h3 className="font-display italic text-2xl md:text-4xl text-dk-silver leading-tight mb-3">
                Drop your TikTok export.
              </h3>
              <p className="font-body text-sm text-dk-silver-dim leading-relaxed max-w-xl mb-4">
                Stays in your browser. We read it locally to find your saved and liked posts.
              </p>
              <span className="inline-flex items-center gap-2 bg-dk-bg border border-black/5 rounded-full px-3 py-1.5 font-mono text-[10px] text-dk-silver-dim tracking-wide max-w-full">
                <span className="w-1 h-1 rounded-full bg-dk-accent" />
                <span className="truncate">user_data_tiktok.json</span>
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {parseError && status === 'error' && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 flex items-start gap-3 bg-red-50 border border-red-100 rounded-[1.25rem] p-5"
        >
          <Warning weight="light" className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-mono text-[9px] text-red-500 uppercase tracking-[0.2em] mb-1">Couldn't parse</p>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed">{parseError}</p>
          </div>
        </motion.div>
      )}
    </section>
  );
}
