// A job exists: developing, paused, or finished.

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Pause, Play, ArrowClockwise, ImagesSquare, WarningCircle } from '@phosphor-icons/react';
import { useApp } from '../store';
import { queueLinks, summarize } from '../services/ledger';
import { Count, DrawnCheck, Notice, Pill, Stat, plural, spring } from './ui';

export function DevelopScreen() {
  const job = useApp((s) => s.job)!;
  const running = useApp((s) => s.running);
  const stopping = useApp((s) => s.stopping);
  const current = useApp((s) => s.current);
  const thumbs = useApp((s) => s.thumbs);
  const stats = useApp((s) => s.stats);
  const notice = useApp((s) => s.notice);
  const source = useApp((s) => s.source);
  const filters = useApp((s) => s.filters);
  const ledger = useApp((s) => s.ledger);
  const folder = useApp((s) => s.folder);
  const stagedIds = useApp((s) => s.stagedIds);
  const { pause, start, closeJob, dismissNotice, setView } = useApp.getState();

  const links = useMemo(() => queueLinks(source, filters, ledger), [source, filters, ledger]);
  const sum = useMemo(() => summarize(links, ledger), [links, ledger]);
  // Failed during this job = processed (retry offered at the end).
  const remaining = useMemo(
    () =>
      links.filter((l) => {
        if (stagedIds.has(l.id)) return false;
        const r = ledger[l.id];
        if (!r) return true;
        return r.status === 'failed' && r.updatedAt < job.startedAt;
      }).length,
    [links, ledger, job.startedAt, stagedIds],
  );
  const done = Math.max(0, job.total - remaining);
  const pct = job.total > 0 ? Math.min(100, (done / job.total) * 100) : 0;
  const eta = useEta(stats, remaining, running);
  const finished = !!job.finishedAt && !running;
  const failedNow = links.filter((l) => ledger[l.id]?.status === 'failed');
  useTabProgress(running ? Math.floor(pct) : null, finished);

  if (finished) {
    return (
      <div className="flex flex-col gap-6 md:gap-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={spring}>
          <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mb-8 shadow-diffused border border-black/5">
            {sum.failed > 0 ? <WarningCircle weight="light" className="w-7 h-7 text-dk-rose" /> : <DrawnCheck className="w-8 h-8 text-dk-rose" />}
          </div>
          <h1 className="t-title">
            {sum.failed > 0 ? 'Developed, with a few misses.' : 'Every frame developed.'}
          </h1>
          <p className="lede mt-6">
            {job.destination === 'zip'
              ? `Your photos are in ${plural(job.zipPart, 'ZIP file')} in your downloads.`
              : `Your photos are in “${job.folderName ?? folder?.name ?? 'your folder'}”.`}{' '}
            Keep this export. Next time, drop it next to the new one and only the difference is developed.
          </p>
        </motion.div>

        <section className="card p-6 md:p-8 grid grid-cols-3 gap-4">
          <Stat label="Saved" value={sum.saved} accent />
          <Stat label="Videos" value={sum.videos} />
          <Stat label="Failed" value={sum.failed} />
        </section>

        {failedNow.length > 0 && (
          <details className="card p-6 md:p-8 group">
            <summary className="cursor-pointer list-none flex items-center justify-between">
              <span className="t-sub">What couldn't be saved</span>
              <span className="label group-open:hidden">Show</span>
              <span className="label hidden group-open:inline">Hide</span>
            </summary>
            <ul className="mt-5 divide-y divide-black/5">
              {failedNow.slice(0, 150).map((l) => (
                <li key={l.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-5">
                  <a href={l.url} target="_blank" rel="noreferrer" className="text-sm font-semibold underline underline-offset-4 decoration-dk-accent shrink-0">
                    Open on TikTok
                  </a>
                  <span className="text-sm text-dk-silver-dim">{ledger[l.id]?.error ?? 'Unknown error'}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-dk-silver-dim mt-4">Posts that were deleted or made private can't be saved.</p>
          </details>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          {sum.failed > 0 && (
            <Pill onClick={() => void start(job.destination)}>
              <ArrowClockwise weight="bold" className="w-4 h-4" />
              Retry {plural(sum.failed, 'post')}
            </Pill>
          )}
          {job.destination === 'folder' && folder && (
            <Pill tone={sum.failed > 0 ? 'light' : 'dark'} onClick={() => setView('archive')}>
              <ImagesSquare weight="light" className="nudge w-4 h-4" />
              View archive
            </Pill>
          )}
          <Pill tone="ghost" onClick={() => void closeJob()}>Done</Pill>
        </div>
      </div>
    );
  }

  const paused = !running;

  return (
    <div className="relative">
      {/* The giant faded percentage, as before. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 flex items-center justify-center md:pl-[300px] opacity-[0.035] z-0">
        <span className="t-num text-[48vw] md:text-[34vw]">{Math.round(pct)}</span>
      </div>

      <div className="relative z-10 flex flex-col gap-6 md:gap-8">
        {notice && <Notice onDismiss={dismissNotice}>{notice}</Notice>}

        <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
          <div>
            <p className="label text-sm mb-4 !text-dk-rose inline-flex items-center gap-2" aria-live="polite">
              {!paused && <span className="w-1.5 h-1.5 rounded-full bg-dk-rose animate-pulse" aria-hidden />}
              {stopping ? 'Pausing after this post' : paused ? 'Paused' : 'Developing'}
            </p>
            <h1 className="t-title">
              {paused ? 'Pipeline paused.' : 'Developing frames.'}
            </h1>
          </div>
          <div className="flex gap-3 flex-wrap">
            {running ? (
              <Pill tone="light" onClick={pause} disabled={stopping} className="text-dk-bad">
                <Pause weight="fill" className="w-4 h-4" />
                {stopping ? 'Pausing…' : 'Pause'}
              </Pill>
            ) : (
              <>
                <Pill onClick={() => void start(job.destination)} disabled={sum.toDownload === 0}>
                  <Play weight="fill" className="w-4 h-4" />
                  Continue
                </Pill>
                <Pill tone="ghost" onClick={() => void closeJob()}>Change settings</Pill>
              </>
            )}
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[0.85fr_1.15fr] gap-6 md:gap-8">
          <div className="flex flex-col gap-6 md:gap-8">
            <section className="card p-6 md:p-8">
              <h2 className="label mb-6">Progress</h2>
              <div className="h-2 w-full bg-dk-bg rounded-full overflow-hidden mb-6" role="progressbar" aria-valuemin={0} aria-valuemax={job.total} aria-valuenow={done} aria-label="Posts processed">
                <motion.div className="h-full bg-dk-accent rounded-full" animate={{ width: `${pct}%` }} transition={{ ease: 'easeOut', duration: 0.5 }} />
              </div>
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="t-num text-[3.25rem]"><Count value={done} /></p>
                  <p className="text-sm text-dk-silver-dim mt-2">of {plural(job.total, 'post')}</p>
                </div>
                <p className="text-sm text-dk-silver-dim text-right">{running ? eta : `${plural(remaining, 'post')} left`}</p>
              </div>
            </section>

            <section className="card p-6 md:p-8 flex flex-col items-center text-center">
              <p className="t-num text-[3.75rem] md:text-[4.5rem] text-dk-rose"><Count value={stats?.photos ?? 0} /></p>
              <p className="label mt-3">Photos saved this session</p>
              <div className="grid grid-cols-2 gap-3 w-full mt-6">
                <MiniStat label="Videos skipped" value={sum.videos} />
                <MiniStat label="Failed" value={sum.failed} warn={sum.failed > 0} />
              </div>
              <div className="mt-5 px-4 py-2 bg-dk-bg rounded-full border border-black/5 max-w-full">
                <p className="label text-xs truncate">
                  {job.destination === 'zip' ? 'Saving as ZIP parts (~80 MB)' : `Saving to ${job.folderName ?? 'your folder'}`}
                </p>
              </div>
            </section>
          </div>

          <section className="card p-6 md:p-8 flex flex-col min-h-[340px]">
            <div className="flex items-center justify-between mb-6">
              <h2 className="t-sub text-[1.0625rem]">Developing tray</h2>
              <span className="label text-xs">Newest first</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
              {Array.from({ length: 8 }, (_, i) => {
                const t = thumbs[i];
                return (
                  <div key={t?.key ?? `slot-${i}`} className={`aspect-[3/4] rounded-xl overflow-hidden bg-dk-bg border border-black/5 ${i >= 6 ? 'hidden sm:block' : ''}`}>
                    {t && <img src={t.url} alt="" className="develop w-full h-full object-cover" />}
                  </div>
                );
              })}
            </div>
            <div className="mt-6 pt-5 border-t border-black/5 min-h-[3.5rem]" aria-live="polite">
              <AnimatePresence mode="wait">
                {running && current ? (
                  <motion.p key={current.id + (current.title ?? '')} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`${current.title ? 'voice text-lg' : 'text-sm text-dk-silver-dim'} leading-snug line-clamp-2`}>
                    {current.title || 'Finding the next post…'}
                  </motion.p>
                ) : (
                  <motion.p key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-dk-silver-dim">
                    {paused ? 'Your progress is kept after every post. Closing the tab is safe.' : 'Waiting for the first frame…'}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          </section>
        </div>

        {job.destination === 'zip' && (
          <p className="text-xs text-dk-silver-dim max-w-xl">
            A ZIP part saves every ~80 MB and whenever you pause. If your browser asks to allow multiple downloads, choose Allow.
          </p>
        )}
      </div>
    </div>
  );
}

function MiniStat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="bg-dk-bg rounded-[1.25rem] border border-black/5 p-4 text-left">
      <p className="label mb-2">{label}</p>
      <p className={`t-num text-[1.75rem] ${warn ? 'text-dk-bad' : ''}`}><Count value={value} /></p>
    </div>
  );
}

function useEta(stats: { startedAt: number; postsFinished: number } | null, remaining: number, running: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, [running]);
  if (!stats || stats.postsFinished < 3) return 'Estimating…';
  const mins = Math.round(((now - stats.startedAt) / stats.postsFinished) * remaining / 60000);
  if (mins < 1) return 'Under a minute left';
  if (mins < 60) return `About ${mins} min left`;
  return `About ${Math.floor(mins / 60)} h ${mins % 60} min left`;
}

/** While developing, the tab shows progress, so you can keep working elsewhere. */
function useTabProgress(pct: number | null, finished: boolean) {
  useEffect(() => {
    const base = 'Darkroom';
    document.title = finished ? `(Done) ${base}` : pct !== null ? `(${pct}%) ${base}` : base;
    return () => {
      document.title = base;
    };
  }, [pct, finished]);
}
