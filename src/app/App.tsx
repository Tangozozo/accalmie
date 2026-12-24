import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { requestPersistentStorage } from '../data/db';
import { HomePage } from '../features/pages';
import { EmergencyPage } from '../features/urgence/EmergencyPage';
import { Layout } from './Layout';

const HistoryPage = lazy(() =>
  import('../features/calendrier/HistoryPage').then((m) => ({ default: m.HistoryPage })),
);
const AttackFormPage = lazy(() =>
  import('../features/crise/AttackFormPage').then((m) => ({ default: m.AttackFormPage })),
);
const DailyLogPage = lazy(() =>
  import('../features/journal/DailyLogPage').then((m) => ({ default: m.DailyLogPage })),
);
const MedicationsPage = lazy(() =>
  import('../features/medicaments/MedicationsPage').then((m) => ({ default: m.MedicationsPage })),
);
const AnalyticsPage = lazy(() =>
  import('../features/stats/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const ReportPage = lazy(() =>
  import('../features/rapport/ReportPage').then((m) => ({ default: m.ReportPage })),
);
const SettingsPage = lazy(() =>
  import('../features/reglages/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);

function RouteFallback() {
  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <p className="text-sm text-[var(--text-secondary)]">Chargement…</p>
    </section>
  );
}

export function App() {
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  return (
    <Layout>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/calendrier" element={<HistoryPage />} />
          <Route path="/crise/nouvelle" element={<AttackFormPage />} />
          <Route path="/crise/:id" element={<AttackFormPage />} />
          <Route path="/journal" element={<DailyLogPage />} />
          <Route path="/journal/:date" element={<DailyLogPage />} />
          <Route path="/medicaments" element={<MedicationsPage />} />
          <Route path="/analyses" element={<AnalyticsPage />} />
          <Route path="/rapport" element={<ReportPage />} />
          <Route path="/reglages" element={<SettingsPage />} />
          <Route path="/urgence" element={<EmergencyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
