import { motion } from 'framer-motion';
import { BookmarkSimple, Heart, Warning } from '@phosphor-icons/react';
import { useIngestionStore } from '../../stores/useIngestionStore';

interface FilmGateTogglesProps {
  favoritesCount: number;
  likesCount: number;
  favoritesWindowed: number;
  likesWindowed: number;
}

export function FilmGateToggles({
  favoritesCount,
  likesCount,
  favoritesWindowed,
  likesWindowed,
}: FilmGateTogglesProps) {
  const config = useIngestionStore((s) => s.ingestConfig);
  const updateConfig = useIngestionStore((s) => s.updateConfig);

  const likesHeavy = likesCount > 5000;

  return (
    <section className="bg-white border border-black/5 rounded-[2rem] p-8 md:p-10 shadow-diffused">
      <header className="flex items-center justify-between mb-8">
        <div>
          <p className="font-mono text-[9px] text-dk-silver-dim uppercase tracking-[0.2em] mb-2">Film gate</p>
          <h3 className="font-display italic text-2xl md:text-3xl text-dk-silver leading-tight">
            What rolls through the developer?
          </h3>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <GateRow
          icon={<BookmarkSimple weight="light" className="w-5 h-5" />}
          label="Favorites"
          help="Posts you bookmarked. Default on."
          active={config.includeFavorites}
          total={favoritesCount}
          inWindow={favoritesWindowed}
          onToggle={(v) => updateConfig({ includeFavorites: v })}
        />
        <GateRow
          icon={<Heart weight="light" className="w-5 h-5" />}
          label="Likes"
          help="Every post you ever liked. Often much larger."
          active={config.includeLikes}
          total={likesCount}
          inWindow={likesWindowed}
          onToggle={(v) => updateConfig({ includeLikes: v })}
          disabled={likesCount === 0}
        />
      </div>

      {config.includeLikes && likesHeavy && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 flex items-start gap-3 bg-dk-accent/10 border border-dk-accent/20 rounded-[1.25rem] p-5"
        >
          <Warning weight="light" className="w-5 h-5 text-dk-accent shrink-0 mt-0.5" />
          <div>
            <p className="font-mono text-[9px] text-dk-silver uppercase tracking-[0.2em] mb-1">Heads up</p>
            <p className="font-body text-sm text-dk-silver-dim leading-relaxed">
              Likes can be 10–50&times; larger than bookmarks. Consider narrowing the time window before developing.
            </p>
          </div>
        </motion.div>
      )}
    </section>
  );
}

interface GateRowProps {
  icon: React.ReactNode;
  label: string;
  help: string;
  active: boolean;
  total: number;
  inWindow: number;
  onToggle: (value: boolean) => void;
  disabled?: boolean;
}

function GateRow({ icon, label, help, active, total, inWindow, onToggle, disabled }: GateRowProps) {
  const filtered = inWindow !== total;
  return (
    <button
      type="button"
      onClick={() => !disabled && onToggle(!active)}
      disabled={disabled}
      className={`text-left rounded-[1.5rem] border transition-all duration-500 p-6 flex items-start gap-5 group active:translate-y-[1px] ${
        disabled
          ? 'border-black/5 bg-dk-bg/40 opacity-50 cursor-not-allowed'
          : active
            ? 'border-dk-accent/30 bg-dk-accent/5 shadow-[0_0_0_1px_rgba(0,0,0,0.02)]'
            : 'border-black/5 bg-dk-bg hover:border-black/15'
      }`}
    >
      <div
        className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors duration-500 shrink-0 ${
          active ? 'bg-dk-silver text-white' : 'bg-white text-dk-silver-dim border border-black/5'
        }`}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-3 mb-1">
          <span className="font-display italic text-2xl text-dk-silver">{label}</span>
          <Switch active={active} disabled={disabled} />
        </div>
        <p className="font-body text-xs text-dk-silver-dim leading-relaxed mb-4">{help}</p>
        <div className="flex items-baseline gap-3">
          <span className="font-display italic text-3xl text-dk-silver leading-none">
            {filtered ? inWindow.toLocaleString() : total.toLocaleString()}
          </span>
          {filtered && (
            <span className="font-mono text-[10px] text-dk-silver-dim/70 line-through">
              of {total.toLocaleString()}
            </span>
          )}
          <span className="font-mono text-[8px] text-dk-silver-dim uppercase tracking-[0.2em]">
            {filtered ? 'in window' : total === 1 ? 'post' : 'posts'}
          </span>
        </div>
      </div>
    </button>
  );
}

function Switch({ active, disabled }: { active: boolean; disabled?: boolean }) {
  return (
    <span
      className={`relative w-10 h-6 rounded-full transition-colors duration-500 ${
        disabled ? 'bg-black/5' : active ? 'bg-dk-silver' : 'bg-black/10'
      }`}
      aria-hidden
    >
      <span
        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-500 ${
          active ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </span>
  );
}
