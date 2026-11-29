import { useMemo, useState } from 'react';
import { folderSupported, useApp } from '../store';
import { selectLinks, summarize } from '../services/ledger';
import type { Destination, Filters } from '../types';
import { Button, Check, Notice, Segmented, fmt, plural } from './ui';

const RANGES: Array<{ value: Filters['range']; label: string }> = [
  { value: 'all', label: 'All time' },
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: '365d', label: 'Last year' },
];

export function ReadyScreen() {
  const source = useApp((s) => s.source)!;
  const filters = useApp((s) => s.filters);
  const ledger = useApp((s) => s.ledger);
  const folder = useApp((s) => s.folder);
  const remembered = useApp((s) => s.rememberedFolder);
  const notice = useApp((s) => s.notice);
  const { setFilters, clearSource, start, connectFolder, dismissNotice, forgetHistory } = useApp.getState();

  const canFolder = folderSupported();
  const [destination, setDestination] = useState<Destination>(canFolder ? 'folder' : 'zip');
  const [confirmForget, setConfirmForget] = useState(false);

  const links = useMemo(() => selectLinks(source, filters), [source, filters]);
  const sum = useMemo(() => summarize(links, ledger), [links, ledger]);
  const minutes = Math.max(1, Math.round((sum.toDownload * 1.4) / 60)); // measured ~1.3s per post

  const title =
    source.kind === 'export'
      ? source.handle
        ? `@${source.handle}'s export`
        : source.fileName
      : `@${source.handle}'s posts`;

  const folderLabel = folder?.name ?? remembered?.name ?? null;

  return (
    <div className="flex flex-col gap-10">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-muted truncate">{title}</p>
          <h1 className="font-serif text-3xl md:text-4xl tracking-tight mt-1 tabular">
            {sum.toDownload > 0
              ? `${plural(sum.toDownload, 'post')} to download`
              : 'You have everything'}
          </h1>
        </div>
        <Button variant="quiet" onClick={() => void clearSource()} className="shrink-0">
          Change file
        </Button>
      </header>

      {notice && <Notice onDismiss={dismissNotice}>{notice}</Notice>}

      <dl className="grid grid-cols-3 gap-4 border-y border-rule py-5">
        <Stat label="Already saved" value={sum.saved} />
        <Stat label="Videos, skipped" value={sum.videos} />
        <Stat label="Failed before" value={sum.failed} hint={sum.failed > 0 ? 'Will be retried' : undefined} />
      </dl>

      <section className="flex flex-col gap-6">
        <h2 className="font-serif text-xl">What to include</h2>
        {source.kind === 'export' && (
          <div>
            <Check
              checked={filters.includeFavorites}
              disabled={source.favorites.length === 0}
              onChange={(v) => setFilters({ includeFavorites: v })}
              hint={`${fmt(source.favorites.length)} in this export`}
            >
              Favorites (bookmarked)
            </Check>
            <Check
              checked={filters.includeLikes}
              disabled={source.likes.length === 0}
              onChange={(v) => setFilters({ includeLikes: v })}
              hint={`${fmt(source.likes.length)} in this export`}
            >
              Liked posts
            </Check>
          </div>
        )}
        <Segmented
          label={source.kind === 'export' ? 'Saved during' : 'Posted during'}
          value={filters.range}
          options={RANGES}
          onChange={(range) => setFilters({ range })}
        />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-xl">Where to save</h2>
        {canFolder ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <DestinationOption
              active={destination === 'folder'}
              onSelect={() => setDestination('folder')}
              title="A folder"
              body={
                folderLabel
                  ? `Saving to “${folderLabel}”. Photos appear as they download.`
                  : 'Pick a folder. Photos appear in it as they download.'
              }
            />
            <DestinationOption
              active={destination === 'zip'}
              onSelect={() => setDestination('zip')}
              title="ZIP files"
              body="Downloaded in parts of about 80 MB."
            />
          </div>
        ) : (
          <p className="text-muted max-w-[36rem]">
            Photos download as ZIP files of about 80 MB each. Keep this tab open and your screen on until
            it finishes. If you leave, you can continue later.
          </p>
        )}
        {destination === 'folder' && folderLabel && (
          <Button variant="quiet" onClick={() => void connectFolder()} className="self-start">
            Use a different folder
          </Button>
        )}
      </section>

      <section className="text-sm text-muted border-t border-rule pt-6">
        {confirmForget ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-ink">
              Forget all {plural(Object.keys(ledger).length, 'post')} this device has handled, so everything downloads again?
            </span>
            <Button variant="danger" className="h-10 px-4" onClick={() => void forgetHistory().then(() => setConfirmForget(false))}>
              Forget history
            </Button>
            <Button variant="quiet" onClick={() => setConfirmForget(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <button type="button" className="hover:text-ink underline-offset-4 hover:underline" onClick={() => setConfirmForget(true)}>
            Want to download everything again?
          </button>
        )}
      </section>

      {/* Primary action — sticky on phones so it's always in reach. */}
      <div className="fixed md:static inset-x-0 bottom-0 z-20 bg-paper/95 backdrop-blur md:bg-transparent border-t border-rule md:border-0 px-4 pt-3 safe-bottom md:p-0">
        <div className="max-w-[42rem] mx-auto md:mx-0 flex flex-col md:flex-row md:items-center gap-2 md:gap-5">
          <Button
            className="w-full md:w-auto"
            disabled={sum.toDownload === 0}
            onClick={() => void start(destination)}
          >
            {sum.toDownload === 0
              ? 'Nothing new to download'
              : destination === 'folder' && !folder
                ? `Choose folder and download ${fmt(sum.toDownload)}`
                : `Download ${plural(sum.toDownload, 'post')}`}
          </Button>
          {sum.toDownload > 0 && (
            <span className="text-sm text-muted text-center md:text-left">
              About {minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 6) / 10} hours`}. You can pause any time.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-serif text-2xl tabular mt-1">{fmt(value)}</dd>
      {hint && <dd className="text-sm text-muted">{hint}</dd>}
    </div>
  );
}

function DestinationOption({
  active,
  onSelect,
  title,
  body,
}: {
  active: boolean;
  onSelect: () => void;
  title: string;
  body: string;
}) {
  return (
    <label
      className={`cursor-pointer rounded-lg border p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-cyan ${
        active ? 'border-cyan bg-cyan-wash' : 'border-rule bg-sheet hover:border-ink/30'
      }`}
    >
      <input type="radio" name="destination" className="sr-only" checked={active} onChange={onSelect} />
      <span className="flex items-center gap-2 font-bold">
        <span
          aria-hidden
          className={`h-4 w-4 rounded-full border-2 ${active ? 'border-cyan bg-cyan shadow-[inset_0_0_0_3px_rgb(var(--cyan-wash))]' : 'border-rule'}`}
        />
        {title}
      </span>
      <span className="block text-sm text-muted mt-1">{body}</span>
    </label>
  );
}
