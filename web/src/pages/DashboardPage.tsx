import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, RefreshCw, Search, Upload } from 'lucide-react';
import { fetchRequests } from '../lib/api/requests';
import { fetchMissions } from '../lib/api/missions';
import { useAuth } from '../lib/auth';
import { cacheRequests, getCachedRequests } from '../offline/db';
import { errorMessage, formatDateTime, formatXof, REQUEST_TYPE_LABELS } from '../lib/utils';
import type { MissionSummary, RequestType, ServiceRequest } from '../types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ListItemLink,
  MissionStatusBadge,
  RequestStatusBadge,
  Spinner,
  TypeBadge,
} from '../components/ui';

function requestSubtitle(r: ServiceRequest, isClient: boolean): string {
  const parts = [
    formatXof(r.budget_max_xof),
    r.city,
    formatDateTime(r.created_at),
    isClient ? `Offres : ${r.offers?.length ?? 0}` : null,
  ];
  return parts.filter(Boolean).join(' · ');
}

function MissionRow({ mission }: { mission: MissionSummary }) {
  const other = mission.client?.pseudonym ?? mission.intervenant?.pseudonym;
  return (
    <ListItemLink
      to={`/missions/${mission.id}`}
      title={mission.request?.title ?? `Mission #${mission.id}`}
      subtitle={[
        other ? `Avec ${other}` : null,
        mission.offer ? formatXof(mission.offer.price_xof) : null,
        formatDateTime(mission.created_at),
      ]
        .filter(Boolean)
        .join(' · ')}
      trailing={<MissionStatusBadge status={mission.status} />}
    />
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="font-display text-lg font-extrabold text-ink-900">{children}</h2>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const isClient = user?.role === 'client';
  const isIntervenant = user?.role === 'intervenant';
  const [offlineItems, setOfflineItems] = useState<ServiceRequest[] | null>(null);
  const [showingOffline, setShowingOffline] = useState(false);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<RequestType | 'all'>('all');

  const query = useQuery({
    queryKey: ['requests'],
    queryFn: fetchRequests,
    staleTime: 30_000,
  });

  const missionsQuery = useQuery({
    queryKey: ['missions'],
    queryFn: fetchMissions,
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

  const allItems = showingOffline ? (offlineItems ?? []) : (query.data ?? []);
  const normalizedSearch = search.trim().toLowerCase();
  const items = allItems.filter((r) => {
    if (typeFilter !== 'all' && r.type !== typeFilter) return false;
    if (!normalizedSearch) return true;
    return (
      r.title.toLowerCase().includes(normalizedSearch) ||
      r.city.toLowerCase().includes(normalizedSearch) ||
      r.description.toLowerCase().includes(normalizedSearch)
    );
  });
  const missions = missionsQuery.data ?? [];
  const myOffers = isIntervenant
    ? items.flatMap((r) => (r.offers ?? []).filter((o) => o.intervenant.id === user?.id))
    : [];
  const attributedMissions = missions.filter((m) => m.intervenant?.id === user?.id);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
            {isClient ? 'Espace client' : isIntervenant ? 'Espace intervenant' : 'Espace membre'}
          </p>
          <h1 className="font-display text-2xl font-extrabold text-ink-900">
            {isClient ? 'Mes demandes' : 'Espace intervenant'}
          </h1>
          <p className="text-sm text-muted">
            {isClient
              ? 'Publiez une demande, comparez les offres reçues, puis suivez la mission attribuée.'
              : 'Trouvez une demande, envoyez une offre et suivez vos missions attribuées.'}
          </p>
        </div>
        {isClient ? (
          <Link to="/requests/new">
            <Button className="min-h-10 px-3 text-xs">Nouvelle demande</Button>
          </Link>
        ) : null}
      </div>

      {showingOffline ? (
        <Alert tone="warning">
          Données hors connexion (cache local).{' '}
          <Link to="/offline" className="font-semibold underline">
            En savoir plus
          </Link>
        </Alert>
      ) : null}

      {/* ---- Section demandes (exploration / mes demandes) ---- */}
      <section aria-labelledby="requests-title" className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <SectionTitle>
            {isClient ? 'Demandes publiées' : 'Explorer les demandes'}
          </SectionTitle>
          <Button
            variant="ghost"
            className="min-h-9 px-2 text-xs"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            aria-label="Actualiser la liste"
          >
            <RefreshCw className={`h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`} aria-hidden />
          </Button>
        </div>

        {/* Recherche + filtres (intervenant : exploration des demandes) */}
        {isIntervenant && allItems.length > 0 ? (
          <div className="flex flex-col gap-2">
            <label className="relative block">
              <span className="sr-only">Rechercher une demande</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher une demande…"
                className="min-h-11 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-base text-ink-900 placeholder:text-muted/60 focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
              />
            </label>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par type de demande">
              {(['all', ...Object.keys(REQUEST_TYPE_LABELS)] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={typeFilter === t}
                  onClick={() => setTypeFilter(t as RequestType | 'all')}
                  className={`rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                    typeFilter === t
                      ? 'border-brand-700 bg-brand-700 text-white'
                      : 'border-line bg-white text-muted hover:border-brand-600'
                  }`}
                >
                  {t === 'all' ? 'Tous' : REQUEST_TYPE_LABELS[t as RequestType]}
                </button>
              ))}
            </div>
          </div>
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
                ? 'Vos demandes apparaîtront ici après publication.'
                : 'Les demandes publiées seront affichées ici.'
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
      </section>

      {/* ---- Bloc intervenant : offres envoyées + missions attribuées ---- */}
      {isIntervenant ? (
        <>
          <section aria-labelledby="offers-title" className="flex flex-col gap-3">
            <SectionTitle>Offres envoyées</SectionTitle>
            {myOffers.length === 0 ? (
              <Card>
                <p className="text-sm text-muted">
                  Aucune offre envoyée. Retrouvez ici les prix et délais que vous avez proposés.
                </p>
              </Card>
            ) : (
              <ul className="flex flex-col gap-2">
                {myOffers.map((o) => {
                  const parent = items.find((r) => r.offers?.some((x) => x.id === o.id));
                  return (
                    <li key={o.id}>
                      <Link
                        to={parent ? `/requests/${parent.id}` : '/'}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4"
                      >
                        <span className="min-w-0">
                          <span className="block truncate font-display font-extrabold text-ink-900">
                            {parent?.title ?? `Offre #${o.id}`}
                          </span>
                          <span className="text-sm text-muted">
                            {formatXof(o.price_xof)} · {o.estimated_hours} h
                          </span>
                        </span>
                        <Badge
                          tone={o.status === 'accepted' ? 'green' : o.status === 'rejected' ? 'slate' : 'amber'}
                        >
                          {o.status === 'accepted' ? 'Retenue' : o.status === 'rejected' ? 'Non retenue' : 'En attente'}
                        </Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="missions-title" className="flex flex-col gap-3">
            <SectionTitle>Missions attribuées</SectionTitle>
            {missionsQuery.isPending ? <Spinner /> : null}
            {!missionsQuery.isPending && attributedMissions.length === 0 ? (
              <Card>
                <p className="text-sm text-muted">
                  Aucune mission attribuée. Seules les offres retenues deviennent des missions.
                </p>
              </Card>
            ) : null}
            <ul className="flex flex-col gap-3">
              {attributedMissions.map((m) => (
                <li key={m.id}>
                  <MissionRow mission={m} />
                </li>
              ))}
            </ul>
            <Card>
              <div className="flex items-start gap-3">
                <Upload className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
                <p className="text-sm text-muted">
                  <strong className="text-ink-900">Déposer une preuve.</strong> Disponible depuis une
                  mission attribuée : reçu, compte rendu, rapport photo ou photos datées selon le type.
                </p>
              </div>
            </Card>
            <Card>
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
                <p className="text-sm text-muted">
                  <strong className="text-ink-900">Adresse protégée.</strong> Pour une maison vide,
                  l’adresse exacte apparaît uniquement pour l’intervenant retenu.
                </p>
              </div>
            </Card>
          </section>
        </>
      ) : null}

      {/* ---- Missions côté client ---- */}
      {isClient ? (
        <section aria-labelledby="client-missions" className="flex flex-col gap-3">
          <SectionTitle>Suivi des missions</SectionTitle>
          {missionsQuery.isPending ? <Spinner /> : null}
          {!missionsQuery.isPending && missions.length === 0 ? (
            <Card>
              <p className="text-sm text-muted">
                Aucune mission pour le moment. Les offres reçues et les missions attribuées sont suivies séparément.
              </p>
            </Card>
          ) : null}
          <ul className="flex flex-col gap-3">
            {missions.map((m) => (
              <li key={m.id}>
                <MissionRow mission={m} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
