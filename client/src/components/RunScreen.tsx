import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store';
import { selectLinks, summarize } from '../services/ledger';
import { Button, Notice, fmt, plural } from './ui';

export function RunScreen() {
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

  const links = useMemo(() => selectLinks(source, filters), [source, filters]);
  const sum = useMemo(() => summarize(links, ledger), [links, ledger]);
  const finished = !!job.finishedAt && !running;
  // A post failed during this job has been processed; it's retried at the end.
  const remaining = useMemo(
    () =>
      links.filter((l) => {
        if (stagedIds.has(l.id)) return false;
        const r = ledger[l.id];
        if (!r) return true;
        if (r.status === 'failed') return r.updatedAt < job.startedAt;
        return false;
      }).length,
    [links, ledger, job.startedAt, stagedIds],
  );
  const done = Math.max(0, job.total - remaining);
  const pct = job.total > 0 ? Math.min(100, (done / job.total) * 100) : 0;
  const eta = useEta(stats, remaining, running);

  if (finished) {
    return (
      <div className="flex flex-col gap-8">
        <header>
          <h1 className="font-serif text-3xl md:text-4xl tracking-tight">
            {sum.failed > 0 ? 'Finished, with a few misses' : 'All saved'}
          </h1>
          <p className="mt-3 text-muted max-w-[36rem]">
            {job.destination === 'zip'
              ? `Your photos are in ${plural(job.zipPart, 'ZIP file')} in your downloads.`
              : `Your photos are in the “${job.folderName ?? folder?.name ?? 'output'}” folder.`}
          </p>
        </header>

        <dl className="grid grid-cols-3 gap-4 border-y border-rule py-5">
          <Stat label="Posts saved" value={sum.saved} />
          <Stat label="Videos, skipped" value={sum.videos} />
          <Stat label="Couldn't download" value={sum.failed} tone={sum.failed > 0 ? 'bad' : undefined} />
        </dl>

        {sum.failed > 0 && <FailedList />}

        <div className="flex flex-col sm:flex-row gap-3">
          {sum.failed > 0 && (
            <Button onClick={() => void start(job.destination)}>Retry {plural(sum.failed, 'failed post')}</Button>
          )}
          {job.destination === 'folder' && folder && (
            <Button variant={sum.failed > 0 ? 'secondary' : 'primary'} onClick={() => setView('photos')}>
              See photos
            </Button>
          )}
          <Button variant="secondary" onClick={() => void closeJob()}>
            Done
          </Button>
        </div>
      </div>
    );
  }

  const paused = !running;

  return (
    <div className="flex flex-col gap-8">
      {notice && <Notice onDismiss={dismissNotice}>{notice}</Notice>}

      <header>
        <p className="text-muted" aria-live="polite">
          {stopping ? 'Pausing after this post…' : paused ? 'Paused' : 'Downloading'}
          {job.destination === 'folder' && job.folderName ? ` to “${job.folderName}”` : ''}
        </p>
        <h1 className="font-serif text-4xl md:text-5xl tracking-tight tabular mt-2">
          {fmt(done)} <span className="text-muted text-2xl md:text-3xl">of {fmt(job.total)} posts</span>
        </h1>
      </header>

      <div>
        <div
          className="h-2 rounded-full bg-rule overflow-hidden"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={job.total}
          aria-valuenow={done}
          aria-label="Posts processed"
        >
          <div className="h-full bg-cyan rounded-full transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <div className="flex justify-between text-sm text-muted mt-2 tabular">
          <span>{plural(remaining, 'post')} left</span>
          <span>{running ? eta : ''}</span>
        </div>
      </div>

      <ContactStrip thumbs={thumbs} running={running} />

      <p className="text-muted min-h-[1.6rem] truncate" aria-live="polite">
        {running && current ? (
          current.title ? <>Now: <span className="text-ink">{current.title}</span></> : 'Looking up the next post…'
        ) : paused && !stopping ? (
          'Progress is saved after every post. Closing this tab is safe.'
        ) : null}
      </p>

      <dl className="grid grid-cols-3 gap-4 border-y border-rule py-5">
        <Stat label="Photos this session" value={stats?.photos ?? 0} />
        <Stat label="Videos, skipped" value={sum.videos} />
        <Stat label="Failed" value={sum.failed} tone={sum.failed > 0 ? 'bad' : undefined} hint={sum.failed > 0 ? 'You can retry these at the end' : undefined} />
      </dl>

      <div className="flex flex-col sm:flex-row gap-3">
        {running ? (
          <Button variant="secondary" onClick={pause} disabled={stopping}>
            {stopping ? 'Pausing…' : 'Pause'}
          </Button>
        ) : (
          <>
            <Button onClick={() => void start(job.destination)} disabled={sum.toDownload === 0}>
              Continue downloading
            </Button>
            <Button variant="quiet" onClick={() => void closeJob()}>
              Stop and change settings
            </Button>
          </>
        )}
      </div>

      {job.destination === 'zip' && (
        <p className="text-sm text-muted max-w-[36rem]">
          ZIP files save automatically every ~80 MB and when you pause. If your browser asks to allow
          multiple downloads, choose Allow.
        </p>
      )}
    </div>
  );
}

/** The latest saved slides, each one "developing" into view as it lands. */
function ContactStrip({ thumbs, running }: { thumbs: { key: string; url: string }[]; running: boolean }) {
  const slots = 6;
  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Recently saved photos">
      {Array.from({ length: slots }, (_, i) => {
        const t = thumbs[i];
        return (
          <div key={t?.key ?? `empty-${i}`} className="aspect-[3/4] rounded-md bg-rule/60 overflow-hidden relative">
            {t ? (
              <img src={t.url} alt="" className="develop absolute inset-0 h-full w-full object-cover" />
            ) : running && i === 0 ? (
              <div className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-sheet/70 to-transparent indeterminate" />
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function FailedList() {
  const ledger = useApp((s) => s.ledger);
  const source = useApp((s) => s.source);
  const filters = useApp((s) => s.filters);
  const failed = useMemo(
    () => selectLinks(source, filters).filter((l) => ledger[l.id]?.status === 'failed'),
    [source, filters, ledger],
  );
  return (
    <details className="border-b border-rule pb-6">
      <summary className="cursor-pointer font-bold">Show what failed</summary>
      <ul className="mt-4 divide-y divide-rule">
        {failed.slice(0, 200).map((l) => (
          <li key={l.id} className="py-3 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4">
            <a href={l.url} target="_blank" rel="noreferrer" className="text-cyan underline-offset-4 hover:underline shrink-0">
              Open on TikTok
            </a>
            <span className="text-sm text-muted">{ledger[l.id]?.error ?? 'Unknown error'}</span>
          </li>
        ))}
      </ul>
      {failed.length > 200 && <p className="text-sm text-muted mt-2">And {fmt(failed.length - 200)} more.</p>}
    </details>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: number; hint?: string; tone?: 'bad' }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`font-serif text-2xl tabular mt-1 ${tone === 'bad' ? 'text-bad' : ''}`}>{fmt(value)}</dd>
      {hint && <dd className="text-sm text-muted">{hint}</dd>}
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
  if (!stats || stats.postsFinished < 3) return 'Estimating time…';
  const perPost = (now - stats.startedAt) / stats.postsFinished;
  const mins = Math.round((perPost * remaining) / 60000);
  if (mins < 1) return 'Under a minute left';
  if (mins < 60) return `About ${mins} min left`;
  const h = Math.floor(mins / 60);
  return `About ${h} h ${mins % 60} min left`;
}
