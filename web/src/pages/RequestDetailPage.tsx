import { useState, type FormEvent } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { acceptOffer, fetchRequest, submitOffer } from '../lib/api/requests';
import { useAuth } from '../lib/auth';
import { errorMessage, formatXof, REQUEST_TYPE_LABELS } from '../lib/utils';
import type { ServiceRequest } from '../types';
import {
  Alert,
  Badge,
  Button,
  Card,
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
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Articles</dt>
          <dd className="mt-1 space-y-1 text-sm text-slate-800">
            {(p.articles as { name: string; quantity: number; approx_price_xof?: number }[]).map(
              (a, i) => (
                <div key={i} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                  <span>
                    {a.name} × {a.quantity}
                  </span>
                  <span className="text-slate-500">
                    {a.approx_price_xof ? `≈ ${formatXof(a.approx_price_xof)}` : ''}
                  </span>
                </div>
              ),
            )}
            {typeof p.deadline === 'string' && p.deadline ? (
              <p className="mt-1 text-xs text-slate-500">Délai : {p.deadline}</p>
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
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Jalons</dt>
          <dd className="mt-1 space-y-1 text-sm text-slate-800">
            {(p.milestones as { label: string; amount_xof?: number }[]).map((m, i) => (
              <div key={i} className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                <span>{m.label}</span>
                <span className="text-slate-500">{m.amount_xof ? formatXof(m.amount_xof) : ''}</span>
              </div>
            ))}
          </dd>
        </div>
      ) : null}
    </dl>
  );
}

function OfferForm({ requestId, onDone }: { requestId: number; onDone: () => void }) {
  const [price, setPrice] = useState('');
  const [hours, setHours] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: () =>
      submitOffer(requestId, {
        price_xof: Math.round(Number(price)),
        estimated_hours: Number(hours) || 0,
        message: message.trim(),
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
    <Card className="border-teal-200">
      <h3 className="mb-3 font-semibold text-slate-900">Faire une offre</h3>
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
          label="Message à l'intention du client"
          placeholder="Présentez votre expérience, votre méthode… (aucun contact ne sera échangé)"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={1000}
          required
        />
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
      <div className="flex flex-wrap items-center gap-2">
        <TypeBadge type={r.type} />
        <RequestStatusBadge status={r.status} />
        <Badge tone="slate">{REQUEST_TYPE_LABELS[r.type]}</Badge>
      </div>

      <Card>
        <h1 className="text-xl font-bold text-slate-900">{r.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-700">{r.description}</p>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
          <Meta label="Budget maximum" value={formatXof(r.budget_max_xof)} />
          <Meta label="Ville" value={r.city} />
          {r.address_private ? <Meta label="Adresse" value={r.address_private} /> : null}
          <Meta label="Publiée le" value={new Date(r.created_at).toLocaleDateString('fr-FR')} />
        </dl>
        <div className="mt-4">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Détails</p>
          <div className="mt-2">
            <PayloadSummary request={r} />
          </div>
        </div>
      </Card>

      {r.mission ? (
        <Card className="border-teal-300 bg-teal-50/50">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900">Mission en cours</h2>
              <p className="text-sm text-slate-600">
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

      <section aria-labelledby="offers-heading">
        <h2 id="offers-heading" className="mb-3 text-lg font-semibold text-slate-900">
          Offres ({offers.length})
        </h2>
        {offers.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-4 text-sm text-slate-500">
            Aucune offre pour le moment.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {offers.map((o) => (
              <li key={o.id}>
                <Card className={o.status === 'accepted' ? 'border-emerald-300' : ''}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{o.intervenant.pseudonym}</p>
                      <p className="mt-1 text-sm text-slate-700">{o.message}</p>
                      <p className="mt-2 text-xs text-slate-500">
                        {o.estimated_hours > 0 ? `Délai estimé : ${o.estimated_hours} h · ` : ''}
                        Statut : {o.status === 'pending' ? 'En attente' : o.status === 'accepted' ? 'Acceptée' : 'Refusée'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-teal-800">{formatXof(o.price_xof)}</p>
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
                          Accepter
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

      {isIntervenant && r.status === 'published' && !r.mission ? (
        showOfferForm ? (
          <OfferForm requestId={r.id} onDone={() => {
            setShowOfferForm(false);
            void queryClient.invalidateQueries({ queryKey: ['request', requestId] });
          }} />
        ) : (
          <Button onClick={() => setShowOfferForm(true)}>Faire une offre</Button>
        )
      ) : null}

      {acceptInfo && r.mission?.id ? (
        <Button onClick={() => navigate(`/missions/${r.mission!.id}`)}>Voir la mission</Button>
      ) : null}
    </div>
  );
}
