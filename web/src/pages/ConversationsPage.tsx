import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { MessageSquare, Lock } from 'lucide-react';
import { fetchMissions } from '../lib/api/missions';
import { useAuth } from '../lib/auth';
import { errorMessage, formatDateTime, formatXof } from '../lib/utils';
import { Alert, EmptyState, Spinner, TypeBadge, MissionStatusBadge } from '../components/ui';

export default function ConversationsPage() {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['missions'], queryFn: fetchMissions });

  const items = query.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Messagerie</p>
        <h1 className="font-display text-2xl font-extrabold text-ink-900">Conversations</h1>
        <p className="text-sm text-muted">
          Échangez dans Relais Diaspora sans partager de coordonnées.
        </p>
      </div>

      {query.isPending ? <Spinner /> : null}
      {query.isError ? <Alert>{errorMessage(query.error, 'Impossible de charger les conversations.')}</Alert> : null}

      {!query.isPending && items.length === 0 ? (
        <EmptyState
          title="Aucune conversation"
          hint="Les conversations liées aux demandes et missions apparaîtront ici."
        />
      ) : null}

      <ul className="flex flex-col gap-2" aria-label="Conversations">
        {items.map((m) => {
          const isClient = m.client?.id === user?.id;
          const other = isClient ? m.intervenant : m.client;
          return (
            <li key={m.id}>
              <Link
                to={`/missions/${m.id}/chat`}
                className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 transition-colors hover:border-brand-600"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700">
                  <MessageSquare className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display font-extrabold text-ink-900">
                    {m.request?.title ?? `Mission #${m.id}`}
                  </span>
                  <span className="block truncate text-sm text-muted">
                    {other ? `${isClient ? 'Intervenant' : 'Client'} : ${other.pseudonym}` : ''}
                    {m.offer ? ` · ${formatXof(m.offer.price_xof)}` : ''}
                    {' · '}
                    {formatDateTime(m.created_at)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {m.request ? <TypeBadge type={m.request.type} /> : null}
                  <MissionStatusBadge status={m.status} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="flex items-start gap-3 rounded-2xl border border-line bg-white p-4">
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
        <p className="text-sm text-muted">
          <strong className="text-ink-900">Coordonnées protégées.</strong> Les adresses, numéros et
          e-mails personnels ne sont pas partagés. Une adresse de maison vide reste réservée à
          l’intervenant retenu.
        </p>
      </div>
    </div>
  );
}
