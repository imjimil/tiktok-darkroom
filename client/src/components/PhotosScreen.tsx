import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store';
import { getImageUrl } from '../services/imageCache';
import { Button, fmt, plural } from './ui';

interface Photo {
  filename: string;
  postId: string;
  index: number;
  count: number;
  title?: string;
}

const PAGE = 60;

export function PhotosScreen() {
  const ledger = useApp((s) => s.ledger);
  const ids = useApp((s) => s.folderPostIds);
  const folder = useApp((s) => s.folder);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  // One list, one order — the grid and the viewer both index into this.
  const photos = useMemo<Photo[]>(() => {
    const records = [...ids]
      .map((id) => ledger[id])
      .filter((r) => r?.status === 'done' && r.files?.length)
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.postId.localeCompare(a.postId));
    return records.flatMap((r) =>
      r.files!.map((filename, index) => ({ filename, postId: r.postId, index, count: r.files!.length, title: r.title })),
    );
  }, [ids, ledger]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => {
      if (e[0].isIntersecting) setLimit((l) => Math.min(l + PAGE, photos.length));
    }, { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [photos.length]);

  if (!folder) return null;

  return (
    <div className="flex flex-col gap-8">
      <header>
        <h1 className="font-serif text-3xl md:text-4xl tracking-tight">Photos</h1>
        <p className="text-muted mt-2">
          {photos.length > 0
            ? `${plural(photos.length, 'photo')} from ${plural(ids.size, 'post')} in “${folder.name}”.`
            : `Nothing saved in “${folder.name}” yet.`}
        </p>
      </header>

      <ul className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-1.5 sm:gap-2">
        {photos.slice(0, limit).map((p, i) => (
          <li key={p.filename}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="block w-full aspect-[3/4] rounded-md overflow-hidden bg-rule/60"
              aria-label={`Open photo ${p.index + 1} of ${p.count}${p.title ? `: ${p.title}` : ''}`}
            >
              <Thumb filename={p.filename} />
            </button>
          </li>
        ))}
      </ul>
      {limit < photos.length && <div ref={sentinel} className="h-10" />}

      {open !== null && photos[open] && (
        <Viewer photos={photos} index={open} onChange={setOpen} onClose={() => setOpen(null)} />
      )}
    </div>
  );
}

function useFileUrl(filename: string) {
  const folder = useApp((s) => s.folder);
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let live = true;
    setUrl(null);
    setMissing(false);
    if (!folder) return;
    void getImageUrl(filename, (f) => folder.read(f)).then((u) => {
      if (!live) return;
      if (u) setUrl(u);
      else setMissing(true);
    });
    return () => {
      live = false;
    };
  }, [filename, folder]);
  return { url, missing };
}

function Thumb({ filename }: { filename: string }) {
  const { url, missing } = useFileUrl(filename);
  if (missing) {
    return <span className="flex h-full items-center justify-center text-sm text-muted px-2 text-center">File moved</span>;
  }
  return url ? <img src={url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /> : null;
}

function Viewer({
  photos,
  index,
  onChange,
  onClose,
}: {
  photos: Photo[];
  index: number;
  onChange: (i: number) => void;
  onClose: () => void;
}) {
  const photo = photos[index];
  const { url, missing } = useFileUrl(photo.filename);
  const dialog = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);

  const go = useCallback(
    (delta: number) => onChange(Math.max(0, Math.min(photos.length - 1, index + delta))),
    [index, photos.length, onChange],
  );

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      className="m-0 h-[100dvh] w-screen max-h-none max-w-none bg-black/95 text-white p-0 backdrop:bg-black/80"
      aria-label="Photo viewer"
    >
      <div
        className="flex h-full flex-col"
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          touchX.current = null;
        }}
      >
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <p className="text-sm text-white/70 truncate tabular">
            Slide {photo.index + 1} of {photo.count}
            {photo.title ? ` — ${photo.title}` : ''}
          </p>
          <button type="button" onClick={onClose} className="h-10 px-3 rounded-lg hover:bg-white/10 shrink-0">
            Close
          </button>
        </div>
        <div className="flex-1 min-h-0 flex items-center justify-center px-2">
          {missing ? (
            <p className="text-white/70">This file isn't in the folder anymore.</p>
          ) : url ? (
            <img src={url} alt={photo.title ?? ''} className="max-h-full max-w-full object-contain" />
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3 safe-bottom">
          <Button variant="secondary" className="!bg-white/10 !text-white !border-white/20" onClick={() => go(-1)} disabled={index === 0}>
            Previous
          </Button>
          <span className="text-sm text-white/60 tabular">
            {fmt(index + 1)} / {fmt(photos.length)}
          </span>
          <Button variant="secondary" className="!bg-white/10 !text-white !border-white/20" onClick={() => go(1)} disabled={index === photos.length - 1}>
            Next
          </Button>
        </div>
      </div>
    </dialog>
  );
}
