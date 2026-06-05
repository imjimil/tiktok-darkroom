import { useState } from 'react';
import { motion } from 'framer-motion';
import { PencilSimple, Check, UserCircle } from '@phosphor-icons/react';
import { useIngestionStore } from '../../stores/useIngestionStore';
import type { ArchiveIdentity } from '../../types';

interface ArchiveIdentityStripProps {
  identity: ArchiveIdentity;
  rawCount: number;
  filteredCount: number;
  earliest: number | null;
  latest: number | null;
}

export function ArchiveIdentityStrip({
  identity,
  rawCount,
  filteredCount,
  earliest,
  latest,
}: ArchiveIdentityStripProps) {
  const updateIdentity = useIngestionStore((s) => s.updateIdentity);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(identity.displayName ?? identity.handle ?? '');

  const commit = () => {
    const next = draft.trim();
    updateIdentity({ displayName: next.length > 0 ? next : null });
    setEditing(false);
  };

  const span = formatSpan(earliest, latest);
  const labelHandle = identity.handle ? `@${identity.handle}` : null;
  const headline = identity.displayName || labelHandle || 'Unlabeled archive';

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 100, damping: 20 }}
      className="bg-white border border-black/5 rounded-[2rem] p-8 md:p-10 shadow-diffused flex flex-col lg:flex-row gap-8 lg:gap-12 items-start lg:items-center"
    >
      <div className="flex items-start gap-5 flex-1 min-w-0">
        <div className="w-14 h-14 rounded-full bg-dk-bg border border-black/5 flex items-center justify-center shrink-0 overflow-hidden">
          {identity.avatarDataUrl ? (
            <img src={identity.avatarDataUrl} alt="" className="w-full h-full object-cover" />
          ) : (
            <UserCircle weight="light" className="w-7 h-7 text-dk-silver-dim" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">
            Archive identity
          </p>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                commit();
              }}
              className="flex items-center gap-2"
            >
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                maxLength={48}
                className="font-display italic text-3xl md:text-4xl text-dk-silver bg-transparent border-b border-dk-accent/40 focus:outline-none focus:border-dk-accent w-full max-w-[24ch]"
              />
              <button
                type="submit"
                aria-label="Save name"
                className="w-9 h-9 rounded-full bg-dk-silver text-white flex items-center justify-center active:translate-y-[1px] transition-transform"
              >
                <Check weight="bold" className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="flex items-center gap-3 group text-left"
            >
              <span className="font-display italic text-3xl md:text-4xl text-dk-silver leading-none truncate max-w-full">
                {headline}
              </span>
              <PencilSimple
                weight="light"
                className="w-4 h-4 text-dk-silver-dim opacity-0 group-hover:opacity-100 transition-opacity"
              />
            </button>
          )}
          {labelHandle && headline !== labelHandle && (
            <p className="font-mono text-[10px] text-dk-silver-dim mt-2 tracking-wider">{labelHandle}</p>
          )}
        </div>
      </div>

      <div className="flex items-end gap-8 md:gap-10 shrink-0 w-full lg:w-auto justify-between lg:justify-end">
        <Stat label="In export" value={rawCount.toLocaleString()} />
        <Stat label="After filter" value={filteredCount.toLocaleString()} accent />
        {span && <Stat label="Spanning" value={span} />}
      </div>
    </motion.section>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="flex flex-col items-start">
      <span className={`font-display italic text-3xl md:text-4xl leading-none ${accent ? 'text-dk-accent' : 'text-dk-silver'}`}>
        {value}
      </span>
      <span className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em] mt-2">{label}</span>
    </div>
  );
}

function formatSpan(earliest: number | null, latest: number | null): string | null {
  if (!earliest || !latest) return null;
  const a = new Date(earliest);
  const b = new Date(latest);
  const sameYear = a.getFullYear() === b.getFullYear();
  const fmt = (d: Date) =>
    d.toLocaleDateString(undefined, { month: 'short', year: sameYear ? undefined : '2-digit' });
  return `${fmt(a)} – ${fmt(b)}`;
}
