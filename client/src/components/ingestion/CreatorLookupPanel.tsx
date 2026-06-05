import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { At, ArrowRight, UserCircle, Warning, MagnifyingGlass } from '@phosphor-icons/react';
import {
  collectCreatorPosts,
  fetchCreatorProfile,
  isValidHandle,
  normalizeHandle,
  type CollectProgress,
} from '../../services/creatorApi';
import { useIngestionStore } from '../../stores/useIngestionStore';
import type { CreatorProfile } from '../../types';
import { resolveWindow } from '../../services/linkFilters';

export function CreatorLookupPanel() {
  const ingestCreatorLinks = useIngestionStore((s) => s.ingestCreatorLinks);
  const creatorError = useIngestionStore((s) => s.creatorError);
  const setCreatorError = useIngestionStore((s) => s.setCreatorError);
  const config = useIngestionStore((s) => s.ingestConfig);

  const [input, setInput] = useState('');
  const [profile, setProfile] = useState<CreatorProfile | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [progress, setProgress] = useState<CollectProgress>({ page: 0, scanned: 0, candidates: 0 });
  const [collectedCount, setCollectedCount] = useState<number | null>(null);
  const debounceRef = useRef<number | null>(null);
  const previewAbort = useRef<AbortController | null>(null);
  const collectAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    previewAbort.current?.abort();

    const clean = normalizeHandle(input);
    if (!clean || !isValidHandle(clean)) {
      setProfile(null);
      setPreviewError(null);
      return;
    }

    debounceRef.current = window.setTimeout(() => {
      const controller = new AbortController();
      previewAbort.current = controller;
      setPreviewing(true);
      setPreviewError(null);
      setCreatorError(null);
      fetchCreatorProfile(clean, controller.signal)
        .then((p) => {
          if (controller.signal.aborted) return;
          setProfile(p);
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setProfile(null);
          setPreviewError(humanizeError(err));
        })
        .finally(() => {
          if (!controller.signal.aborted) setPreviewing(false);
        });
    }, 450);

    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [input, setCreatorError]);

  const handleCollect = async () => {
    if (!profile || collecting) return;
    const controller = new AbortController();
    collectAbort.current = controller;
    setCollecting(true);
    setProgress({ page: 0, scanned: 0, candidates: 0 });
    setCollectedCount(null);
    setCreatorError(null);

    const window = resolveWindow(config.timeRange);
    const untilTs = window?.[0] ?? null;

    try {
      const result = await collectCreatorPosts(
        profile.handle,
        {
          untilTs,
          maxPosts: 800,
          onProgress: (p) => setProgress(p),
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setCollectedCount(result.links.length);
      await ingestCreatorLinks(result.links, profile.handle);
    } catch (err: any) {
      if (!controller.signal.aborted) {
        setCreatorError(humanizeError(err));
      }
    } finally {
      if (!controller.signal.aborted) {
        setCollecting(false);
      }
    }
  };

  const handleCancel = () => {
    collectAbort.current?.abort();
    setCollecting(false);
  };

  return (
    <section className="bg-white border border-black/5 rounded-[2rem] p-6 md:p-10 shadow-diffused">
      <header className="mb-6">
        <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">Creator lookup</p>
        <h3 className="font-display italic text-2xl md:text-4xl text-dk-silver leading-tight">
          Pull slideshows from anyone public.
        </h3>
        <p className="font-body text-sm text-dk-silver-dim leading-relaxed mt-3 max-w-xl">
          Type a handle — even creators who aren't in your JSON. We respect TikTok's rate limits and only fetch public posts.
        </p>
      </header>

      <div className="flex items-stretch gap-3 mb-6">
        <div className="relative flex-1">
          <At weight="light" className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-dk-silver-dim" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/^@+/, ''))}
            placeholder="handle"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            className="w-full h-14 pl-12 pr-5 rounded-full bg-dk-bg border border-black/10 font-body text-base text-dk-silver placeholder:text-dk-silver-dim/60 focus:outline-none focus:border-dk-accent transition-colors"
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        {previewing && !profile && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-3 text-dk-silver-dim"
          >
            <MagnifyingGlass weight="light" className="w-4 h-4 animate-pulse" />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em]">Scanning…</span>
          </motion.div>
        )}

        {previewError && !profile && (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-3 bg-red-50 border border-red-100 rounded-[1.25rem] p-5"
          >
            <Warning weight="light" className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="font-body text-sm text-red-500">{previewError}</p>
          </motion.div>
        )}

        {profile && (
          <motion.div
            key="profile"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex flex-col gap-6"
          >
            <div className="flex items-center gap-4 md:gap-5 p-5 md:p-6 rounded-[1.5rem] bg-dk-bg border border-black/5">
              <div className="w-14 h-14 rounded-full bg-white border border-black/5 overflow-hidden flex items-center justify-center shrink-0">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <UserCircle weight="light" className="w-7 h-7 text-dk-silver-dim" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display italic text-xl md:text-2xl text-dk-silver truncate">{profile.nickname || `@${profile.handle}`}</p>
                <p className="font-mono text-[10px] text-dk-silver-dim tracking-wider mt-1">@{profile.handle}</p>
                {profile.bio && (
                  <p className="font-body text-xs text-dk-silver-dim/80 mt-2 line-clamp-2 max-w-lg">{profile.bio}</p>
                )}
              </div>
              <div className="hidden sm:flex flex-col items-end shrink-0">
                {profile.totalPosts !== null && (
                  <span className="font-display italic text-2xl text-dk-silver">{profile.totalPosts.toLocaleString()}</span>
                )}
                <span className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em] mt-1">posts</span>
              </div>
            </div>

            {creatorError && (
              <div className="flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-[1.25rem] p-5">
                <Warning weight="light" className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="font-body text-sm text-amber-700">{creatorError}</p>
              </div>
            )}

            {!collecting ? (
              <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
                <button
                  onClick={handleCollect}
                  className="h-14 px-7 bg-dk-silver text-white rounded-full font-body text-sm hover:bg-black transition-all duration-500 shadow-diffused flex items-center justify-center gap-3 group active:translate-y-[1px]"
                >
                  {collectedCount !== null && collectedCount > 0
                    ? `Rescan · last run found ${collectedCount}`
                    : 'Scan for slideshows'}
                  <ArrowRight weight="bold" className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </button>
                {collectedCount === 0 && (
                  <p className="font-body text-xs text-dk-silver-dim">
                    Try a longer time window — nothing matched the current filter.
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="relative flex w-2 h-2">
                      <span className="absolute inline-flex w-full h-full rounded-full bg-dk-accent opacity-75 animate-ping" />
                      <span className="relative inline-flex w-2 h-2 rounded-full bg-dk-accent" />
                    </span>
                    <span className="font-mono text-[10px] text-dk-silver-dim uppercase tracking-[0.2em] truncate">
                      Page {progress.page} · {progress.scanned} scanned · {progress.candidates} candidates
                    </span>
                  </div>
                  <div className="h-1 rounded-full bg-black/5 overflow-hidden">
                    <motion.div
                      className="h-full bg-dk-accent"
                      animate={{ width: `${Math.min(100, (progress.scanned / 800) * 100)}%` }}
                      transition={{ type: 'spring', stiffness: 100, damping: 20 }}
                    />
                  </div>
                </div>
                <button
                  onClick={handleCancel}
                  className="h-10 px-5 bg-transparent text-dk-silver-dim hover:text-dk-silver rounded-full font-body text-xs hover:bg-black/5 transition-all duration-500 self-start sm:self-auto"
                >
                  Stop
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <p className="font-mono text-[9px] text-dk-silver-dim/70 uppercase tracking-[0.2em] mt-8 leading-relaxed">
        Public posts only. Rate-limited to protect the upstream service.
      </p>
    </section>
  );
}

function humanizeError(err: any): string {
  const raw = (err?.message || String(err)).trim();
  if (/abort/i.test(raw)) return 'Scan stopped.';
  if (/not found/i.test(raw) || /\b404\b/.test(raw)) return 'Profile not found. Check the handle and try again.';
  if (/rate|429/i.test(raw)) return 'TikTok is rate-limiting us. Wait a minute and retry.';
  if (/gateway|unreachable|50[234]|52[24]/i.test(raw)) {
    return 'The TikTok gateway is having a moment. We retried a few times — try again in a minute.';
  }
  return raw || 'Something went wrong. Try again.';
}
