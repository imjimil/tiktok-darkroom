import { useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useIngestionStore } from '../../stores/useIngestionStore';
import type { ParsedLink, TimeRange } from '../../types';
import { resolveWindow } from '../../services/linkFilters';

interface TimeRangeFilterProps {
  links: ParsedLink[];
  earliest: number | null;
  latest: number | null;
}

const PRESETS: { id: TimeRange['preset']; label: string }[] = [
  { id: 'all', label: 'All time' },
  { id: '30d', label: 'Last 30d' },
  { id: '90d', label: 'Last 90d' },
  { id: '365d', label: 'Last year' },
  { id: 'custom', label: 'Custom' },
];

export function TimeRangeFilter({ links, earliest, latest }: TimeRangeFilterProps) {
  const config = useIngestionStore((s) => s.ingestConfig);
  const updateTimeRange = useIngestionStore((s) => s.updateTimeRange);
  const parsedLinkCount = useIngestionStore((s) => s.parsedLinks.length);

  const histogram = useMemo(() => buildHistogram(links, earliest, latest), [links, earliest, latest]);
  const window = resolveWindow(config.timeRange);

  const totalCount = links.length;

  return (
    <section className="bg-white border border-black/5 rounded-[2rem] p-6 md:p-10 shadow-diffused">
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div>
          <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">Exposure window</p>
          <h3 className="font-display italic text-2xl md:text-3xl text-dk-silver leading-tight">
            Pick the time slice to develop.
          </h3>
        </div>
      </header>

      {/* Mobile: snap-scroll horizontal chips. Desktop: wrap. */}
      <div className="flex md:flex-wrap gap-2 overflow-x-auto md:overflow-visible snap-x snap-mandatory -mx-6 md:mx-0 px-6 md:px-0 pb-1 md:pb-0 mb-5">
        {PRESETS.map((p) => {
          const active = config.timeRange.preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => updateTimeRange({ preset: p.id })}
              className={`shrink-0 snap-start relative h-9 px-4 rounded-full font-mono text-[10px] uppercase tracking-[0.18em] transition-colors duration-300 active:translate-y-[1px] ${
                active
                  ? 'text-white'
                  : 'bg-dk-bg text-dk-silver-dim hover:text-dk-silver border border-black/5'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="time-range-pill"
                  className="absolute inset-0 bg-dk-silver rounded-full"
                  transition={{ type: 'spring', stiffness: 200, damping: 28 }}
                />
              )}
              <span className="relative z-10">{p.label}</span>
            </button>
          );
        })}
      </div>

      {/* Live count delta */}
      <div className="flex items-baseline gap-3 mb-5">
        <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">In window</span>
        <CountDelta total={totalCount} matched={parsedLinkCount} />
      </div>

      {histogram && (
        <div className="mb-4">
          <div className="flex items-end gap-[2px] h-16">
            {histogram.bins.map((bin, i) => {
              const isInside = window ? bin.start >= window[0] && bin.end <= window[1] : true;
              const heightPct = histogram.peak > 0 ? Math.max(4, (bin.count / histogram.peak) * 100) : 4;
              return (
                <div
                  key={i}
                  className={`flex-1 rounded-sm transition-colors duration-500 ${
                    isInside ? 'bg-dk-silver/70' : 'bg-black/[0.04]'
                  }`}
                  style={{ height: `${heightPct}%` }}
                  title={`${bin.count} posts`}
                />
              );
            })}
          </div>
          <div className="flex justify-between mt-2">
            <span className="font-mono text-[8px] text-dk-silver-dim/70 uppercase tracking-[0.2em]">
              {formatMonth(histogram.start)}
            </span>
            <span className="font-mono text-[8px] text-dk-silver-dim/70 uppercase tracking-[0.2em]">
              {formatMonth(histogram.end)}
            </span>
          </div>
        </div>
      )}

      {parsedLinkCount === 0 && totalCount > 0 && (
        <p className="mt-4 font-body text-xs text-dk-silver-dim leading-relaxed">
          No posts in this window. Try widening the range.
        </p>
      )}

      {config.timeRange.preset === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <DateField
            label="From"
            value={toDateInput(config.timeRange.customStart)}
            onChange={(v) =>
              updateTimeRange({
                ...config.timeRange,
                customStart: fromDateInput(v),
              })
            }
          />
          <DateField
            label="To"
            value={toDateInput(config.timeRange.customEnd)}
            onChange={(v) =>
              updateTimeRange({
                ...config.timeRange,
                customEnd: fromDateInput(v, true),
              })
            }
          />
        </div>
      )}
    </section>
  );
}

function CountDelta({ total, matched }: { total: number; matched: number }) {
  return (
    <div className="flex items-baseline gap-2">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={matched}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ type: 'spring', stiffness: 200, damping: 22 }}
          className="font-display italic text-3xl text-dk-accent leading-none"
        >
          {matched.toLocaleString()}
        </motion.span>
      </AnimatePresence>
      <span className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em]">
        / {total.toLocaleString()} posts
      </span>
    </div>
  );
}

interface DateFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function DateField({ label, value, onChange }: DateFieldProps) {
  return (
    <label className="flex flex-col gap-2">
      <span className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em]">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 px-4 rounded-full border border-black/10 bg-dk-bg font-mono text-xs text-dk-silver focus:outline-none focus:border-dk-accent"
      />
    </label>
  );
}

interface Histogram {
  bins: { start: number; end: number; count: number }[];
  peak: number;
  start: number;
  end: number;
}

function buildHistogram(links: ParsedLink[], earliest: number | null, latest: number | null): Histogram | null {
  if (!earliest || !latest || links.length === 0 || earliest === latest) return null;
  const BIN_COUNT = 40;
  const span = latest - earliest;
  const binSize = span / BIN_COUNT;
  const bins = Array.from({ length: BIN_COUNT }, (_, i) => ({
    start: earliest + i * binSize,
    end: earliest + (i + 1) * binSize,
    count: 0,
  }));
  for (const link of links) {
    if (link.timestamp <= 0) continue;
    const idx = Math.min(BIN_COUNT - 1, Math.floor((link.timestamp - earliest) / binSize));
    bins[idx].count += 1;
  }
  const peak = bins.reduce((max, b) => Math.max(max, b.count), 0);
  return { bins, peak, start: earliest, end: latest };
}

function formatMonth(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
}

function toDateInput(ts: number | null | undefined): string {
  if (!ts) return '';
  return new Date(ts).toISOString().split('T')[0];
}

function fromDateInput(v: string, endOfDay = false): number | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  if (endOfDay) d.setHours(23, 59, 59, 999);
  return d.getTime();
}
