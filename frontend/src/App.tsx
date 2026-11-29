import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LivingBackground } from './components/LivingBackground';
import { PhoneFrame } from './components/PhoneFrame';
import LandingScreen from './screens/LandingScreen';

// Code-split: the landing page ships first; the app, metrics and dev gallery are
// fetched only when visited (keeps the first download small on slow networks).
const AppFlowScreen = lazy(() => import('./screens/AppFlowScreen'));
const MetricsScreen = lazy(() => import('./screens/MetricsScreen'));
const DevComponentsScreen = lazy(() => import('./screens/DevComponentsScreen'));

function RouteLoading() {
  return (
    <div
      className="flex min-h-[var(--app-h)] items-center justify-center"
      role="status"
      aria-label="Loading"
    >
      <span className="h-10 w-10 animate-spin rounded-full border-4 border-green/20 border-t-green" />
    </div>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const bg = pathname === '/' ? 'landing' : pathname === '/app' ? 'app' : null;
  return (
    <>
      {bg && <LivingBackground variant={bg} />}
      <Suspense fallback={<RouteLoading />}>
        <Routes>
          <Route path="/" element={<LandingScreen />} />
          <Route
            path="/app"
            element={
              <PhoneFrame>
                <Suspense fallback={<RouteLoading />}>
                  <AppFlowScreen />
                </Suspense>
              </PhoneFrame>
            }
          />
          <Route path="/metrics" element={<MetricsScreen />} />
          {/* Not linked: component gallery for visual checks in every language. */}
          <Route path="/dev/components" element={<DevComponentsScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}
