import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchAlerts,
  fetchBackofficeStats,
  fetchDisputes,
  fetchIntervenants,
  resolveDispute,
  reviewAlert,
  reviewIntervenant,
} from '../lib/api/backoffice';
import { useAuth } from '../lib/auth';
import { errorMessage, formatDateTime, formatXof, PAYMENT_STATUS_LABELS } from '../lib/utils';
import type { DisputeEntry, IntervenantProfileEntry, ModerationAlert } from '../types';
import { Alert, Badge, Button, Card, EmptyState, Spinner } from '../components/ui';
import { Bell, Briefcase, Lock, User, type LucideIcon } from 'lucide-react';
import { Navigate } from 'react-router-dom';

type Tab = 'intervenants' | 'alertes' | 'litiges';

const TABS: { value: Tab; label: string }[] = [
  { value: 'intervenants', label: 'Intervenants' },
  { value: 'alertes', label: 'Alertes' },
  { value: 'litiges', label: 'Litiges' },
];

function StatusBadge({ status }: { status: string }) {
  const tone =
    status === 'approved' || status === 'resolved_release'
      ? 'green'
      : status === 'rejected' || status === 'resolved_refund' || status === 'dismissed'
        ? 'red'
        : 'amber';
  const labels: Record<string, string> = {
    pending: 'En attente',
    approved: 'Approuvé',
    rejected: 'Rejeté',
    open: 'Ouvert',
    reviewed: 'Examiné',
    dismissed: 'Rejeté',
    resolved_release: 'Libéré',
    resolved_refund: 'Remboursé',
  };
  return <Badge tone={tone as 'green' | 'red' | 'amber'}>{labels[status] ?? status}</Badge>;
}

function IntervenantsTab() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['bo-intervenants'], queryFn: fetchIntervenants });
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'approved' | 'rejected' }) => {
      const note = window.prompt(
        status === 'approved' ? 'Note de validation (optionnel) :' : 'Motif du rejet :',
      );
      if (note === null) throw new Error('__cancelled__');
      return reviewIntervenant(id, status, note || undefined);
    },
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['bo-intervenants'] });
    },
    onError: (err) => {
      if (err instanceof Error && err.message === '__cancelled__') return;
      setError(errorMessage(err, 'Action impossible.'));
    },
  });

  if (query.isPending) return <Spinner />;
  if (query.isError) return <Alert>{errorMessage(query.error, 'Chargement impossible.')}</Alert>;

  const items = query.data ?? [];
  if (items.length === 0) return <EmptyState title="Aucun intervenant à examiner" />;

  return (
    <div className="flex flex-col gap-3">
      {error ? <Alert>{error}</Alert> : null}
      <ul className="flex flex-col gap-3">
        {items.map((item: IntervenantProfileEntry) => (
          <li key={item.id}>
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink-900">
                    {item.pseudonym ?? `Utilisateur #${item.user_id}`}
                    <span className="ml-2 text-xs font-normal text-muted">#{item.user_id}</span>
                  </p>
                  <p className="text-sm text-muted">{item.specialty}</p>
                  {item.review_note ? (
                    <p className="mt-1 text-xs text-muted">Note : {item.review_note}</p>
                  ) : null}
                </div>
                <StatusBadge status={item.status} />
              </div>
              {item.status === 'pending' ? (
                <div className="mt-3 flex gap-2">
                  <Button
                    className="min-h-10 px-3 text-xs"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ id: item.id, status: 'approved' })}
                  >
                    Approuver
                  </Button>
                  <Button
                    variant="danger"
                    className="min-h-10 px-3 text-xs"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ id: item.id, status: 'rejected' })}
                  >
                    Rejeter
                  </Button>
                </div>
              ) : null}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

function AlertsTab() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['bo-alerts'], queryFn: fetchAlerts });
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ id, status }: { id: number; status: 'reviewed' | 'dismissed' }) =>
      reviewAlert(id, status),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['bo-alerts'] });
    },
    onError: (err) => setError(errorMessage(err, 'Action impossible.')),
  });

  if (query.isPending) return <Spinner />;
  if (query.isError) return <Alert>{errorMessage(query.error, 'Chargement impossible.')}</Alert>;

  const items = query.data ?? [];
  if (items.length === 0) return <EmptyState title="Aucune alerte de modération" />;

  return (
    <div className="flex flex-col gap-3">
      {error ? <Alert>{error}</Alert> : null}
      <ul className="flex flex-col gap-3">
        {items.map((a: ModerationAlert) => (
          <li key={a.id}>
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink-900">{a.category}</p>
                  <p className="text-sm text-muted">
                    Utilisateur : {a.user.pseudonym} · Message #{a.message_id}
                  </p>
                  {a.message_preview ? (
                    <p className="mt-1 rounded-lg bg-canvas px-2 py-1 text-xs text-muted">
                      « {a.message_preview} »
                    </p>
                  ) : null}
                  <p className="mt-1 text-xs text-muted">
                    Score : {a.score} · {formatDateTime(a.created_at)}
                  </p>
                </div>
                <StatusBadge status={a.status} />
              </div>
              {a.status === 'open' ? (
                <div className="mt-3 flex gap-2">
                  <Button
                    className="min-h-10 px-3 text-xs"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ id: a.id, status: 'reviewed' })}
                  >
                    Marquer examiné
                  </Button>
                  <Button
                    variant="secondary"
                    className="min-h-10 px-3 text-xs"
                    disabled={mutation.isPending}
                    onClick={() => mutation.mutate({ id: a.id, status: 'dismissed' })}
                  >
                    Rejeter l'alerte
                  </Button>
                </div>
              ) : null}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DisputesTab() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['bo-disputes'], queryFn: fetchDisputes });
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: ({ id, decision }: { id: number; decision: 'release' | 'refund' }) => {
      const note = window.prompt(
        decision === 'release'
          ? 'Note de déblocage des fonds (obligatoire) :'
          : 'Motif du remboursement (obligatoire) :',
      );
      if (note === null) throw new Error('__cancelled__');
      if (note.trim().length < 5) throw new Error('note_too_short');
      return resolveDispute(id, decision, note.trim());
    },
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey: ['bo-disputes'] });
    },
    onError: (err) => {
      if (err instanceof Error && err.message === '__cancelled__') return;
      setError(
        err instanceof Error && err.message === 'note_too_short'
          ? 'La note doit contenir au moins 5 caractères.'
          : errorMessage(err, 'Action impossible.'),
      );
    },
  });

  if (query.isPending) return <Spinner />;
  if (query.isError) return <Alert>{errorMessage(query.error, 'Chargement impossible.')}</Alert>;

  const items = query.data ?? [];
  if (items.length === 0) return <EmptyState title="Aucun litige en cours" />;

  return (
    <div className="flex flex-col gap-3">
      {error ? <Alert>{error}</Alert> : null}
      <ul className="flex flex-col gap-3">
        {items.map((d: DisputeEntry) => (
          <li key={d.id}>
            <Card>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink-900">Litige #{d.id}</p>
                  <p className="text-sm text-ink-800">{d.reason}</p>
                  <p className="mt-1 text-xs text-muted">
                    {d.amount_xof ? `Montant : ${formatXof(d.amount_xof)} · ` : ''}
                    {d.payment_status ? `${PAYMENT_STATUS_LABELS[d.payment_status]} · ` : ''}
                    {formatDateTime(d.created_at)}
                  </p>
                  {d.resolution_note ? (
                    <p className="mt-1 text-xs text-muted">Décision : {d.resolution_note}</p>
                  ) : null}
                </div>
                <StatusBadge status={d.status} />
              </div>
              {d.status === 'open' ? (
                <div className="mt-3 flex gap-2">
                  <Button
                    className="min-h-10 px-3 text-xs"
                    disabled={mutation.isPending}
                    onClick={() => {
                      if (window.confirm('Verser les fonds séquestrés à l\'intervenant ?')) {
                        mutation.mutate({ id: d.id, decision: 'release' });
                      }
                    }}
                  >
                    Verser les fonds
                  </Button>
                  <Button
                    variant="danger"
                    className="min-h-10 px-3 text-xs"
                    disabled={mutation.isPending}
                    onClick={() => {
                      if (window.confirm('Rembourser le client ?')) {
                        mutation.mutate({ id: d.id, decision: 'refund' });
                      }
                    }}
                  >
                    Rembourser
                  </Button>
                </div>
              ) : null}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}

function StatsCards() {
  const query = useQuery({ queryKey: ['bo-stats'], queryFn: fetchBackofficeStats });
  if (query.isPending) return <Spinner label="Chargement des indicateurs…" />;
  if (query.isError || !query.data) return null;

  const cards: { label: string; value: number; icon: LucideIcon }[] = [
    { label: 'Membres actifs', value: query.data.members_active, icon: User },
    { label: 'Demandes publiées', value: query.data.requests_published, icon: Briefcase },
    { label: 'Missions ouvertes', value: query.data.missions_open, icon: Briefcase },
    { label: 'Signalements à traiter', value: query.data.alerts_open, icon: Bell },
  ];

  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Indicateurs">
      {cards.map(({ label, value, icon: Icon }) => (
        <li key={label}>
          <Card className="p-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Icon className="h-4 w-4" aria-hidden />
            </span>
            <p className="mt-2 font-display text-2xl font-extrabold text-ink-900">{value}</p>
            <p className="text-xs text-muted">{label}</p>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export default function BackofficePage() {
  const { user, loading } = useAuth();
  const [tab, setTab] = useState<Tab>('intervenants');

  if (loading) return <Spinner />;
  if (!user || (user.role !== 'responsable' && user.role !== 'admin')) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
          Accès restreint / Modération
        </p>
        <h1 className="font-display text-2xl font-extrabold text-ink-900">Administration</h1>
        <p className="text-sm text-muted">
          Suivez les signalements et l’activité de la plateforme.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-line bg-ink-900 p-4 text-white">
        <Lock className="mt-0.5 h-5 w-5 shrink-0 text-mint-300" aria-hidden />
        <p className="text-sm text-white/80">
          <strong className="text-white">Espace réservé aux administrateurs.</strong> Les accès de
          modération sont distincts des comptes membres.
        </p>
      </div>

      <StatsCards />

      <div role="tablist" aria-label="Sections back-office" className="grid grid-cols-3 gap-1 rounded-xl bg-canvas p-1">
        {TABS.map((t) => (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={tab === t.value}
            onClick={() => setTab(t.value)}
            className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${
              tab === t.value ? 'bg-white text-brand-800 shadow-sm' : 'text-muted'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'intervenants' ? <IntervenantsTab /> : null}
      {tab === 'alertes' ? <AlertsTab /> : null}
      {tab === 'litiges' ? <DisputesTab /> : null}
    </div>
  );
}
