import { useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { useIngestionStore } from '../../stores/useIngestionStore';
import { useUIStore } from '../../stores/useUIStore';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import { FileCode, SpinnerGap, ArrowRight, Trash, Link, Bookmark, Clock, Heart, WarningOctagon } from '@phosphor-icons/react';

export function DropZone() {
  const { ingestFile, status, parseError, stats, fileName, clearData } = useIngestionStore();
  const { setViewMode } = useUIStore();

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
    disabled: status === 'parsing',
  });

  // Magnetic physics for the upload icon (only on desktop hover)
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const xSpring = useTransform(x, [-100, 100], [-20, 20]);
  const ySpring = useTransform(y, [-100, 100], [-20, 20]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    x.set(e.clientX - centerX);
    y.set(e.clientY - centerY);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col items-center justify-center p-4 md:p-8 w-full">
      {status === 'idle' || status === 'error' ? (
        <motion.div 
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-2xl flex flex-col items-center"
        >
          {/* Drop area */}
          <div
            {...getRootProps()}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className={`relative w-full aspect-[4/5] md:aspect-[16/9] flex flex-col items-center justify-center rounded-[2.5rem] cursor-pointer transition-darkroom overflow-hidden group
              ${isDragActive ? 'bg-dk-red/5 border border-dk-red/30' : 'bg-dk-surface/30 border border-dk-silver-dim/15 hover:bg-dk-surface hover:border-dk-silver-dim/30'}
            `}
          >
            <input {...getInputProps()} />

            <motion.div
              ref={ref}
              style={{ x: xSpring, y: ySpring }}
              transition={{ type: "spring", stiffness: 150, damping: 15, mass: 0.1 }}
              className="relative z-10 flex flex-col items-center"
            >
              <div className={`p-6 rounded-full mb-6 transition-colors duration-500 ${isDragActive ? 'bg-dk-red text-white' : 'bg-dk-surface-hover text-dk-silver-dim group-hover:text-dk-silver'}`}>
                <FileCode weight={isDragActive ? "fill" : "duotone"} className="w-12 h-12" />
              </div>
              <p className="font-mono text-sm md:text-base text-dk-silver mb-2 text-center">
                {isDragActive ? 'Release to develop' : 'Drop user_data_tiktok.json'}
              </p>
              <p className="font-mono text-[10px] text-dk-silver-dim text-center uppercase tracking-widest hidden md:block">
                Or click to browse files
              </p>
            </motion.div>

            {/* Liquid glass effect overlay on drag */}
            {isDragActive && (
              <div className="absolute inset-0 liquid-glass opacity-50 pointer-events-none" />
            )}
          </div>

          {/* Error message */}
          {status === 'error' && parseError && (
            <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="mt-6 w-full bg-dk-red/10 border border-dk-red/30 rounded-2xl p-4 flex items-start gap-3">
              <WarningOctagon className="w-5 h-5 text-dk-red shrink-0" />
              <p className="font-mono text-xs text-dk-red/90 leading-relaxed">{parseError}</p>
            </motion.div>
          )}

          {/* Instructions */}
          <div className="mt-12 w-full px-4">
            <p className="font-mono text-[10px] text-dk-silver-dim/40 uppercase tracking-widest mb-6 text-center">
              Extraction Pipeline
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-dk-silver-dim font-body">
              <div className="flex flex-col items-center text-center gap-2">
                <span className="w-8 h-8 rounded-full bg-dk-surface flex items-center justify-center font-mono text-xs text-dk-silver">01</span>
                <span>Request your <strong className="text-dk-silver font-medium">JSON format</strong> data export from TikTok settings.</span>
              </div>
              <div className="flex flex-col items-center text-center gap-2">
                <span className="w-8 h-8 rounded-full bg-dk-surface flex items-center justify-center font-mono text-xs text-dk-silver">02</span>
                <span>Extract the ZIP and upload <strong className="text-dk-silver font-medium">user_data_tiktok.json</strong> here.</span>
              </div>
              <div className="flex flex-col items-center text-center gap-2">
                <span className="w-8 h-8 rounded-full bg-dk-surface flex items-center justify-center font-mono text-xs text-dk-silver">03</span>
                <span>We bypass CORS and extract the raw, watermark-free images.</span>
              </div>
            </div>
          </div>
        </motion.div>
      ) : status === 'parsing' ? (
        <div className="flex flex-col items-center gap-6">
          <SpinnerGap className="w-10 h-10 text-dk-red animate-spin" weight="bold" />
          <p className="font-mono text-sm tracking-widest uppercase text-dk-silver-dim">Analyzing Film Roll...</p>
        </div>
      ) : (
        /* Parsed — show results (Bento Style) */
        <motion.div 
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-2xl"
        >
          <div className="bg-dk-surface/20 border border-dk-silver-dim/10 rounded-[2.5rem] p-6 md:p-10 relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute -top-40 -right-40 w-80 h-80 bg-dk-red/5 rounded-full blur-3xl pointer-events-none" />

            {/* File name */}
            <div className="flex items-center gap-3 mb-8">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-mono text-xs text-dk-silver-dim truncate">{fileName}</span>
            </div>

            {/* Stats Grid (Bento) */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
              <div className="bg-dk-surface border border-white/5 rounded-2xl p-5 flex flex-col items-center justify-center relative overflow-hidden group">
                <Link className="absolute -right-2 -bottom-2 w-12 h-12 text-white/5 group-hover:scale-110 transition-transform" weight="fill" />
                <p className="font-mono text-3xl font-bold text-dk-silver">{stats.total}</p>
                <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-widest mt-2">Total Links</p>
              </div>
              <div className="bg-dk-red/10 border border-dk-red/20 rounded-2xl p-5 flex flex-col items-center justify-center relative overflow-hidden group">
                <Bookmark className="absolute -right-2 -bottom-2 w-12 h-12 text-dk-red/10 group-hover:scale-110 transition-transform" weight="fill" />
                <p className="font-mono text-3xl font-bold text-dk-red">{stats.favorites}</p>
                <p className="font-mono text-[9px] text-dk-red/70 uppercase tracking-widest mt-2">Bookmarks</p>
              </div>
              {stats.history > 0 && (
                <div className="bg-dk-surface border border-white/5 rounded-2xl p-5 flex flex-col items-center justify-center relative overflow-hidden">
                  <Clock className="absolute -right-2 -bottom-2 w-12 h-12 text-white/5" weight="fill" />
                  <p className="font-mono text-3xl font-bold text-dk-silver-dim">{stats.history}</p>
                  <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-widest mt-2">History</p>
                </div>
              )}
              {stats.likes > 0 && (
                <div className="bg-dk-surface border border-white/5 rounded-2xl p-5 flex flex-col items-center justify-center relative overflow-hidden">
                  <Heart className="absolute -right-2 -bottom-2 w-12 h-12 text-white/5" weight="fill" />
                  <p className="font-mono text-3xl font-bold text-dk-silver-dim">{stats.likes}</p>
                  <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-widest mt-2">Likes</p>
                </div>
              )}
            </div>

            <p className="text-sm text-dk-silver-dim font-body mb-10 text-center max-w-md mx-auto leading-relaxed">
              Ready to process. We will scan these links to identify slideshows and extract the raw images to your local drive.
            </p>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => setViewMode('queue')}
                className="group relative h-12 px-8 bg-dk-silver text-dk-bg font-mono text-xs uppercase tracking-widest font-bold rounded-full overflow-hidden transition-darkroom hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <span className="relative z-10">Proceed to Extraction</span>
                <ArrowRight weight="bold" className="relative z-10 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                <div className="absolute inset-0 bg-white translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
              </button>
              
              <button
                onClick={clearData}
                className="h-12 px-8 bg-transparent border border-dk-silver-dim/30 text-dk-silver-dim font-mono text-xs uppercase tracking-widest rounded-full transition-darkroom hover:bg-dk-surface hover:text-dk-silver active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Trash weight="duotone" className="w-4 h-4" />
                Clear
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
