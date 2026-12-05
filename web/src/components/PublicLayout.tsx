import { Link, NavLink, Outlet } from 'react-router-dom';
import { ClipboardList } from 'lucide-react';
import { useAuth } from '../lib/auth';

/**
 * En-tête + pied de page des pages publiques (maquette : « Pied de page
 * public » sur fond encre). L'application authentifiée utilise Layout.
 */
export function PublicLayout() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/accueil" className="flex items-center gap-2 font-display font-extrabold text-ink-900">
            <ClipboardList className="h-5 w-5 text-brand-700" aria-hidden />
            Relais Diaspora
          </Link>
          <nav aria-label="Navigation publique" className="flex items-center gap-1">
            <NavLink
              to="/accueil"
              className={({ isActive }) =>
                `rounded-md px-3 py-2 text-sm font-bold ${isActive ? 'text-brand-700' : 'text-muted hover:text-ink-900'}`
              }
            >
              Accueil
            </NavLink>
            <NavLink
              to="/a-propos"
              className={({ isActive }) =>
                `rounded-md px-3 py-2 text-sm font-bold ${isActive ? 'text-brand-700' : 'text-muted hover:text-ink-900'}`
              }
            >
              Présentation
            </NavLink>
            {user ? (
              <Link
                to="/"
                className="rounded-md bg-brand-700 px-3 py-2 text-sm font-bold text-white hover:bg-brand-800"
              >
                Mon espace
              </Link>
            ) : (
              <Link
                to="/login"
                className="rounded-md bg-brand-700 px-3 py-2 text-sm font-bold text-white hover:bg-brand-800"
              >
                Connexion
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="bg-ink-900 text-white">
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10">
          <div className="flex items-center gap-2 font-display font-extrabold">
            <ClipboardList className="h-5 w-5 text-mint-300" aria-hidden />
            Relais Diaspora
          </div>
          <p className="text-sm text-white/70">Commander • Suivre • Payer</p>
          <nav aria-label="Liens de pied de page" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link to="/a-propos" className="text-white/80 hover:text-white">
              Présentation
            </Link>
            <Link to="/login" className="text-white/80 hover:text-white">
              Connexion
            </Link>
          </nav>
          <p className="text-xs text-white/50">© 2026 Relais Diaspora · Courses et services au pays</p>
        </div>
      </footer>
    </div>
  );
}
