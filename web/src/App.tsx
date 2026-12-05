import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { lazy, Suspense, type ReactNode } from 'react';
import { AuthProvider, useAuth } from './lib/auth';
import { Layout } from './components/Layout';
import { Spinner } from './components/ui';
import type { UserRole } from './types';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import NewRequestPage from './pages/NewRequestPage';
import RequestDetailPage from './pages/RequestDetailPage';
import MissionDetailPage from './pages/MissionDetailPage';
import ChatPage from './pages/ChatPage';
// livekit-client est lourd : chargement à la demande de la page d'appel.
const CallPage = lazy(() => import('./pages/CallPage'));
import BackofficePage from './pages/BackofficePage';
import OfflinePage from './pages/OfflinePage';
import LandingPage from './pages/LandingPage';
import AboutPage from './pages/AboutPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import ConversationsPage from './pages/ConversationsPage';
import { PublicLayout } from './components/PublicLayout';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Vérification de la session…" />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/accueil" element={<LandingPage />} />
              <Route path="/a-propos" element={<AboutPage />} />
            </Route>
            <Route path="/login" element={<LoginPage />} />
            <Route
              element={
                <RequireAuth>
                  <Layout />
                </RequireAuth>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route
                path="requests/new"
                element={
                  <RequireRole roles={['client']}>
                    <NewRequestPage />
                  </RequireRole>
                }
              />
              <Route path="requests/:id" element={<RequestDetailPage />} />
              <Route path="missions/:id" element={<MissionDetailPage />} />
              <Route path="messages" element={<ConversationsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="missions/:id/chat" element={<ChatPage />} />
              <Route
                path="missions/:id/call"
                element={
                  <Suspense fallback={<Spinner label="Chargement de l'appel…" />}>
                    <CallPage />
                  </Suspense>
                }
              />
              <Route
                path="backoffice"
                element={
                  <RequireRole roles={['responsable', 'admin']}>
                    <BackofficePage />
                  </RequireRole>
                }
              />
              <Route path="offline" element={<OfflinePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
