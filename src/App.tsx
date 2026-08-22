import { DataProvider, useData } from './context/DataContext';
import { ApiKeyGate } from './components/ApiKeyGate';
import { TopNav } from './components/TopNav';
import { MapSection } from './components/sections/MapSection';
import { PriceLoadSection } from './components/sections/PriceLoadSection';
import { UsageSection } from './components/sections/UsageSection';
import { GenerationSection } from './components/sections/GenerationSection';
import { CompareSection } from './components/sections/CompareSection';
import { GasBillSection } from './components/sections/GasBillSection';
import { MethodologySection } from './components/sections/MethodologySection';

function Dashboard() {
  const { status, bulk } = useData();
  if (status !== 'ready' || !bulk) return <ApiKeyGate />;
  return (
    <div style={{ minHeight: '100vh' }}>
      <TopNav />
      <div className="content">
        <MapSection />
        <PriceLoadSection />
        <UsageSection />
        <GenerationSection />
        <CompareSection />
        <GasBillSection />
        <MethodologySection />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <DataProvider>
      <Dashboard />
    </DataProvider>
  );
}
