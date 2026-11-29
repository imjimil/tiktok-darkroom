import { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { useApp } from '../store';
import { Button, Notice, fmt, plural } from './ui';

export function SourceScreen() {
  const loadExport = useApp((s) => s.loadExport);
  const loading = useApp((s) => s.loading);
  const loadError = useApp((s) => s.loadError);
  const ledger = useApp((s) => s.ledger);
  const savedCount = Object.values(ledger).filter((r) => r.status === 'done').length;

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: (files) => files[0] && void loadExport(files[0]),
    accept: { 'application/json': ['.json'] },
    multiple: false,
    noClick: true,
    disabled: loading,
  });

  return (
    <div className="flex flex-col gap-10">
      <header className="max-w-[34rem]">
        <h1 className="font-serif text-3xl md:text-4xl tracking-tight">
          Save the slideshows you bookmarked on TikTok.
        </h1>
        <p className="mt-4 text-muted">
          Add your TikTok data export and every photo slideshow you saved is downloaded to this device.
          Anything you already have is skipped, so you can come back with a newer export any time.
        </p>
      </header>

      <section
        {...getRootProps()}
        aria-label="Add your TikTok export"
        className={`rounded-xl border-2 border-dashed px-6 py-10 md:py-14 transition-colors ${
          isDragActive ? 'border-cyan bg-cyan-wash' : 'border-rule bg-sheet'
        }`}
      >
        <input {...getInputProps()} />
        {loading ? (
          <div className="flex items-center gap-3" role="status">
            <span className="h-5 w-5 rounded-full border-2 border-cyan border-t-transparent animate-spin" />
            Reading your export…
          </div>
        ) : (
          <div className="flex flex-col md:flex-row md:items-center gap-5 md:gap-8">
            <div className="flex-1">
              <p className="font-serif text-xl">
                {isDragActive ? 'Drop it here' : 'Drop your export file here'}
              </p>
              <p className="text-sm text-muted mt-1">
                The file is usually called <code className="font-sans font-bold">user_data_tiktok.json</code>.
                It never leaves your device.
              </p>
            </div>
            <Button onClick={open} className="w-full md:w-auto">
              Choose file
            </Button>
          </div>
        )}
      </section>

      {loadError && <Notice tone="error">{loadError}</Notice>}

      {savedCount > 0 && (
        <p className="text-muted">
          This device remembers {plural(savedCount, 'post')} you've already saved. They'll be skipped.
        </p>
      )}

      <details className="group border-t border-rule pt-6">
        <summary className="cursor-pointer font-bold list-none flex items-center justify-between">
          How do I get my export?
          <span className="text-muted group-open:rotate-45 transition-transform text-xl leading-none" aria-hidden>
            +
          </span>
        </summary>
        <ol className="mt-4 ml-5 list-decimal space-y-2 text-muted max-w-[36rem]">
          <li>In TikTok, open Settings and privacy, then Account, then Download your data.</li>
          <li>
            Choose <strong className="text-ink">JSON</strong> as the file format and request the data.
          </li>
          <li>TikTok takes a few hours to a few days. When it's ready, download the ZIP and unzip it.</li>
          <li>Add the JSON file inside it here.</li>
        </ol>
      </details>

      <CreatorLookup />
    </div>
  );
}

function CreatorLookup() {
  const loadCreator = useApp((s) => s.loadCreator);
  const loading = useApp((s) => s.loading);
  const [handle, setHandle] = useState('');
  const [scanned, setScanned] = useState<number | null>(null);
  const clean = handle.trim().replace(/^@+/, '').toLowerCase();
  const valid = /^[a-z0-9._]{2,24}$/.test(clean);

  return (
    <details className="group border-t border-rule pt-6">
      <summary className="cursor-pointer font-bold list-none flex items-center justify-between">
        Download from a creator's profile instead
        <span className="text-muted group-open:rotate-45 transition-transform text-xl leading-none" aria-hidden>
          +
        </span>
      </summary>
      <form
        className="mt-4 flex flex-col sm:flex-row gap-3 max-w-[36rem]"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          setScanned(0);
          await loadCreator(clean, setScanned);
          setScanned(null);
        }}
      >
        <label className="flex-1">
          <span className="sr-only">TikTok username</span>
          <input
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
            placeholder="@username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="h-12 w-full rounded-lg border border-rule bg-sheet px-4 placeholder:text-muted/70 focus:border-cyan outline-none"
          />
        </label>
        <Button type="submit" variant="secondary" disabled={!valid || loading}>
          {scanned !== null ? `Found ${fmt(scanned)} posts…` : 'Find posts'}
        </Button>
      </form>
      <p className="text-sm text-muted mt-2">Public profiles only. Up to the latest 800 posts.</p>
    </details>
  );
}
