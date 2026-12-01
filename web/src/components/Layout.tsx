import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ClipboardList, Home, LogOut, PlusCircle, ShieldCheck, WifiOff } from 'lucide-react';
import { useAuth } from '../lib/auth';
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
    <div className="flex items-center justify-between gap-3 border-b border-teal-800/40 bg-teal-800 px-4 py-2 text-sm text-teal-50">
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
          className="min-h-9 px-3 py-1 text-xs text-teal-50 hover:bg-teal-700"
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
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const isBackoffice = user?.role === 'responsable' || user?.role === 'admin';

  const navItems = [
    { to: '/', label: 'Accueil', icon: Home, end: true },
    ...(user?.role === 'client'
      ? [{ to: '/requests/new', label: 'Nouvelle demande', icon: PlusCircle, end: false }]
      : []),
    ...(isBackoffice
      ? [{ to: '/backoffice', label: 'Back-office', icon: ShieldCheck, end: false }]
      : []),
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-teal-800/20 bg-teal-700 text-white shadow-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2 font-bold tracking-tight">
            <ClipboardList className="h-5 w-5" aria-hidden />
            Relais Diaspora
          </Link>
          <div className="flex items-center gap-3">
            {user ? (
              <span className="text-sm text-teal-50" title="Votre pseudonyme">
                {user.pseudonym}
              </span>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Se déconnecter"
              className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-teal-50 hover:bg-teal-800"
            >
              <LogOut className="h-5 w-5" aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <InstallBanner />
      <OfflineBanner />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-4">
        <Outlet />
      </main>

      <nav
        aria-label="Navigation principale"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-3xl">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-xs font-medium ${
                  isActive ? 'text-teal-700' : 'text-slate-500 hover:text-slate-700'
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
