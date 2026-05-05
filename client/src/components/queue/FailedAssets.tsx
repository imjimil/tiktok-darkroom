import { useExtractionStore } from '../../stores/useExtractionStore';
import { DarkroomButton } from '../common/DarkroomButton';

export function FailedAssets() {
  const { failed, retryFailed } = useExtractionStore();

  if (failed.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="font-mono text-sm text-dk-silver-dim">No failed extractions</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-mono text-lg font-bold text-dk-red tracking-wider uppercase">
            Failed Assets
          </h2>
          <DarkroomButton variant="danger" size="sm" onClick={retryFailed} id="btn-retry-all">
            Retry All
          </DarkroomButton>
        </div>
        <div className="space-y-2">
          {failed.map((item, i) => (
            <div key={i} className="bg-dk-surface border border-dk-red/15 rounded-sm p-3 flex items-start gap-3">
              <span className="text-dk-red text-xs mt-0.5">✕</span>
              <div className="flex-1 min-w-0">
                <p className="font-mono text-xs text-dk-silver truncate">{item.postId || item.url}</p>
                <p className="font-mono text-[10px] text-dk-silver-dim mt-1">{item.error}</p>
                <span className="font-mono text-[9px] text-dk-silver-dim/50 uppercase">{item.phase}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
