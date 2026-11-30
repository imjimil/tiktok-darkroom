// Contact sheet (masonry) + polaroid viewer. Both index into one sorted list.

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, type PanInfo } from 'framer-motion';
import { CaretLeft, CaretRight, X } from '@phosphor-icons/react';
import { useApp } from '../store';
import { getImageUrl } from '../services/imageCache';
import { fmt, plural, spring } from './ui';

interface Photo {
  filename: string;
  postId: string;
  index: number;
  count: number;
  title?: string;
  date?: string;
}

const PAGE = 48;

export function ArchiveScreen() {
  const ledger = useApp((s) => s.ledger);
  const ids = useApp((s) => s.folderPostIds);
  const folder = useApp((s) => s.folder);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  const photos = useMemo<Photo[]>(() => {
    const records = [...ids]
      .map((id) => ledger[id])
      .filter((r) => r?.status === 'done' && r.files?.length)
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || b.postId.localeCompare(a.postId));
    return records.flatMap((r) =>
      r.files!.map((filename, index) => ({ filename, postId: r.postId, index, count: r.files!.length, title: r.title, date: r.date })),
    );
  }, [ids, ledger]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e[0].isIntersecting && setLimit((l) => Math.min(l + PAGE, photos.length)), {
      rootMargin: '800px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [photos.length, limit]);

  if (!folder) return null;

  return (
    <div>
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 md:mb-12 border-b border-black/5 pb-6 md:pb-8">
        <div>
          <p className="label text-sm mb-4">“{folder.name}”</p>
          <h1 className="t-title">Archive</h1>
        </div>
        <span className="self-start md:self-auto label tabular bg-black/5 px-4 py-2 rounded-full">
          {plural(photos.length, 'frame')} from {plural(ids.size, 'post')}
        </span>
      </header>

      {photos.length === 0 ? (
        <p className="text-dk-silver-dim">Nothing developed into this folder yet.</p>
      ) : (
        <div className="columns-2 lg:columns-3 xl:columns-4 gap-3 sm:gap-5">
          {photos.slice(0, limit).map((p, i) => (
            <div key={p.filename} className="break-inside-avoid mb-3 sm:mb-5">
              <Cell photo={p} onOpen={() => setOpen(i)} />
            </div>
          ))}
        </div>
      )}
      {limit < photos.length && <div ref={sentinel} className="h-24" />}

      <AnimatePresence>
        {open !== null && photos[open] && (
          <Polaroid photos={photos} index={open} onChange={setOpen} onClose={() => setOpen(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function useFileUrl(filename: string) {
  const folder = useApp((s) => s.folder);
  const [state, setState] = useState<{ url: string | null; missing: boolean }>({ url: null, missing: false });
  useEffect(() => {
    let live = true;
    setState({ url: null, missing: false });
    if (folder) {
      void getImageUrl(filename, (f) => folder.read(f)).then((url) => live && setState({ url, missing: !url }));
    }
    return () => {
      live = false;
    };
  }, [filename, folder]);
  return state;
}

const Cell = memo(function Cell({ photo, onOpen }: { photo: Photo; onOpen: () => void }) {
  const { url, missing } = useFileUrl(photo.filename);
  const [loaded, setLoaded] = useState(false);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Open frame ${photo.index + 1} of ${photo.count}${photo.title ? `: ${photo.title}` : ''}`}
      className="group relative block w-full rounded-2xl overflow-hidden bg-dk-surface-hover shadow-[0_10px_20px_-10px_rgba(0,0,0,0.04)] hover:shadow-diffused hover:-translate-y-1 transition-all duration-500"
    >
      {!loaded && <div className={`aspect-[3/4] ${missing ? '' : 'animate-pulse'} flex items-center justify-center`}>{missing && <span className="text-xs text-dk-silver-dim px-3">File moved</span>}</div>}
      {url && (
        <img
          src={url}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setLoaded(true)}
          className={`w-full h-auto block transition-opacity duration-700 ${loaded ? 'opacity-100' : 'opacity-0 absolute inset-0'}`}
        />
      )}
      {photo.count > 1 && photo.index === 0 && (
        <span className="absolute top-3 right-3 label text-[11px] !text-dk-silver tabular bg-white/85 backdrop-blur px-2 py-1 rounded-full border border-black/5">
          1/{photo.count}
        </span>
      )}
    </button>
  );
});

function Polaroid({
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
  const [dir, setDir] = useState(0);

  const go = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(photos.length - 1, index + delta));
      if (next === index) return;
      setDir(delta);
      onChange(next);
    },
    [index, photos.length, onChange],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60 || info.velocity.x < -500) go(1);
    else if (info.offset.x > 60 || info.velocity.x > 500) go(-1);
  };

  const date = photo.date ? new Date(photo.date.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : null;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Photo viewer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] bg-dk-bg/90 backdrop-blur-xl flex flex-col"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex items-center justify-between px-5 md:px-10 py-4">
        <span className="label tabular">
          {fmt(index + 1)} / {fmt(photos.length)}
        </span>
        <button type="button" onClick={onClose} aria-label="Close" className="group w-11 h-11 rounded-full bg-white border border-black/5 shadow-diffused flex items-center justify-center">
          <X weight="bold" className="w-4 h-4 transition-transform duration-300 group-hover:rotate-90" />
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center gap-4 px-3 md:px-10" onClick={(e) => e.target === e.currentTarget && onClose()}>
        <NavButton side="left" disabled={index === 0} onClick={() => go(-1)} />
        <AnimatePresence mode="popLayout" custom={dir} initial={false}>
          <motion.figure
            key={photo.filename}
            custom={dir}
            initial={{ opacity: 0, x: dir * 60, rotate: dir * 2 }}
            animate={{ opacity: 1, x: 0, rotate: index % 2 ? 0.6 : -0.6 }}
            exit={{ opacity: 0, x: dir * -60, rotate: dir * -2 }}
            transition={spring}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.4}
            onDragEnd={onDragEnd}
            className="bg-white p-3 pb-5 md:p-4 md:pb-7 rounded-lg shadow-lift border border-black/5 max-h-full flex flex-col cursor-grab active:cursor-grabbing"
          >
            <div className="flex-1 min-h-0 flex items-center justify-center bg-dk-surface-hover rounded">
              {missing ? (
                <p className="text-sm text-dk-silver-dim p-10">This file isn't in the folder anymore.</p>
              ) : url ? (
                <img src={url} alt={photo.title ?? ''} draggable={false} className="max-h-[66dvh] md:max-h-[70dvh] max-w-[82vw] md:max-w-[60vw] object-contain" />
              ) : (
                <div className="w-[60vw] max-w-[360px] aspect-[3/4]" />
              )}
            </div>
            <figcaption className="mt-4 px-1 max-w-[82vw] md:max-w-[60vw]">
              {photo.title && <p className="voice text-lg leading-snug line-clamp-2">{photo.title}</p>}
              <p className="label mt-1.5">
                Frame {photo.index + 1} of {photo.count}
                {date ? `, saved ${date}` : ''}
              </p>
            </figcaption>
          </motion.figure>
        </AnimatePresence>
        <NavButton side="right" disabled={index === photos.length - 1} onClick={() => go(1)} />
      </div>
      <div className="safe-bottom h-6" />
    </motion.div>
  );
}

function NavButton({ side, disabled, onClick }: { side: 'left' | 'right'; disabled: boolean; onClick: () => void }) {
  const Icon = side === 'left' ? CaretLeft : CaretRight;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === 'left' ? 'Previous' : 'Next'}
      className="group hidden md:flex w-12 h-12 shrink-0 rounded-full bg-white border border-black/5 shadow-diffused items-center justify-center disabled:opacity-30 transition-[opacity,transform] duration-300 active:scale-95"
    >
      <Icon weight="bold" className={`w-4 h-4 transition-transform duration-300 ${side === 'left' ? 'group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'}`} />
    </button>
  );
}
