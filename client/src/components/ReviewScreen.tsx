// Source loaded, nothing running: compare, choose, develop.

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { ArrowRight, BookmarkSimple, Heart, FolderOpen, Archive, Plus, X, Sparkle } from '@phosphor-icons/react';
import { folderSupported, useApp } from '../store';
import { baselineIds, compareExports, pendingLinks, queueLinks, selectLinks, summarize } from '../services/ledger';
import type { Destination, Filters } from '../types';
import { Chip, Notice, Pill, Segmented, Stat, fmt, plural, spring } from './ui';

const RANGES: Array<{ value: Filters['range']; label: string }> = [
  { value: 'all', label: 'All time' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
  { value: '365d', label: '1 year' },
];

export function ReviewScreen() {
  const source = useApp((s) => s.source)!;
  const filters = useApp((s) => s.filters);
  const ledger = useApp((s) => s.ledger);
  const folder = useApp((s) => s.folder);
  const remembered = useApp((s) => s.rememberedFolder);
  const notice = useApp((s) => s.notice);
  const loadError = useApp((s) => s.loadError);
  const { setFilters, start, dismissNotice } = useApp.getState();

  const canFolder = folderSupported();
  const [destination, setDestination] = useState<Destination>(canFolder ? 'folder' : 'zip');

  const selected = useMemo(() => selectLinks(source, filters), [source, filters]);
  const baseline = source.kind === 'export' ? source.baseline ?? null : null;
  const compare = useMemo(
    () => compareExports(selected, baselineIds(baseline, filters), ledger),
    [selected, baseline, filters, ledger],
  );
  const queue = useMemo(() => pendingLinks(queueLinks(source, filters, ledger), ledger), [source, filters, ledger]);
  const sum = useMemo(() => summarize(selected, ledger), [selected, ledger]);
  const minutes = Math.max(1, Math.round((queue.length * 1.4) / 60));
  const folderName = folder?.name ?? remembered?.name ?? null;

  const headline =
    queue.length === 0
      ? 'Nothing new to develop.'
      : baseline
        ? `${plural(queue.length, 'new post')} to develop.`
        : `${plural(queue.length, 'post')} to develop.`;

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header>
        <p className="eyebrow mb-3">
          {source.kind === 'export' ? (source.handle ? `@${source.handle}` : 'Your export') : `Creator @${source.handle}`}
        </p>
        <motion.h1
          key={headline}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={spring}
          className="font-display italic text-4xl sm:text-5xl md:text-6xl leading-[0.98] tracking-tight text-balance"
        >
          {headline}
        </motion.h1>
        {queue.length > 0 && (
          <p className="font-body text-dk-silver-dim mt-4">
            About {minutes < 60 ? plural(minutes, 'minute') : `${(minutes / 60).toFixed(1)} hours`}. Pause whenever you like; progress is kept.
          </p>
        )}
      </header>

      {loadError && <Notice tone="error">{loadError}</Notice>}
      {notice && <Notice onDismiss={dismissNotice}>{notice}</Notice>}

      {source.kind === 'export' ? <CompareCard compare={compare} saved={sum.saved} videos={sum.videos} failed={sum.failed} /> : (
        <section className="card p-6 md:p-8 grid grid-cols-3 gap-4">
          <Stat label="Posts found" value={selected.length} />
          <Stat label="Already saved" value={sum.saved} />
          <Stat label="To develop" value={queue.length} accent />
        </section>
      )}

      <section className="card p-6 md:p-8 flex flex-col gap-6">
        <div>
          <p className="eyebrow mb-1">Include</p>
          <h2 className="font-display italic text-2xl">What should we develop?</h2>
        </div>
        {source.kind === 'export' && (
          <div className="flex flex-wrap gap-3">
            <Chip
              checked={filters.includeFavorites}
              disabled={source.favorites.length === 0}
              onChange={(v) => setFilters({ includeFavorites: v })}
              icon={<BookmarkSimple weight={filters.includeFavorites ? 'fill' : 'light'} className="w-4 h-4" />}
              label="Bookmarks"
              count={source.favorites.length}
            />
            <Chip
              checked={filters.includeLikes}
              disabled={source.likes.length === 0}
              onChange={(v) => setFilters({ includeLikes: v })}
              icon={<Heart weight={filters.includeLikes ? 'fill' : 'light'} className="w-4 h-4" />}
              label="Likes"
              count={source.likes.length}
            />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <p className="font-body text-sm text-dk-silver-dim">{source.kind === 'export' ? 'Saved within' : 'Posted within'}</p>
          <Segmented fill id="range" label="Time range" value={filters.range} options={RANGES} onChange={(range) => setFilters({ range })} />
        </div>
      </section>

      <section className="card p-6 md:p-8 flex flex-col gap-5">
        <div>
          <p className="eyebrow mb-1">Destination</p>
          <h2 className="font-display italic text-2xl">Where should the photos go?</h2>
        </div>
        <div className={`grid gap-3 ${canFolder ? 'md:grid-cols-2' : ''}`}>
          {canFolder && (
            <DestinationCard
              active={destination === 'folder'}
              onSelect={() => setDestination('folder')}
              icon={<FolderOpen weight="light" className="w-5 h-5" />}
              title={folderName ? `“${folderName}”` : 'A folder'}
              body={folderName ? 'Photos drop straight in. Anything already there is skipped.' : 'Pick a folder. Photos drop straight in as they develop.'}
            />
          )}
          <DestinationCard
            active={destination === 'zip' || !canFolder}
            onSelect={() => setDestination('zip')}
            icon={<Archive weight="light" className="w-5 h-5" />}
            title="ZIP downloads"
            body={canFolder ? 'Saved in parts of about 80 MB.' : 'Saved in parts of about 80 MB. Keep this tab open with the screen on.'}
          />
        </div>
        {canFolder && destination === 'folder' && folderName && (
          <button type="button" onClick={() => void useApp.getState().connectFolder()} className="self-start font-body text-sm text-dk-silver-dim hover:text-dk-silver underline-offset-4 hover:underline">
            Use a different folder
          </button>
        )}
      </section>

      <ForgetHistory />

      {/* Primary action: inline on desktop, frosted sticky bar on phones. */}
      <div className="h-24 md:hidden" aria-hidden />
      <div className="fixed md:static inset-x-0 bottom-0 z-30 md:z-auto liquid-glass md:bg-transparent md:backdrop-blur-none md:border-0 md:shadow-none px-5 pt-3 safe-bottom md:p-0">
        <Pill
          className="w-full md:w-auto md:h-16 md:px-10 md:text-base"
          disabled={queue.length === 0}
          onClick={() => void start(destination)}
        >
          {queue.length === 0
            ? 'Nothing to develop'
            : destination === 'folder' && !folder && canFolder
              ? `Choose folder and develop ${fmt(queue.length)}`
              : `Develop ${plural(queue.length, 'post')}`}
          {queue.length > 0 && <ArrowRight weight="bold" className="w-4 h-4" />}
        </Pill>
      </div>
    </div>
  );
}

/** The two exports side by side, and what the difference is. */
function CompareCard({
  compare,
  saved,
  videos,
  failed,
}: {
  compare: ReturnType<typeof compareExports>;
  saved: number;
  videos: number;
  failed: number;
}) {
  const source = useApp((s) => s.source);
  const { loadExports, removeBaseline, clearSource } = useApp.getState();
  const loading = useApp((s) => s.loading);
  if (source?.kind !== 'export') return null;
  const baseline = source.baseline ?? null;

  return (
    <section className="card overflow-hidden">
      <div className="grid lg:grid-cols-2">
        <div className="p-6 md:p-8 flex flex-col gap-3 border-b lg:border-b-0 lg:border-r border-black/5">
          <p className="eyebrow mb-1">Compare</p>
          <FileRow
            badge={<span className="inline-flex items-center gap-1.5 text-dk-rose"><Sparkle weight="fill" className="w-3 h-3" />New</span>}
            name={source.fileName}
            detail={`${fmt(source.favorites.length)} bookmarks, up to ${month(source.latestAt)}`}
            onRemove={() => void clearSource()}
            removeLabel="Remove all files"
          />
          {baseline ? (
            <FileRow
              badge="Older"
              name={baseline.fileName}
              detail={`${fmt(baseline.favoriteIds.length)} bookmarks, up to ${month(baseline.latestAt)}`}
              onRemove={() => void removeBaseline()}
              removeLabel="Remove older export"
            />
          ) : (
            <AddOlder onFiles={(f) => void loadExports(f)} disabled={loading} />
          )}
        </div>

        <div className="p-6 md:p-8 bg-dk-bg/50">
          {compare ? (
            <>
              <div className="grid grid-cols-3 gap-4">
                <Stat label="New" value={compare.added} accent />
                <Stat label="In both" value={compare.inBoth} />
                <Stat label="Gone since" value={compare.removed} />
              </div>
              <p className="font-body text-sm text-dk-silver-dim leading-relaxed mt-5">
                Posts in the older export count as already downloaded.
                {compare.retrying > 0 && ` ${plural(compare.retrying, 'of them', 'of them')} failed last time on this device, so ${compare.retrying === 1 ? 'it is' : 'they are'} tried again.`}
                {compare.removed > 0 && ' Nothing you already saved is ever deleted.'}
              </p>
            </>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-4">
                <Stat label="Saved here" value={saved} />
                <Stat label="Videos" value={videos} />
                <Stat label="Failed before" value={failed} />
              </div>
              <p className="font-body text-sm text-dk-silver-dim leading-relaxed mt-5">
                Without an older export, everything is developed except what this device has already saved.
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function FileRow({
  badge,
  name,
  detail,
  onRemove,
  removeLabel,
}: {
  badge: React.ReactNode;
  name: string;
  detail: string;
  onRemove: () => void;
  removeLabel: string;
}) {
  return (
    <motion.div layout transition={spring} className="flex items-center gap-4 bg-dk-bg border border-black/5 rounded-[1.25rem] pl-5 pr-3 py-4">
      <div className="min-w-0 flex-1">
        <p className="eyebrow mb-1">{badge}</p>
        <p className="font-body font-medium text-[15px] truncate">{name}</p>
        <p className="font-body text-xs text-dk-silver-dim mt-0.5">{detail}</p>
      </div>
      <button type="button" onClick={onRemove} aria-label={removeLabel} className="w-10 h-10 rounded-full flex items-center justify-center text-dk-silver-dim hover:text-dk-silver hover:bg-black/5 shrink-0">
        <X weight="bold" className="w-4 h-4" />
      </button>
    </motion.div>
  );
}

function AddOlder({ onFiles, disabled }: { onFiles: (f: File[]) => void; disabled: boolean }) {
  const dz = useDropzone({
    onDrop: (files) => files.length && onFiles(files),
    accept: { 'application/json': ['.json'] },
    multiple: true,
    disabled,
  });
  return (
    <div
      {...dz.getRootProps()}
      className={`cursor-pointer rounded-[1.25rem] border-2 border-dashed px-5 py-4 flex items-center gap-4 transition-colors ${
        dz.isDragActive ? 'border-dk-accent bg-dk-accent/10' : 'border-black/10 hover:border-black/20 hover:bg-dk-bg'
      }`}
    >
      <input {...dz.getInputProps()} />
      <div className="w-10 h-10 rounded-full bg-white border border-black/5 flex items-center justify-center shrink-0">
        <Plus weight="bold" className="w-4 h-4" />
      </div>
      <div>
        <p className="font-body font-medium text-[15px]">Add last time's export</p>
        <p className="font-body text-xs text-dk-silver-dim mt-0.5">Then only the difference is developed.</p>
      </div>
    </div>
  );
}

function DestinationCard({
  active,
  onSelect,
  icon,
  title,
  body,
}: {
  active: boolean;
  onSelect: () => void;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onSelect}
      className={`text-left rounded-[1.5rem] border p-5 flex items-start gap-4 transition-all duration-300 ${
        active ? 'border-dk-silver bg-white shadow-diffused' : 'border-black/5 bg-dk-bg hover:bg-white'
      }`}
    >
      <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${active ? 'bg-dk-silver text-white' : 'bg-white border border-black/5 text-dk-silver-dim'}`}>
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-display italic text-xl truncate">{title}</span>
        <span className="block font-body text-sm text-dk-silver-dim mt-1 leading-relaxed">{body}</span>
      </span>
    </button>
  );
}

function ForgetHistory() {
  const [confirming, setConfirming] = useState(false);
  const count = useApp((s) => Object.keys(s.ledger).length);
  const forget = useApp((s) => s.forgetHistory);
  if (count === 0) return null;
  return (
    <div className="px-2 font-body text-sm text-dk-silver-dim">
      {confirming ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-dk-silver">Forget the {plural(count, 'post')} this device has handled, so they download again?</span>
          <button type="button" onClick={() => void forget().then(() => setConfirming(false))} className="h-10 px-4 rounded-full border border-red-200 text-dk-bad hover:bg-dk-bad hover:text-white transition-colors">
            Forget
          </button>
          <button type="button" onClick={() => setConfirming(false)} className="h-10 px-3 hover:text-dk-silver">Cancel</button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="hover:text-dk-silver underline-offset-4 hover:underline">
          Want to download everything again?
        </button>
      )}
    </div>
  );
}

function month(ts?: number): string {
  if (!ts) return 'unknown';
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}
