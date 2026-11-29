import { useEffect } from 'react';
import { useApp } from './store';
import { SourceScreen } from './components/SourceScreen';
import { ReadyScreen } from './components/ReadyScreen';
import { RunScreen } from './components/RunScreen';
import { PhotosScreen } from './components/PhotosScreen';
import { Button, Notice, fmt } from './components/ui';

export default function App() {
  const booted = useApp((s) => s.booted);
  const view = useApp((s) => s.view);
  const source = useApp((s) => s.source);
  const job = useApp((s) => s.job);
  const running = useApp((s) => s.running);
  const folder = useApp((s) => s.folder);
  const photoPosts = useApp((s) => s.folderPostIds.size);
  const remembered = useApp((s) => s.rememberedFolder);
  const setView = useApp((s) => s.setView);
  const reconnectFolder = useApp((s) => s.reconnectFolder);

  useEffect(() => {
    void useApp.getState().boot();
  }, []);

  useEffect(() => {
    if (view === 'photos' && !folder) setView('download');
  }, [view, folder, setView]);

  if (!booted) {
    return (
      <div className="min-h-[100dvh] grid place-items-center" role="status" aria-label="Loading">
        <span className="h-6 w-6 rounded-full border-2 border-cyan border-t-transparent animate-spin" />
      </div>
    );
  }

  const showPhotos = !!folder && photoPosts > 0;
  // Reconnecting a remembered folder needs a click (browser rule).
  const needsReconnect = !folder && !!remembered && job?.destination === 'folder' && !job.finishedAt;

  const screen =
    view === 'photos' && folder ? (
      <PhotosScreen />
    ) : job && source ? (
      <RunScreen />
    ) : source ? (
      <ReadyScreen />
    ) : (
      <SourceScreen />
    );

  const onReady = view !== 'photos' && !job && !!source;

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <header className="border-b border-rule">
        <div className="max-w-[72rem] mx-auto px-4 md:px-8 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setView('download')}
            className="font-serif text-xl tracking-tight flex items-center gap-2"
          >
            <span aria-hidden className="inline-block h-3 w-3 rounded-full bg-cyan" />
            Darkroom
          </button>
          {showPhotos && (
            <nav aria-label="Sections" className="flex items-center gap-1">
              <Tab active={view === 'download'} onClick={() => setView('download')}>
                Download
                {running && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-cyan animate-pulse" aria-label="in progress" />}
              </Tab>
              <Tab active={view === 'photos'} onClick={() => setView('photos')}>
                Photos <span className="text-muted tabular ml-1">{fmt(photoPosts)}</span>
              </Tab>
            </nav>
          )}
        </div>
      </header>

      <main className={`flex-1 w-full mx-auto px-4 md:px-8 py-8 md:py-14 ${view === 'photos' ? 'max-w-[72rem]' : 'max-w-[42rem]'}`}>
        {needsReconnect && view !== 'photos' && (
          <div className="mb-8">
            <Notice>
              <span className="block">Reconnect “{remembered!.name}” to keep saving photos there.</span>
              <Button variant="secondary" className="mt-3 h-10 px-4" onClick={() => void reconnectFolder()}>
                Reconnect folder
              </Button>
            </Notice>
          </div>
        )}
        {screen}
      </main>

      <footer className={`text-sm text-muted text-center pt-6 px-4 ${onReady ? 'pb-32 md:pb-6' : 'pb-6'}`}>
        Everything stays on this device. Darkroom isn't affiliated with TikTok.
      </footer>
    </div>
  );
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`h-10 px-3 rounded-lg inline-flex items-center ${active ? 'bg-sheet border border-rule text-ink' : 'text-muted hover:text-ink'}`}
    >
      {children}
    </button>
  );
}
