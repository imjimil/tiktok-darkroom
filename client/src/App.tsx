import { useEffect, useState } from 'react';
import { useUIStore } from './stores/useUIStore';
import { DarkroomShell } from './components/layout/DarkroomShell';
import { IngestHub } from './components/ingestion/IngestHub';
import { ExtractionPanel } from './components/queue/ExtractionPanel';
import { ContactSheet } from './components/gallery/ContactSheet';
import { PolaroidView } from './components/gallery/PolaroidView';
import { FailedAssets } from './components/queue/FailedAssets';
import { LandingPage } from './components/layout/LandingPage';
import { ResumePrompt } from './components/layout/ResumePrompt';
import { loadSession } from './services/sessionStore';
import type { PersistedSession } from './types';

function App() {
  const { viewMode, setViewMode } = useUIStore();
  const [bootChecking, setBootChecking] = useState(true);
  const [resumable, setResumable] = useState<PersistedSession | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const session = await loadSession();
      if (cancelled) return;

      const hasResumableWork =
        session !== null &&
        session.parsedLinks.length > 0 &&
        session.phase !== 'idle' &&
        session.phase !== 'complete';

      if (hasResumableWork) {
        setResumable(session);
        setViewMode('resume');
      }
      setBootChecking(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [setViewMode]);

  if (bootChecking) {
    return (
      <div className="min-h-[100dvh] w-full bg-dk-bg flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-dk-accent border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (viewMode === 'resume' && resumable) {
    return <ResumePrompt session={resumable} />;
  }

  if (viewMode === 'landing') {
    return <LandingPage />;
  }

  return (
    <DarkroomShell>
      {viewMode === 'ingest' && <IngestHub />}
      {viewMode === 'queue' && <ExtractionPanel />}
      {viewMode === 'contact-sheet' && <ContactSheet />}
      {viewMode === 'polaroid' && <PolaroidView />}
      {viewMode === 'failed' && <FailedAssets />}
    </DarkroomShell>
  );
}

export default App;
