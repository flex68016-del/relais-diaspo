import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getToken } from '../api/client';
import { addMissionStep, deliverMission, fetchMission } from '../lib/api/missions';
import { useAuth } from '../lib/auth';
import { cacheMission, getCachedMission } from '../offline/db';
import {
  errorMessage,
  formatDateTime,
  MISSION_STATUS_ORDER,
  MISSION_STATUS_LABELS,
  STEP_TYPE_LABELS,
} from '../lib/utils';
import type { Mission, MissionStep } from '../types';
import PaymentPanel from '../components/PaymentPanel';
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Meta,
  MissionStatusBadge,
  Spinner,
} from '../components/ui';
import { MessageCircle, Phone } from 'lucide-react';

function StepTimeline({ mission }: { mission: Mission }) {
  const steps = [...(mission.steps ?? [])].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  const openProof = async (step: MissionStep) => {
    if (!step.proof_url || !mission.id) return;
    const token = getToken();
    const res = await fetch(step.proof_url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    window.open(URL.createObjectURL(blob), '_blank', 'noopener');
  };

  if (steps.length === 0) {
    return <p className="text-sm text-muted">Aucune étape déclarée pour le moment.</p>;
  }

  return (
    <ol className="relative flex flex-col gap-4 border-l-2 border-line pl-5">
      {steps.map((s) => (
        <li key={s.id} className="relative">
          <span
            className="absolute -left-[1.45rem] top-1 h-3 w-3 rounded-full bg-brand-700 ring-4 ring-brand-50"
            aria-hidden
          />
          <p className="text-sm font-display font-extrabold text-ink-900">
            {STEP_TYPE_LABELS[s.step_type] ?? s.step_type}
          </p>
          <p className="text-sm text-muted">{s.note}</p>
          <p className="mt-1 text-xs text-muted">
            {s.actor.pseudonym} · {formatDateTime(s.created_at)}
          </p>
          {s.proof_url ? (
            <button
              type="button"
              onClick={() => void openProof(s)}
              className="mt-1 min-h-9 text-xs font-semibold text-brand-700 underline"
            >
              Voir la preuve
            </button>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function StepForm({ missionId, onDone }: { missionId: number; onDone: () => void }) {
  const [stepType, setStepType] = useState<'in_progress' | 'proof_submitted' | 'on_the_way' | 'delivered'>(
    'in_progress',
  );
  const [note, setNote] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: () => addMissionStep(missionId, { step_type: stepType, note: note.trim(), proof }),
    onSuccess: () => {
      setNote('');
      setProof(null);
      if (fileRef.current) fileRef.current.value = '';
      onDone();
    },
    onError: (err) => setError(errorMessage(err, 'Envoi de l\'étape impossible.')),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim().length < 3) {
      setError('Merci de décrire l\'étape en quelques mots.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Card className="border-brand-300">
      <h3 className="mb-3 font-display font-extrabold text-ink-900">Déclarer une étape</h3>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="step-type" className="text-sm font-medium text-ink-800">
            Étape
          </label>
          <select
            id="step-type"
            value={stepType}
            onChange={(e) =>
              setStepType(
                e.target.value as 'in_progress' | 'proof_submitted' | 'on_the_way' | 'delivered',
              )
            }
            className="min-h-11 rounded-xl border border-line bg-white px-3 py-2.5 text-base focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/30"
          >
            {(['in_progress', 'proof_submitted', 'on_the_way', 'delivered'] as const).map((t) => (
              <option key={t} value={t}>
                {STEP_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <Field
          label="Note"
          placeholder="Ce qui a été fait, ce qui suit…"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          required
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="step-proof" className="text-sm font-medium text-ink-800">
            Preuve (photo ou reçu, optionnel)
          </label>
          <input
            id="step-proof"
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,application/pdf"
            onChange={(e) => setProof(e.target.files?.[0] ?? null)}
            className="min-h-11 rounded-xl border border-line bg-white px-3 py-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-brand-800"
          />
        </div>
        {error ? <Alert>{error}</Alert> : null}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Envoi…' : 'Publier l\'étape'}
        </Button>
      </form>
    </Card>
  );
}

export default function MissionDetailPage() {
  const { id } = useParams();
  const missionId = Number(id);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [deliveryCode, setDeliveryCode] = useState('');
  const [deliverError, setDeliverError] = useState<string | null>(null);
  const [deliverInfo, setDeliverInfo] = useState<string | null>(null);
  const [offlineMission, setOfflineMission] = useState<Mission | null>(null);

  const query = useQuery({
    queryKey: ['mission', missionId],
    queryFn: () => fetchMission(missionId),
    enabled: Number.isFinite(missionId),
    refetchInterval: 15_000,
  });

  const mission = query.data ?? offlineMission;

  // Mise en cache offline des missions consultées
  useEffect(() => {
    if (query.data) void cacheMission(query.data).catch(() => undefined);
  }, [query.data]);

  // Chargement du cache offline en cas d'erreur réseau
  useEffect(() => {
    if (!query.isError || offlineMission) return;
    let cancelled = false;
    void getCachedMission(missionId)
      .then((m) => {
        if (!cancelled && m) setOfflineMission(m);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [query.isError, offlineMission, missionId]);

  const deliverMutation = useMutation({
    mutationFn: () => deliverMission(missionId, deliveryCode.trim()),
    onSuccess: (res) => {
      setDeliverInfo(res.message);
      setDeliverError(null);
      void queryClient.invalidateQueries({ queryKey: ['mission', missionId] });
    },
    onError: (err) => setDeliverError(errorMessage(err, 'Code de remise invalide.')),
  });

  if (query.isPending && !offlineMission) return <Spinner />;
  if (!mission) {
    return <Alert>{errorMessage(query.error, 'Mission introuvable ou hors connexion.')}</Alert>;
  }

  const isClient = user?.id === mission.client.id;
  const isIntervenant = user?.id === mission.intervenant.id;
  const currentIndex = MISSION_STATUS_ORDER.indexOf(mission.status as (typeof MISSION_STATUS_ORDER)[number]);

  return (
    <div className="flex flex-col gap-4 pb-8">
      <Link
        to="/"
        className="inline-flex w-fit items-center gap-1 text-sm font-bold text-brand-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Retour au suivi
      </Link>

      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
          Missions / Suivi
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-ink-900">Suivi de la mission</h1>
        <p className="mt-1 text-sm text-muted">
          Consultez la chronologie, les preuves et la validation de remise au même endroit.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <MissionStatusBadge status={mission.status} />
        {offlineMission && !query.data ? <Badge tone="amber">Hors connexion (cache)</Badge> : null}
      </div>

      <Card>
        <h2 className="font-display text-lg font-extrabold text-ink-900">
          {mission.request?.title ?? `Mission #${mission.id}`}
        </h2>
        <p className="mt-1 text-sm text-muted">
          Client : {mission.client.pseudonym} · Intervenant : {mission.intervenant.pseudonym}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
          <Meta label="Ville" value={mission.request?.city ?? '—'} />
          <Meta label="Budget max" value={mission.request ? `${mission.request.budget_max_xof.toLocaleString('fr-FR')} FCFA` : '—'} />
        </dl>

        {/* Chronologie numérotée des statuts */}
        <div className="mt-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">
            Chronologie des statuts
          </p>
          <p className="mb-2 text-xs text-muted">
            Les changements de statut s’affichent avec leur date et leur heure.
          </p>
          <ol className="flex flex-col gap-1.5">
            {MISSION_STATUS_ORDER.map((s, i) => {
              const done = i < currentIndex;
              const current = i === currentIndex;
              return (
                <li key={s} className="flex items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      done
                        ? 'bg-brand-700 text-white'
                        : current
                          ? 'bg-gold-400 text-ink-900'
                          : 'bg-canvas text-muted'
                    }`}
                    aria-hidden
                  >
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <span className={`text-sm ${current ? 'font-bold text-ink-900' : done ? 'text-ink-800' : 'text-muted'}`}>
                    {MISSION_STATUS_LABELS[s]}
                  </span>
                  {current ? <span className="text-xs font-bold text-gold-500">(en cours)</span> : null}
                </li>
              );
            })}
          </ol>
          {mission.status === 'cancelled' ? (
            <p className="mt-2 text-sm font-bold text-muted">Annulée · état de sortie du parcours</p>
          ) : null}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <Link to={`/missions/${mission.id}/chat`} className="contents">
          <Button variant="secondary" className="w-full">
            <MessageCircle className="h-4 w-4" aria-hidden /> Chat
          </Button>
        </Link>
        <Link to={`/missions/${mission.id}/call`} className="contents">
          <Button variant="secondary" className="w-full">
            <Phone className="h-4 w-4" aria-hidden /> Appel audio
          </Button>
        </Link>
      </div>

      {isClient && mission.delivery_code_hint ? (
        <Alert tone="info">
          Votre code de remise : <strong className="font-mono tracking-widest">{mission.delivery_code_hint}</strong>.
          Communiquez-le à l'intervenant uniquement lors de la remise des biens.
        </Alert>
      ) : null}

      {isClient && !['delivered', 'confirmed', 'cancelled'].includes(mission.status) ? (
        <Card>
          <h2 className="font-display font-extrabold text-ink-900">Validation de la remise</h2>
          <p className="mt-1 text-sm text-muted">
            Une mission livrée peut être confirmée avec son code de remise. Le code valide la
            remise, pas le paiement.
          </p>
          <form
            className="flex flex-col gap-3"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (deliveryCode.trim().length === 6) deliverMutation.mutate();
            }}
          >
            <Field
              label="Code de remise (6 chiffres)"
              inputMode="numeric"
              maxLength={6}
              value={deliveryCode}
              onChange={(e) => setDeliveryCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              required
            />
            {deliverError ? <Alert>{deliverError}</Alert> : null}
            {deliverInfo ? <Alert tone="success">{deliverInfo}</Alert> : null}
            <Button type="submit" disabled={deliverMutation.isPending || deliveryCode.length !== 6}>
              {deliverMutation.isPending ? 'Validation…' : 'Confirmer la remise'}
            </Button>
          </form>
        </Card>
      ) : null}

      {isIntervenant && !['confirmed', 'cancelled'].includes(mission.status) ? (
        <StepForm
          missionId={mission.id}
          onDone={() => void queryClient.invalidateQueries({ queryKey: ['mission', missionId] })}
        />
      ) : null}

      <Card>
        <h2 className="font-display font-extrabold text-ink-900">Preuves</h2>
        <p className="mt-1 text-sm text-muted">
          Reçu d’achat, compte rendu, rapports photos ou photos datées selon le type de demande.
          Les photos de construction indiquent leur date de prise de vue.
        </p>
        <div className="mt-3">
          <StepTimeline mission={mission} />
        </div>
      </Card>

      <PaymentPanel mission={mission} />
    </div>
  );
}
