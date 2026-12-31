import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { DashboardPage } from './pages/DashboardPage';
import { ExplorePage } from './pages/ExplorePage';
import { FundDetailsPage } from './pages/FundDetailsPage';
import { ComparePage } from './pages/ComparePage';
import { OverlapPage } from './pages/OverlapPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return <Routes><Route element={<AppLayout />}>
    <Route index element={<DashboardPage />} />
    <Route path="portfolio" element={<DashboardPage portfolioOnly />} />
    <Route path="explore" element={<ExplorePage />} />
    <Route path="fund/:code" element={<FundDetailsPage />} />
    <Route path="compare" element={<ComparePage />} />
    <Route path="overlap" element={<OverlapPage />} />
    <Route path="settings" element={<SettingsPage />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Route></Routes>;
}
