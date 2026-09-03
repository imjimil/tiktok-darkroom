import { motion } from 'framer-motion';
import { ArrowRight, BookmarkSimple, Heart, Sparkle, Clock, MinusCircle } from '@phosphor-icons/react';
import type { DiffResult, ParsedLink } from '../../types';

interface DiffReviewPanelProps {
  diff: DiffResult;
  filteredCount: number;
  onDevelopDelta: () => void;
  onDevelopAll: () => void;
}

export function DiffReviewPanel({ diff, filteredCount, onDevelopDelta, onDevelopAll }: DiffReviewPanelProps) {
  const newCount = diff.added.length;
  const previousLabel =
    diff.baselineKind === 'files'
      ? diff.baselineFileNames.length === 1
        ? `vs ${diff.baselineFileNames[0]}`
        : `vs ${diff.baselineFileNames.length} older exports`
      : diff.previousImportAt
        ? `Last import ${formatRelative(diff.previousImportAt)}`
        : 'Previous import on this device';

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 100, damping: 20 }}
      className="bg-white border border-black/5 rounded-[2rem] shadow-diffused overflow-hidden"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.2fr]">
        <div className="p-8 md:p-10 border-b lg:border-b-0 lg:border-r border-black/5 flex flex-col gap-8">
          <div>
            <p className="font-mono text-[9px] text-dk-accent uppercase tracking-[0.2em] mb-2">
              Difference only
            </p>
            <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-3">
              {previousLabel}
            </p>
            <h3 className="font-display italic text-3xl md:text-4xl text-dk-silver leading-tight">
              {newCount > 0
                ? <>{newCount.toLocaleString()} {newCount === 1 ? 'post' : 'posts'} not in the older export.</>
                : 'Nothing new to download.'}
            </h3>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed mt-3 max-w-md">
              The primary button pulls only these. Entire export still scans everything — already-saved files are skipped if you pick the same folder.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <DiffStat
              icon={<Sparkle weight="fill" className="w-4 h-4 text-dk-accent" />}
              label="New"
              value={newCount}
              accent
            />
            <DiffStat
              icon={<BookmarkSimple weight="light" className="w-4 h-4 text-dk-silver-dim" />}
              label="Already archived"
              value={diff.unchanged}
            />
            <DiffStat
              icon={<MinusCircle weight="light" className="w-4 h-4 text-dk-silver-dim" />}
              label="No longer in export"
              value={diff.removed.length}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={onDevelopDelta}
              disabled={newCount === 0}
              className="h-14 px-7 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center gap-3 group disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {newCount > 0
                ? <>Download the difference ({newCount.toLocaleString()})</>
                : 'Nothing to download'}
              {newCount > 0 && <ArrowRight weight="bold" className="w-4 h-4 group-hover:translate-x-1 transition-transform" />}
            </button>
            <button
              onClick={onDevelopAll}
              className="h-14 px-6 bg-transparent text-dk-silver-dim hover:text-dk-silver rounded-full font-body text-sm hover:bg-black/5 transition-all duration-500"
              title="Queue the entire latest export. Already-saved files are still skipped if you pick the same folder."
            >
              Entire export ({filteredCount.toLocaleString()})
            </button>
          </div>

          {diff.removed.length > 0 && (
            <p className="font-body text-xs text-dk-silver-dim/80 leading-relaxed">
              We leave previously downloaded files alone — removing entries from your export never deletes anything from disk.
            </p>
          )}
        </div>

        <div className="p-8 md:p-10 bg-dk-bg/40 flex flex-col min-h-[280px]">
          <div className="flex items-center justify-between mb-6">
            <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">
              {diff.baselineKind === 'files' ? 'Only in the new export' : 'Only since last import'}
            </p>
            <span className="font-mono text-[10px] text-dk-silver-dim">
              {newCount > 0 ? `Showing ${Math.min(newCount, 30)} of ${newCount.toLocaleString()}` : '—'}
            </span>
          </div>

          {newCount === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center">
              <div>
                <Clock weight="light" className="w-7 h-7 text-dk-silver-dim/60 mx-auto mb-3" />
                <p className="font-body text-sm text-dk-silver-dim">Come back after you've saved a few more posts.</p>
              </div>
            </div>
          ) : (
            <ul className="flex-1 overflow-y-auto pr-2 space-y-2 custom-scrollbar">
              {diff.added.slice(0, 30).map((link) => (
                <DiffRow key={link.id} link={link} />
              ))}
            </ul>
          )}
        </div>
      </div>
    </motion.section>
  );
}

interface DiffStatProps {
  icon: React.ReactNode;
  label: string;
  value: number;
  accent?: boolean;
}

function DiffStat({ icon, label, value, accent }: DiffStatProps) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        {icon}
        <span className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em]">{label}</span>
      </div>
      <span className={`font-display italic text-3xl leading-none ${accent ? 'text-dk-accent' : 'text-dk-silver'}`}>
        {value.toLocaleString()}
      </span>
    </div>
  );
}

function DiffRow({ link }: { link: ParsedLink }) {
  const SourceIcon = link.source === 'likes' ? Heart : BookmarkSimple;
  return (
    <li className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl bg-white/60 border border-black/5">
      <div className="flex items-center gap-3 min-w-0">
        <SourceIcon weight="light" className="w-3.5 h-3.5 text-dk-silver-dim shrink-0" />
        <span className="font-mono text-[11px] text-dk-silver truncate">{link.id}</span>
      </div>
      <span className="font-mono text-[9px] text-dk-silver-dim/70 tracking-wider shrink-0">
        {formatShortDate(link.timestamp)}
      </span>
    </li>
  );
}

function formatShortDate(ts: number): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' });
}

function formatRelative(ts: number): string {
  const diff = Date.now() - ts;
  const day = 24 * 60 * 60 * 1000;
  if (diff < day) return 'today';
  if (diff < 7 * day) return `${Math.floor(diff / day)}d ago`;
  if (diff < 30 * day) return `${Math.floor(diff / (7 * day))}w ago`;
  return `${Math.floor(diff / (30 * day))}mo ago`;
}
