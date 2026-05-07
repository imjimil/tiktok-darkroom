import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BookmarkSimple, Trash, ShieldCheck } from '@phosphor-icons/react';
import type { PersistedSession } from '../../types';
import { useIngestionStore } from '../../stores/useIngestionStore';
import { useExtractionStore } from '../../stores/useExtractionStore';
import { useUIStore } from '../../stores/useUIStore';
import { clearSession, loadDirHandle, verifyDirHandle } from '../../services/sessionStore';
import { fileSystemService } from '../../services/fileSystem';

interface ResumePromptProps {
  session: PersistedSession;
}

export function ResumePrompt({ session }: ResumePromptProps) {
  const hydrateIngestion = useIngestionStore((s) => s.hydrate);
  const hydrateExtraction = useExtractionStore((s) => s.hydrate);
  const setViewMode = useUIStore((s) => s.setViewMode);
  const [busy, setBusy] = useState(false);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const handleResume = async () => {
    if (busy) return;
    setBusy(true);
    setPermissionError(null);

    hydrateIngestion({ parsedLinks: session.parsedLinks, fileName: session.fileName });
    hydrateExtraction(session);

    // Restore the storage method's runtime state.
    if (session.storageMethod === 'native') {
      const handle = await loadDirHandle();
      if (handle) {
        const granted = await verifyDirHandle(handle);
        if (granted) {
          fileSystemService.setDirHandle(handle);
        } else {
          setPermissionError(
            'Could not re-acquire write permission for your output folder. You will need to pick it again.',
          );
          // Drop them into storage selection so they can re-pick.
          useExtractionStore.setState({ phase: 'selecting-storage', storageMethod: null });
          setViewMode('queue');
          setBusy(false);
          return;
        }
      } else {
        setPermissionError('Output folder reference was lost. Please pick it again.');
        useExtractionStore.setState({ phase: 'selecting-storage', storageMethod: null });
        setViewMode('queue');
        setBusy(false);
        return;
      }
    } else if (session.storageMethod === 'zip') {
      // ZIP method: prior chunks already downloaded. New downloads will become
      // _part2, _part3, etc. We can't know the precise prior chunk index, so
      // start fresh — the suffix will simply increment from there.
      fileSystemService.forceZipFallback();
    }

    setViewMode('queue');
    setBusy(false);
  };

  const handleShelve = () => {
    // Keep session intact; just go to landing. They can come back later.
    setViewMode('landing');
  };

  const handleDiscard = async () => {
    if (busy) return;
    setBusy(true);
    await clearSession();
    fileSystemService.detach();
    setViewMode('landing');
    setBusy(false);
  };

  const elapsed = formatRelativeTime(session.lastActivityAt);
  const linksProcessed = session.cursorIndex;
  const totalLinks = session.totalLinks || session.parsedLinks.length;
  const progressPercent = totalLinks > 0 ? Math.round((linksProcessed / totalLinks) * 100) : 0;

  return (
    <div className="min-h-[100dvh] w-full bg-dk-bg overflow-x-hidden relative flex flex-col justify-between">
      {/* Soft Ethereal Background Graphic */}
      <div className="absolute top-0 left-0 w-3/4 h-[80vh] bg-gradient-radial from-dk-accent/15 to-transparent opacity-60 pointer-events-none blur-3xl rounded-full -translate-x-1/4 -translate-y-1/4" />

      {/* Header */}
      <header className="w-full p-8 md:p-12 flex justify-between items-center relative z-10">
        <h1 className="font-display italic text-2xl md:text-3xl text-dk-silver">Darkroom</h1>
        <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm border border-black/5">
          <ShieldCheck weight="fill" className="text-dk-silver-dim w-4 h-4" />
          <span className="font-mono text-[9px] uppercase tracking-widest text-dk-silver-dim">Session shelved</span>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 flex items-center px-6 md:px-16 py-12 relative z-10 max-w-5xl mx-auto w-full">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 100, damping: 20 }}
          className="w-full"
        >
          <div className="mb-4">
            <span className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em] bg-white px-4 py-2 rounded-full shadow-sm border border-black/5 inline-flex items-center gap-2">
              <BookmarkSimple weight="light" className="w-3 h-3" />
              Last seen {elapsed}
            </span>
          </div>

          <h2 className="font-display italic text-5xl md:text-7xl lg:text-8xl text-dk-silver leading-[0.95] tracking-tight mb-8">
            Pick up where<br />
            you left off.
          </h2>

          <p className="font-body text-base md:text-lg text-dk-silver-dim max-w-xl leading-relaxed mb-12">
            We saved your progress to this device. Your bookmarks, queue, and any photos already developed are still here.
          </p>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-6 md:gap-12 mb-12 max-w-2xl">
            <div className="flex flex-col">
              <p className="font-display italic text-4xl md:text-5xl text-dk-silver leading-none">
                {linksProcessed.toLocaleString()}
                <span className="text-dk-silver-dim/40 text-2xl md:text-3xl">/{totalLinks.toLocaleString()}</span>
              </p>
              <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mt-3">Links processed</p>
            </div>
            <div className="flex flex-col">
              <p className="font-display italic text-4xl md:text-5xl text-dk-accent leading-none">
                {session.savedPhotos.toLocaleString()}
              </p>
              <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mt-3">Photos saved</p>
            </div>
            <div className="flex flex-col">
              <p className="font-display italic text-4xl md:text-5xl text-dk-silver leading-none">
                {progressPercent}<span className="text-dk-silver-dim/40 text-2xl md:text-3xl">%</span>
              </p>
              <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mt-3">Complete</p>
            </div>
          </div>

          {permissionError && (
            <div className="mb-8 bg-white shadow-diffused rounded-[1.5rem] p-5 max-w-xl border border-black/5">
              <p className="font-mono text-[10px] text-red-400 uppercase tracking-widest mb-2">Permission required</p>
              <p className="font-body text-sm text-dk-silver">{permissionError}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            <button
              onClick={handleResume}
              disabled={busy}
              className="h-16 px-10 bg-dk-silver text-white rounded-full font-body text-base hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-4 group disabled:opacity-50 disabled:cursor-wait"
            >
              {busy ? 'Resuming…' : 'Resume extraction'}
              {!busy && <ArrowRight weight="bold" className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
            </button>
            <button
              onClick={handleShelve}
              disabled={busy}
              className="h-16 px-8 bg-white text-dk-silver rounded-full font-body text-sm hover:bg-dk-bg border border-black/5 transition-all duration-500 disabled:opacity-50"
            >
              Decide later
            </button>
            <button
              onClick={handleDiscard}
              disabled={busy}
              className="h-16 px-6 bg-transparent text-dk-silver-dim rounded-full font-body text-sm hover:text-red-400 transition-all duration-500 flex items-center gap-2 disabled:opacity-50"
            >
              <Trash weight="light" className="w-4 h-4" />
              Discard session
            </button>
          </div>

          {session.fileName && (
            <p className="font-mono text-[9px] text-dk-silver-dim/70 uppercase tracking-[0.2em] mt-8">
              From: {session.fileName}
            </p>
          )}
        </motion.div>
      </main>

      <footer className="w-full p-8 md:p-12 flex justify-between items-center relative z-10 border-t border-black/5">
        <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">Local-first archive</span>
        <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">All data stays on this device</span>
      </footer>
    </div>
  );
}

function formatRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return 'just now';
  if (diff < hour) {
    const mins = Math.floor(diff / minute);
    return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
  }
  if (diff < day) {
    const hrs = Math.floor(diff / hour);
    return `${hrs} ${hrs === 1 ? 'hour' : 'hours'} ago`;
  }
  const days = Math.floor(diff / day);
  return `${days} ${days === 1 ? 'day' : 'days'} ago`;
}
