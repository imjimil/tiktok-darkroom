import { useUIStore } from './stores/useUIStore';
import { DarkroomShell } from './components/layout/DarkroomShell';
import { DropZone } from './components/ingestion/DropZone';
import { ExtractionPanel } from './components/queue/ExtractionPanel';
import { ContactSheet } from './components/gallery/ContactSheet';
import { PolaroidView } from './components/gallery/PolaroidView';
import { FailedAssets } from './components/queue/FailedAssets';
import { LandingPage } from './components/layout/LandingPage';

function App() {
  const { viewMode } = useUIStore();

  if (viewMode === 'landing') {
    return <LandingPage />;
  }

  return (
    <DarkroomShell>
      {viewMode === 'ingest' && <DropZone />}
      {viewMode === 'queue' && <ExtractionPanel />}
      {viewMode === 'contact-sheet' && <ContactSheet />}
      {viewMode === 'polaroid' && <PolaroidView />}
      {viewMode === 'failed' && <FailedAssets />}
    </DarkroomShell>
  );
}

export default App;
