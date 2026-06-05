// ──────────────────────────────────────────────
// ReuploadDecisionPanel
// ──────────────────────────────────────────────
// Shown when we detect that the same archive (by fingerprint) has been
// imported before — or when the chosen output folder already contains
// downloads matching this archive. Replaces the silent skip with three
// explicit choices.

import { motion } from 'framer-motion';
import { Check, Lightning, Trash, type Icon } from '@phosphor-icons/react';
import { useIngestionStore, type ReuploadDecision, type ReuploadState } from '../../stores/useIngestionStore';

interface ReuploadDecisionPanelProps {
  state: ReuploadState;
}

const OPTIONS: Array<{
  id: ReuploadDecision;
  title: string;
  body: string;
  icon: Icon;
}> = [
  {
    id: 'skip-done',
    title: 'Pick up where I left off',
    body: 'Skip anything already on disk. Only develop what is new.',
    icon: Check,
  },
  {
    id: 're-develop',
    title: 'Re-develop everything',
    body: 'Ignore previous downloads. Re-pull every image in this archive.',
    icon: Lightning,
  },
  {
    id: 'clear',
    title: 'Clear and start fresh',
    body: 'Wipe the saved manifest for this archive before downloading.',
    icon: Trash,
  },
];

export function ReuploadDecisionPanel({ state }: ReuploadDecisionPanelProps) {
  const decision = useIngestionStore((s) => s.reuploadDecision);
  const setDecision = useIngestionStore((s) => s.setReuploadDecision);

  const headline =
    state.kind === 'identical' ? "We've seen this archive before." : 'This archive overlaps an earlier import.';
  const previousImport = state.previousImportAt
    ? new Date(state.previousImportAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 100, damping: 20 }}
      className="bg-white border border-dk-accent/20 rounded-[2rem] p-6 md:p-10 shadow-diffused"
    >
      <header className="mb-6">
        <p className="font-mono text-[9px] text-dk-accent uppercase tracking-[0.2em] mb-2">Recognized archive</p>
        <h3 className="font-display italic text-2xl md:text-3xl text-dk-silver leading-tight">{headline}</h3>
        <p className="font-body text-sm text-dk-silver-dim leading-relaxed mt-3 max-w-xl">
          {state.previousFileName ? (
            <>
              You imported <span className="font-mono text-[11px] text-dk-silver">{state.previousFileName}</span>
              {previousImport ? <> on {previousImport}.</> : '.'}{' '}
            </>
          ) : null}
          {state.alreadyOnDiskCount > 0 ? (
            <>
              <span className="font-mono text-[11px] text-dk-silver">{state.alreadyOnDiskCount.toLocaleString()}</span>{' '}
              photos are already saved to disk. Pick what to do next.
            </>
          ) : (
            'Pick what to do next.'
          )}
        </p>
      </header>

      <div role="radiogroup" aria-label="Re-upload decision" className="flex flex-col gap-3">
        {OPTIONS.map((opt) => {
          const active = decision === opt.id;
          const Icon = opt.icon;
          return (
            <button
              key={opt.id}
              role="radio"
              aria-checked={active}
              onClick={() => setDecision(opt.id)}
              className={`text-left rounded-[1.25rem] border p-5 transition-all duration-300 flex items-start gap-4 ${
                active
                  ? 'border-dk-accent bg-dk-accent/5 shadow-sm'
                  : 'border-black/5 bg-dk-bg hover:border-black/10 hover:bg-white'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  active ? 'bg-dk-accent text-white' : 'bg-white text-dk-silver-dim border border-black/5'
                }`}
              >
                <Icon weight="light" className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display italic text-lg text-dk-silver leading-tight">{opt.title}</p>
                <p className="font-body text-xs text-dk-silver-dim leading-relaxed mt-1">{opt.body}</p>
              </div>
              <div
                className={`w-4 h-4 rounded-full border-2 mt-1.5 shrink-0 transition-colors ${
                  active ? 'border-dk-accent bg-dk-accent' : 'border-black/15'
                }`}
              />
            </button>
          );
        })}
      </div>
    </motion.section>
  );
}
