import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useAuth } from './store/AuthContext';
import { useRoutePersistence } from './hooks/useRoutePersistence';
import { Loader2 } from 'lucide-react';
import { ReloadPrompt } from './components/ui/ReloadPrompt';
import { AnimatePresence } from 'framer-motion';
import { DynamicIslandProvider } from './components/ui/DynamicIsland';
import { AnalyticsProvider } from './components/AnalyticsProvider';

// Lazy load pages
const Home = React.lazy(() => import('./pages/Home'));
const Scan = React.lazy(() => import('./pages/Scan'));
const Profile = React.lazy(() => import('./pages/Profile'));
const Settings = React.lazy(() => import('./pages/Settings'));
const Login = React.lazy(() => import('./pages/Login'));
const Mensalistas = React.lazy(() => import('./pages/Mensalistas'));
const Financeiro = React.lazy(() => import('./pages/Financeiro'));
const Capacetes = React.lazy(() => import('./pages/Capacetes'));
const Despesas = React.lazy(() => import('./pages/Despesas'));
const Avisos = React.lazy(() => import('./pages/Avisos'));

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-apple-bg dark:bg-black gap-4">
        <Loader2 className="animate-spin text-apple-blue" size={32} />
        <p className="text-sm font-medium animate-pulse">Sincronizando...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

function App() {
  useRoutePersistence();
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-apple-bg dark:bg-black gap-4">
        <Loader2 className="animate-spin text-apple-blue" size={32} />
      </div>
    );
  }

  return (
    <AnalyticsProvider>
      <DynamicIslandProvider>
        <div className="mesh-gradient" />
        <div data-vaul-drawer-wrapper className="min-h-screen bg-transparent">
          <ReloadPrompt />
          <AnimatePresence mode="wait">
            <React.Suspense fallback={null}>
              <Routes location={location} key={location.pathname}>
                <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />

                <Route path="/" element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }>
                  <Route index element={<Home />} />
                  <Route path="scan" element={<Scan />} />
                  <Route path="profile" element={<Profile />} />
                  <Route path="settings" element={<Settings />} />
                  <Route path="mensalistas" element={<Mensalistas />} />
                  <Route path="financeiro" element={<Financeiro />} />
                  <Route path="capacetes" element={<Capacetes />} />
                  <Route path="despesas" element={<Despesas />} />
                  <Route path="avisos" element={<Avisos />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </React.Suspense>
          </AnimatePresence>
        </div>
      </DynamicIslandProvider>
    </AnalyticsProvider>
  );
}

export default App;
