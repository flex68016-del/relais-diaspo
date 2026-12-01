import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { getCachedRequests } from '../offline/db';
import { formatDateTime, formatXof } from '../lib/utils';
import type { ServiceRequest } from '../types';
import { Alert, Button, Card, EmptyState } from '../components/ui';

export default function OfflinePage() {
  const [online, setOnline] = useState(navigator.onLine);
  const [cached, setCached] = useState<ServiceRequest[]>([]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    void getCachedRequests().then(setCached).catch(() => setCached([]));
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-3 py-8 text-center">
        <WifiOff className="h-10 w-10 text-amber-600" aria-hidden />
        <h1 className="text-xl font-bold text-slate-900">Vous êtes hors connexion</h1>
        <p className="max-w-sm text-sm text-slate-600">
          L'application fonctionne en mode dégradé : les données déjà consultées restent
          disponibles depuis le cache local. Réessayez dès que la connexion est rétablie.
        </p>
        <p className="text-sm font-medium" role="status">
          {online ? 'Connexion rétablie.' : 'Toujours hors connexion.'}
        </p>
        <Link to="/">
          <Button variant="secondary">Réessayer</Button>
        </Link>
      </Card>

      {cached.length > 0 ? (
        <section aria-labelledby="cached-heading">
          <h2 id="cached-heading" className="mb-2 font-semibold text-slate-900">
            Demandes en cache ({cached.length})
          </h2>
          <ul className="flex flex-col gap-2">
            {cached.map((r) => (
              <li key={r.id}>
                <Link to={`/requests/${r.id}`} className="block">
                  <Card className="p-3">
                    <p className="font-medium text-slate-900">{r.title}</p>
                    <p className="text-xs text-slate-500">
                      {formatXof(r.budget_max_xof)} · {r.city} · {formatDateTime(r.created_at)}
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState
          title="Aucune donnée en cache"
          hint="Connectez-vous une première fois pour mettre vos demandes en cache local."
        />
      )}

      {!online ? (
        <Alert tone="info">
          Les actions (publier, payer, envoyer un message) nécessitent une connexion Internet.
        </Alert>
      ) : null}
    </div>
  );
}
