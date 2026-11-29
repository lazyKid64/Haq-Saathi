import { Navigate, Route, Routes } from 'react-router-dom';
import AppFlowScreen from './screens/AppFlowScreen';
import DevComponentsScreen from './screens/DevComponentsScreen';
import LandingScreen from './screens/LandingScreen';
import MetricsScreen from './screens/MetricsScreen';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingScreen />} />
      <Route path="/app" element={<AppFlowScreen />} />
      <Route path="/metrics" element={<MetricsScreen />} />
      {/* Not linked: component gallery for visual checks in every language. */}
      <Route path="/dev/components" element={<DevComponentsScreen />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
