import { useState, type FormEvent } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Download, Paperclip } from 'lucide-react';
import { acceptOffer, fetchRequest, submitOffer } from '../lib/api/requests';
import { downloadProtectedFile } from '../api/client';
import { useAuth } from '../lib/auth';
import { errorMessage, formatXof, REQUEST_TYPE_LABELS } from '../lib/utils';
import type { RequestType, ServiceRequest } from '../types';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Field,
  Meta,
  MissionStatusBadge,
  RequestStatusBadge,
  Spinner,
  TextArea,
  TypeBadge,
} from '../components/ui';

function PayloadSummary({ request }: { request: ServiceRequest }) {
  const p = request.payload ?? {};
  return (
    <dl className="grid grid-cols-2 gap-3">
      {request.type === 'course' && Array.isArray(p.articles) ? (
        <div className="col-span-2">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">Articles</dt>
          <dd className="mt-1 space-y-1 text-sm text-ink-800">
            {(p.articles as { name: string; quantity: number; approx_price_xof?: number }[]).map(
              (a, i) => (
                <div key={i} className="flex justify-between rounded-lg bg-canvas px-3 py-1.5">
                  <span>
                    {a.name} × {a.quantity}
                  </span>
                  <span className="text-muted">
                    {a.approx_price_xof ? `≈ ${formatXof(a.approx_price_xof)}` : ''}
                  </span>
                </div>
              ),
            )}
            {typeof p.deadline === 'string' && p.deadline ? (
              <p className="mt-1 text-xs text-muted">Délai : {p.deadline}</p>
            ) : null}
          </dd>
        </div>
      ) : null}
      {request.type === 'service' && typeof p.category === 'string' ? (
        <Meta label="Catégorie" value={p.category} />
      ) : null}
      {request.type === 'service' && typeof p.preferred_datetime === 'string' ? (
        <Meta label="Rendez-vous souhaité" value={p.preferred_datetime.replace('T', ' à ')} />
      ) : null}
      {request.type === 'maison' && typeof p.start_date === 'string' ? (
        <Meta label="Période de garde" value={`${p.start_date} → ${p.end_date ?? '…'}`} />
      ) : null}
      {request.type === 'maison' && p.photo_report !== undefined ? (
        <Meta label="Rapport photo" value={p.photo_report ? 'Oui' : 'Non'} />
      ) : null}
      {request.type === 'construction' && Array.isArray(p.milestones) && p.milestones.length > 0 ? (
        <div className="col-span-2">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">Jalons</dt>
          <dd className="mt-1 space-y-1 text-sm text-ink-800">
            {(p.milestones as { label: string; amount_xof?: number }[]).map((m, i) => (
              <div key={i} className="flex justify-between rounded-lg bg-canvas px-3 py-1.5">
                <span>{m.label}</span>
                <span className="text-muted">{m.amount_xof ? formatXof(m.amount_xof) : ''}</span>
              </div>
            ))}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function OfferForm({
  requestId,
  requestType,
  onDone,
}: {
  requestId: number;
  requestType: RequestType;
  onDone: () => void;
}) {
  const [price, setPrice] = useState('');
  const [hours, setHours] = useState('');
  const [message, setMessage] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const attachmentLabel =
    requestType === 'construction'
      ? 'Joindre un devis'
      : requestType === 'maison'
        ? 'Joindre une candidature'
        : 'Joindre une pièce (optionnel)';
  const attachmentHint =
    requestType === 'maison'
      ? 'Votre candidature est transmise au client sans coordonnées personnelles.'
      : requestType === 'construction'
        ? 'Le devis est visible par le client qui compare les offres.'
        : 'PDF ou image, 5 Mo maximum.';

  const mutation = useMutation({
    mutationFn: () =>
      submitOffer(requestId, {
        price_xof: Math.round(Number(price)),
        estimated_hours: Number(hours) || 0,
        message: message.trim(),
        attachment,
      }),
    onSuccess: onDone,
    onError: (err) => setError(errorMessage(err, 'Envoi de l\'offre impossible.')),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!Number.isFinite(Number(price)) || Number(price) <= 0) {
      setError('Indiquez un prix valide en FCFA.');
      return;
    }
    mutation.mutate();
  };

  return (
    <Card className="border-brand-300">
      <h3 className="mb-3 font-display font-extrabold text-ink-900">Faire une offre</h3>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Prix proposé (FCFA)"
            type="number"
            min={1}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
          <Field
            label="Délai estimé (h)"
            type="number"
            min={0}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
        </div>
        <TextArea
          label="Note à l’attention du client"
          placeholder="Présentez votre expérience, votre méthode… (aucun contact ne sera échangé)"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={500}
          required
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="offer-attachment" className="text-xs font-bold uppercase tracking-wider text-muted">
            {attachmentLabel}
          </label>
          <input
            id="offer-attachment"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf"
            onChange={(e) => setAttachment(e.target.files?.[0] ?? null)}
            className="min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink-900 file:mr-3 file:rounded-md file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-brand-800"
          />
          <p className="text-xs text-muted">{attachmentHint}</p>
        </div>
        {error ? <Alert>{error}</Alert> : null}
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? 'Envoi…' : 'Envoyer mon offre'}
        </Button>
      </form>
    </Card>
  );
}

export default function RequestDetailPage() {
  const { id } = useParams();
  const requestId = Number(id);
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [acceptInfo, setAcceptInfo] = useState<string | null>(null);
  const [offerSent, setOfferSent] = useState(false);
  const [showOfferForm, setShowOfferForm] = useState(false);

  const query = useQuery({
    queryKey: ['request', requestId],
    queryFn: () => fetchRequest(requestId),
    enabled: Number.isFinite(requestId),
  });

  const acceptMutation = useMutation({
    mutationFn: (offerId: number) => acceptOffer(offerId),
    onSuccess: (res) => {
      setAcceptInfo(
        `Offre acceptée ! Code de remise : ${res.delivery_code}. ` +
          'Conservez-le précieusement : il faudra le communiquer à l\'intervenant à la livraison.',
      );
      void queryClient.invalidateQueries({ queryKey: ['request', requestId] });
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
    onError: (err) => setAcceptError(errorMessage(err, 'Acceptation impossible.')),
  });

  if (query.isPending) return <Spinner />;
  if (query.isError || !query.data) {
    return <Alert>{errorMessage(query.error, 'Demande introuvable.')}</Alert>;
  }

  const r = query.data;
  const isOwner = user?.id === r.client.id;
  const isIntervenant = user?.role === 'intervenant';
  const offers = r.offers ?? [];

  return (
    <div className="flex flex-col gap-4 pb-8">
      <Link
        to="/"
        className="inline-flex w-fit items-center gap-1 text-sm font-bold text-brand-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Toutes les demandes
      </Link>

      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
          Demandes / Détail
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-ink-900">{r.title}</h1>
        <p className="mt-1 text-sm text-muted">
          {REQUEST_TYPE_LABELS[r.type]} · {r.city}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <TypeBadge type={r.type} />
        <RequestStatusBadge status={r.status} />
      </div>

      <Card>
        <p className="text-sm leading-relaxed text-ink-800">{r.description}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
          <Meta label="Budget maximum" value={formatXof(r.budget_max_xof)} />
          <Meta label="Ville" value={r.city} />
          {r.address_private ? <Meta label="Adresse" value={r.address_private} /> : null}
          <Meta label="Publiée le" value={new Date(r.created_at).toLocaleDateString('fr-FR')} />
        </dl>
        <div className="mt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Détails</p>
          <div className="mt-2">
            <PayloadSummary request={r} />
          </div>
        </div>
      </Card>

      {r.mission ? (
        <Card className="border-brand-300 bg-brand-50/50">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-extrabold text-ink-900">Mission en cours</h2>
              <p className="text-sm text-muted">
                Statut : <MissionStatusBadge status={r.mission.status} />
              </p>
            </div>
            <Link to={`/missions/${r.mission.id}`}>
              <Button variant="secondary" className="min-h-10 px-3 text-xs">
                Ouvrir la mission
              </Button>
            </Link>
          </div>
        </Card>
      ) : null}

      {/* Écran 07 : confirmation après envoi d'une offre */}
      {offerSent ? (
        <Card className="border-brand-300 bg-brand-50">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-brand-700" aria-hidden />
            <div>
              <h2 className="font-display font-extrabold text-ink-900">Offre envoyée</h2>
              <p className="mt-1 text-sm text-muted">
                Prochaine étape : le choix du client. Votre offre est transmise sans coordonnées
                personnelles et peut être comparée avec les autres propositions.
              </p>
              <Link to="/" className="mt-3 inline-block">
                <Button variant="secondary" className="min-h-10 px-4 text-xs">
                  Retour aux demandes
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      ) : null}

      {/* Écran 10 : comparaison des offres (côté client) */}
      <section aria-labelledby="offers-heading">
        <h2 id="offers-heading" className="font-display text-lg font-extrabold text-ink-900">
          Comparer les offres ({offers.length})
        </h2>
        {offers.length === 0 ? (
          <EmptyState
            title="Aucune offre à comparer"
            hint="Les offres d’une même demande s’afficheront côte à côte. Sélectionner une offre attribue la mission."
          />
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {offers.map((o) => (
              <li key={o.id}>
                <Card className={o.status === 'accepted' ? 'border-emerald-300' : ''}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display font-extrabold text-ink-900">{o.intervenant.pseudonym}</p>
                      <p className="mt-1 text-sm text-ink-800">{o.message}</p>
                      {o.has_attachment ? (
                        <button
                          type="button"
                          onClick={() =>
                            void downloadProtectedFile(
                              `/offers/${o.id}/attachment`,
                              o.attachment_name ?? `piece-jointe-${o.id}`,
                            ).catch(() => undefined)
                          }
                          className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
                        >
                          <Paperclip className="h-3.5 w-3.5" aria-hidden />
                          {o.attachment_name ?? 'Pièce jointe'}
                          <Download className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      ) : null}
                      <p className="mt-2 text-xs text-muted">
                        {o.estimated_hours > 0 ? `Délai : ${o.estimated_hours} h · ` : ''}
                        Statut : {o.status === 'pending' ? 'En attente' : o.status === 'accepted' ? 'Acceptée' : 'Refusée'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-display text-lg font-extrabold text-brand-800">
                        {formatXof(o.price_xof)}
                      </p>
                      <p className="text-xs text-muted">FCFA</p>
                      {isOwner && o.status === 'pending' ? (
                        <Button
                          className="mt-2 min-h-10 px-3 text-xs"
                          disabled={acceptMutation.isPending}
                          onClick={() => {
                            if (window.confirm('Accepter cette offre ? Une mission sera créée et le paiement séquestre pourra être initié.')) {
                              acceptMutation.mutate(o.id);
                            }
                          }}
                        >
                          Choisir cette offre
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {acceptError ? <Alert>{acceptError}</Alert> : null}
      {acceptInfo ? <Alert tone="success">{acceptInfo}</Alert> : null}

      {isIntervenant && r.status === 'published' && !r.mission && !offerSent ? (
        showOfferForm ? (
          <OfferForm
            requestId={r.id}
            requestType={r.type}
            onDone={() => {
              setShowOfferForm(false);
              setOfferSent(true);
              void queryClient.invalidateQueries({ queryKey: ['request', requestId] });
            }}
          />
        ) : (
          <Button onClick={() => setShowOfferForm(true)}>Proposer une offre</Button>
        )
      ) : null}

      {acceptInfo && r.mission?.id ? (
        <Button onClick={() => navigate(`/missions/${r.mission!.id}`)}>Voir la mission</Button>
      ) : null}
    </div>
  );
}
