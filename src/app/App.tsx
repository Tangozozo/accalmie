import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import {
  AnalyticsPage,
  CalendarPage,
  EmergencyPage,
  HomePage,
  NewAttackPage,
  SettingsPage,
} from '../features/pages';

export function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/calendrier" element={<CalendarPage />} />
        <Route path="/crise/nouvelle" element={<NewAttackPage />} />
        <Route path="/analyses" element={<AnalyticsPage />} />
        <Route path="/reglages" element={<SettingsPage />} />
        <Route path="/urgence" element={<EmergencyPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
