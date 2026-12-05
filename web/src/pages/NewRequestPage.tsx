import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Briefcase, ChartColumn, Home, Lock, Plus, Trash2, Wallet } from 'lucide-react';
import { createRequest } from '../lib/api/requests';
import { useAuth } from '../lib/auth';
import { errorMessage } from '../lib/utils';
import type { RequestType } from '../types';
import { Alert, Button, Card, Checkbox, Field, TextArea } from '../components/ui';

interface Article {
  name: string;
  quantity: string;
  approx_price_xof: string;
}

interface Milestone {
  label: string;
  amount_xof: string;
}

const TYPE_OPTIONS: { value: RequestType; label: string; hint: string; icon: typeof Wallet }[] = [
  { value: 'course', label: 'Courses', hint: 'Articles à acheter, budget plafond et reçu.', icon: Wallet },
  { value: 'service', label: 'Services', hint: 'Intervention, rendez-vous et compte rendu.', icon: Briefcase },
  { value: 'maison', label: 'Maisons vides', hint: 'Surveillance, candidatures et rapports photos.', icon: Home },
  { value: 'construction', label: 'Construction', hint: 'Travaux, devis et photos datées.', icon: ChartColumn },
];

export default function NewRequestPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [type, setType] = useState<RequestType>('course');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [budget, setBudget] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');

  // Champs dynamiques par type
  const [articles, setArticles] = useState<Article[]>([{ name: '', quantity: '1', approx_price_xof: '' }]);
  const [deadline, setDeadline] = useState('');
  const [category, setCategory] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [propertyDesc, setPropertyDesc] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [photoReport, setPhotoReport] = useState(true);
  const [worksDesc, setWorksDesc] = useState('');
  const [quote, setQuote] = useState('');
  const [milestones, setMilestones] = useState<Milestone[]>([{ label: '', amount_xof: '' }]);

  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const buildPayload = (): Record<string, unknown> => {
    switch (type) {
      case 'course':
        return {
          articles: articles
            .filter((a) => a.name.trim() !== '')
            .map((a) => ({
              name: a.name.trim(),
              quantity: Number(a.quantity) || 1,
              ...(a.approx_price_xof ? { approx_price_xof: Number(a.approx_price_xof) } : {}),
            })),
          ...(deadline ? { deadline } : {}),
        };
      case 'service':
        return {
          category: category.trim() || 'Autre',
          details: description.trim(),
          ...(preferredDate ? { preferred_datetime: preferredDate } : {}),
        };
      case 'maison':
        return {
          property_description: propertyDesc.trim() || description.trim(),
          start_date: startDate,
          end_date: endDate,
          photo_report: photoReport,
        };
      case 'construction':
        return {
          works_description: worksDesc.trim() || description.trim(),
          ...(quote ? { quote_xof: Number(quote) } : {}),
          milestones: milestones
            .filter((m) => m.label.trim() !== '')
            .map((m) => ({
              label: m.label.trim(),
              ...(m.amount_xof ? { amount_xof: Number(m.amount_xof) } : {}),
            })),
        };
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setWarning(null);

    const budgetNum = Number(budget);
    if (!Number.isFinite(budgetNum) || budgetNum < 500) {
      setError('Le budget maximum doit être d\'au moins 500 FCFA.');
      return;
    }

    setBusy(true);
    try {
      const res = await createRequest({
        type,
        title: title.trim(),
        description: description.trim(),
        budget_max_xof: Math.round(budgetNum),
        city: city.trim(),
        address_private: address.trim() || undefined,
        payload: buildPayload(),
      });
      setWarning(res.warning ?? null);
      navigate(`/requests/${res.request.id}`);
    } catch (err) {
      setError(errorMessage(err, 'Publication impossible.'));
    } finally {
      setBusy(false);
    }
  };

  if (user && user.role !== 'client') {
    return (
      <Alert tone="warning">
        Seuls les clients peuvent publier une demande.{' '}
        <a href="/" className="font-semibold underline">Retour à l'accueil</a>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      <Link
        to="/"
        className="inline-flex w-fit items-center gap-1 text-sm font-bold text-brand-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Mes demandes
      </Link>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
          Espace client / Publication
        </p>
        <h1 className="mt-1 font-display text-2xl font-extrabold text-ink-900">Nouvelle demande</h1>
        <p className="mt-1 text-sm text-muted">
          Choisissez un type de demande pour ouvrir le formulaire adapté.
        </p>
      </div>

      {/* Choix du type (écran 12) */}
      <Card>
        <h2 className="font-display font-extrabold text-ink-900">Les quatre types de demandes</h2>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {TYPE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = type === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => setType(opt.value)}
                className={`flex min-h-11 items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                  active
                    ? 'border-brand-700 bg-brand-50'
                    : 'border-line bg-white hover:border-brand-600'
                }`}
              >
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${active ? 'bg-brand-700 text-white' : 'bg-canvas text-brand-700'}`}>
                  <Icon className="h-4.5 w-4.5" aria-hidden />
                </span>
                <span>
                  <span className={`block text-sm font-bold ${active ? 'text-brand-800' : 'text-ink-900'}`}>
                    {opt.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">{opt.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex items-start gap-3 rounded-xl bg-brand-50 p-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
          <p className="text-sm text-ink-800">
            <strong>Publication sans coordonnées.</strong> Ne partagez pas de coordonnées
            personnelles dans votre demande.
          </p>
        </div>
      </Card>

      <Card>
        <h2 className="font-display font-extrabold text-ink-900">Informations à publier</h2>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-5">
          <Field
            label="Titre"
            placeholder="Ex. : Courses au marché de Ganhi"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={140}
            required
          />
          <TextArea
            label="Description"
            placeholder="Décrivez précisément ce que vous attendez…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
            required
          />

          {type === 'course' ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ink-800">Articles à acheter</span>
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-9 px-3 text-xs"
                  onClick={() => setArticles([...articles, { name: '', quantity: '1', approx_price_xof: '' }])}
                >
                  <Plus className="h-4 w-4" aria-hidden /> Ajouter
                </Button>
              </div>
              {articles.map((a, i) => (
                <div key={i} className="grid grid-cols-[1fr_4.5rem_6rem_auto] items-end gap-2">
                  <Field
                    label={i === 0 ? 'Article' : ''}
                    aria-label={`Article ${i + 1}`}
                    placeholder="Riz, huile…"
                    value={a.name}
                    onChange={(e) =>
                      setArticles(articles.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))
                    }
                  />
                  <Field
                    label={i === 0 ? 'Qté' : ''}
                    aria-label={`Quantité article ${i + 1}`}
                    type="number"
                    min={1}
                    value={a.quantity}
                    onChange={(e) =>
                      setArticles(articles.map((x, j) => (j === i ? { ...x, quantity: e.target.value } : x)))
                    }
                  />
                  <Field
                    label={i === 0 ? 'Prix env. (FCFA)' : ''}
                    aria-label={`Prix approximatif article ${i + 1}`}
                    type="number"
                    min={0}
                    value={a.approx_price_xof}
                    onChange={(e) =>
                      setArticles(articles.map((x, j) => (j === i ? { ...x, approx_price_xof: e.target.value } : x)))
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Retirer l'article ${i + 1}`}
                    className="min-h-11 min-w-11 text-muted"
                    disabled={articles.length <= 1}
                    onClick={() => setArticles(articles.filter((_, j) => j !== i))}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              ))}
              <Field
                label="Délai souhaité"
                placeholder="Ex. : aujourd'hui avant 18h, sous 48h…"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>
          ) : null}

          {type === 'service' ? (
            <div className="flex flex-col gap-4">
              <Field
                label="Catégorie de service"
                placeholder="Ex. : Ménage, Couture, Réparation…"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <Field
                label="Date / heure de rendez-vous souhaitée"
                type="datetime-local"
                value={preferredDate}
                onChange={(e) => setPreferredDate(e.target.value)}
              />
            </div>
          ) : null}

          {type === 'maison' ? (
            <div className="flex flex-col gap-4">
              <TextArea
                label="Description du logement"
                placeholder="Type de logement, nombre de pièces, points de vigilance…"
                value={propertyDesc}
                onChange={(e) => setPropertyDesc(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Début de la garde"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
                <Field
                  label="Fin de la garde"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
              <Checkbox
                label="Je souhaite un rapport photo régulier de la garde."
                checked={photoReport}
                onChange={setPhotoReport}
              />
            </div>
          ) : null}

          {type === 'construction' ? (
            <div className="flex flex-col gap-3">
              <TextArea
                label="Description des travaux"
                placeholder="Nature des travaux, surface, contraintes…"
                value={worksDesc}
                onChange={(e) => setWorksDesc(e.target.value)}
              />
              <Field
                label="Devis approximatif (FCFA)"
                type="number"
                min={0}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
              />
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-ink-800">Jalons de paiement</span>
                <Button
                  type="button"
                  variant="secondary"
                  className="min-h-9 px-3 text-xs"
                  onClick={() => setMilestones([...milestones, { label: '', amount_xof: '' }])}
                >
                  <Plus className="h-4 w-4" aria-hidden /> Ajouter
                </Button>
              </div>
              {milestones.map((m, i) => (
                <div key={i} className="grid grid-cols-[1fr_6rem_auto] items-end gap-2">
                  <Field
                    label={i === 0 ? 'Jalon' : ''}
                    aria-label={`Jalon ${i + 1}`}
                    placeholder="Ex. : Gros œuvre, Plomberie…"
                    value={m.label}
                    onChange={(e) =>
                      setMilestones(milestones.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))
                    }
                  />
                  <Field
                    label={i === 0 ? 'Montant (FCFA)' : ''}
                    aria-label={`Montant jalon ${i + 1}`}
                    type="number"
                    min={0}
                    value={m.amount_xof}
                    onChange={(e) =>
                      setMilestones(milestones.map((x, j) => (j === i ? { ...x, amount_xof: e.target.value } : x)))
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={`Retirer le jalon ${i + 1}`}
                    className="min-h-11 min-w-11 text-muted"
                    disabled={milestones.length <= 1}
                    onClick={() => setMilestones(milestones.filter((_, j) => j !== i))}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </Button>
                </div>
              ))}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field
              label="Ville"
              placeholder="Ex. : Cotonou"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
            />
            <Field
              label="Budget maximum (FCFA)"
              type="number"
              min={500}
              step={500}
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              required
            />
          </div>
          <Field
            label="Adresse précise (optionnel)"
            placeholder="Quartier, rue, repère…"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            hint="Visible uniquement par l'intervenant attribué, après acceptation de son offre."
          />

          {warning ? <Alert tone="warning">{warning}</Alert> : null}
          {error ? <Alert>{error}</Alert> : null}

          <Button type="submit" disabled={busy}>
            {busy ? 'Publication…' : 'Publier la demande'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
