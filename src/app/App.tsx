import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { requestPersistentStorage } from '../data/db';
import { HistoryPage } from '../features/calendrier/HistoryPage';
import { AttackFormPage } from '../features/crise/AttackFormPage';
import { DailyLogPage } from '../features/journal/DailyLogPage';
import { MedicationsPage } from '../features/medicaments/MedicationsPage';
import { HomePage } from '../features/pages';
import { SettingsPage } from '../features/reglages/SettingsPage';
import { EmergencyPage } from '../features/urgence/EmergencyPage';
import { Layout } from './Layout';

const AnalyticsPage = lazy(() =>
  import('../features/stats/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const ReportPage = lazy(() =>
  import('../features/rapport/ReportPage').then((m) => ({ default: m.ReportPage })),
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
