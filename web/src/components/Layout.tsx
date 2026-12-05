import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ClipboardList,
  Home,
  MessageSquare,
  PlusCircle,
  ShieldCheck,
  User,
  WifiOff,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { fetchNotifications } from '../lib/api/notifications';
import { Button } from './ui';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function InstallBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!deferred || dismissed) return null;

  return (
    <div className="flex items-center justify-between gap-3 border-b border-ink-800/40 bg-ink-900 px-4 py-2 text-sm text-white">
      <span>Installez Relais Diaspora sur votre appareil.</span>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="min-h-9 px-3 py-1 text-xs"
          onClick={async () => {
            await deferred.prompt();
            setDeferred(null);
          }}
        >
          Installer
        </Button>
        <Button
          variant="ghost"
          className="min-h-9 px-3 py-1 text-xs text-white hover:bg-ink-800"
          onClick={() => setDismissed(true)}
        >
          Plus tard
        </Button>
      </div>
    </div>
  );
}

function OfflineBanner() {
  const [offline, setOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;
  return (
    <div className="flex items-center gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900" role="status">
      <WifiOff className="h-4 w-4" aria-hidden />
      Vous êtes hors connexion. Certaines données peuvent être obsolètes.
    </div>
  );
}

export function Layout() {
  const { user } = useAuth();

  const isBackoffice = user?.role === 'responsable' || user?.role === 'admin';
  const isClient = user?.role === 'client';

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    refetchInterval: 60_000,
    enabled: !!user,
  });
  const unreadCount = (notifQuery.data ?? []).filter((n) => !n.read).length;

  // Bas de page (cible mobile) : 5 entrées maximum, adaptées au rôle.
  // Pour un intervenant, l'accueil EST l'exploration des demandes publiées.
  const bottomNav = [
    { to: '/', label: 'Accueil', icon: Home, end: true },
    ...(isClient
      ? [{ to: '/requests/new', label: 'Demande', icon: PlusCircle, end: false }]
      : []),
    ...(isBackoffice
      ? [{ to: '/backoffice', label: 'Back-office', icon: ShieldCheck, end: false }]
      : []),
    { to: '/messages', label: 'Messages', icon: MessageSquare, end: false },
    { to: '/notifications', label: 'Alertes', icon: Bell, end: false },
    { to: '/profile', label: 'Profil', icon: User, end: false },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="sticky top-0 z-10 border-b border-line bg-white shadow-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-display font-extrabold tracking-tight text-ink-900">
            <ClipboardList className="h-5 w-5 text-brand-700" aria-hidden />
            Relais Diaspora
          </Link>
          <div className="flex items-center gap-2">
            <Link
              to="/notifications"
              aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} non lues` : 'Notifications'}
              className="relative flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted hover:bg-canvas hover:text-ink-900"
            >
              <Bell className="h-5 w-5" aria-hidden />
              {unreadCount > 0 ? (
                <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-bold text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              ) : null}
            </Link>
            {user ? (
              <span className="hidden text-sm font-medium text-muted sm:inline" title="Votre pseudonyme">
                {user.pseudonym}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <InstallBanner />
      <OfflineBanner />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-28 pt-4">
        <Outlet />
      </main>

      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-3xl">
          {bottomNav.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={`${to}-${label}`}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-bold ${
                  isActive ? 'text-brand-700' : 'text-muted hover:text-ink-900'
                }`
              }
            >
              <Icon className="h-5 w-5" aria-hidden />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
