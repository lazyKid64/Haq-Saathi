import { Navigate, Route, Routes } from 'react-router-dom';
import LandingScreen from './screens/LandingScreen';
import AppFlowScreen from './screens/AppFlowScreen';
import MetricsScreen from './screens/MetricsScreen';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingScreen />} />
      <Route path="/app" element={<AppFlowScreen />} />
      <Route path="/metrics" element={<MetricsScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
