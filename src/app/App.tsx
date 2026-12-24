import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { requestPersistentStorage } from '../data/db';
import { HistoryPage } from '../features/calendrier/HistoryPage';
import { AttackFormPage } from '../features/crise/AttackFormPage';
import { DailyLogPage } from '../features/journal/DailyLogPage';
import { MedicationsPage } from '../features/medicaments/MedicationsPage';
import { HomePage } from '../features/pages';
import { SettingsPage } from '../features/reglages/SettingsPage';
import { AnalyticsPage } from '../features/stats/AnalyticsPage';
import { EmergencyPage } from '../features/urgence/EmergencyPage';
import { Layout } from './Layout';

export function App() {
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/calendrier" element={<HistoryPage />} />
        <Route path="/crise/nouvelle" element={<AttackFormPage />} />
        <Route path="/crise/:id" element={<AttackFormPage />} />
        <Route path="/journal" element={<DailyLogPage />} />
        <Route path="/journal/:date" element={<DailyLogPage />} />
        <Route path="/medicaments" element={<MedicationsPage />} />
        <Route path="/analyses" element={<AnalyticsPage />} />
        <Route path="/reglages" element={<SettingsPage />} />
        <Route path="/urgence" element={<EmergencyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
