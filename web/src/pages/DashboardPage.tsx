import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { fetchRequests } from '../lib/api/requests';
import { useAuth } from '../lib/auth';
import { cacheRequests, getCachedRequests } from '../offline/db';
import { errorMessage, formatDateTime, formatXof } from '../lib/utils';
import type { ServiceRequest } from '../types';
import { Alert, Button, EmptyState, ListItemLink, RequestStatusBadge, Spinner, TypeBadge } from '../components/ui';

function requestSubtitle(r: ServiceRequest, isClient: boolean): string {
  const parts = [
    formatXof(r.budget_max_xof),
    r.city,
    formatDateTime(r.created_at),
    isClient ? `Offres : ${r.offers?.length ?? 0}` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

export default function DashboardPage() {
  const { user } = useAuth();
  const isClient = user?.role === 'client';
  const [offlineItems, setOfflineItems] = useState<ServiceRequest[] | null>(null);
  const [showingOffline, setShowingOffline] = useState(false);

  const query = useQuery({
    queryKey: ['requests'],
    queryFn: fetchRequests,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (query.data) {
      void cacheRequests(query.data).catch(() => undefined);
      setShowingOffline(false);
      setOfflineItems(null);
    }
  }, [query.data]);

  useEffect(() => {
    if (query.isError) {
      void getCachedRequests()
        .then((items) => {
          setOfflineItems(items);
          setShowingOffline(true);
        })
        .catch(() => setOfflineItems([]));
    }
  }, [query.isError]);

  const items = showingOffline ? (offlineItems ?? []) : (query.data ?? []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isClient ? 'Mes demandes' : 'Demandes disponibles'}
          </h1>
          <p className="text-sm text-slate-600">
            {isClient
              ? 'Suivez vos commandes et les offres reçues.'
              : 'Consultez les missions publiées et proposez vos services.'}
          </p>
        </div>
        <Button
          variant="secondary"
          className="min-h-10 px-3 text-xs"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          aria-label="Actualiser la liste"
        >
          <RefreshCw className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} aria-hidden />
          Actualiser
        </Button>
      </div>

      {showingOffline ? (
        <Alert tone="warning">
          Données hors connexion (cache local).{' '}
          <Link to="/offline" className="font-semibold underline">
            En savoir plus
          </Link>
        </Alert>
      ) : null}

      {query.isPending && !showingOffline ? <Spinner /> : null}

      {query.isError && !showingOffline ? (
        <Alert>{errorMessage(query.error, 'Impossible de charger les demandes.')}</Alert>
      ) : null}

      {!query.isPending && items.length === 0 ? (
        <EmptyState
          title={isClient ? 'Aucune demande pour le moment' : 'Aucune demande publiée'}
          hint={
            isClient
              ? 'Publiez votre première demande pour recevoir des offres.'
              : 'Revenez plus tard pour de nouvelles opportunités.'
          }
        />
      ) : null}

      <ul className="flex flex-col gap-3" aria-label="Liste des demandes">
        {items.map((r) => (
          <li key={r.id}>
            <ListItemLink
              to={`/requests/${r.id}`}
              title={r.title}
              subtitle={requestSubtitle(r, isClient === true)}
              trailing={
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <RequestStatusBadge status={r.status} />
                  <TypeBadge type={r.type} />
                </span>
              }
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
