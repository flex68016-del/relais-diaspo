import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { Lock, User as UserIcon } from 'lucide-react';
import { updateProfile, type ProfilePayload } from '../lib/api/auth';
import { useAuth } from '../lib/auth';
import { errorMessage } from '../lib/utils';
import { Alert, Badge, Button, Card, Field, Spinner, TextArea } from '../components/ui';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();

  const [headline, setHeadline] = useState(user?.headline ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [city, setCity] = useState(user?.city ?? '');
  const [country, setCountry] = useState(user?.country ?? '');
  const [skillsText, setSkillsText] = useState((user?.skills ?? []).join(', '));
  const [saved, setSaved] = useState(false);

  const mutation = useMutation({
    mutationFn: async (payload: ProfilePayload) => {
      const u = await updateProfile(payload);
      await refreshUser();
      return u;
    },
    onSuccess: () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 4000);
    },
  });

  if (!user) return <Spinner />;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    mutation.mutate({
      headline: headline.trim() || null,
      bio: bio.trim() || null,
      city: city.trim() || null,
      country: country.trim() || null,
      skills: skills.length > 0 ? skills : null,
    });
  };

  const location = [user.city, user.country].filter(Boolean).join(', ');

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Mon compte</p>
        <h1 className="font-display text-2xl font-extrabold text-ink-900">Mon profil</h1>
        <p className="text-sm text-muted">
          Gérez les informations visibles par les membres du réseau.
        </p>
      </div>

      {saved ? <Alert tone="success">Profil enregistré. Vos informations publiques ont été mises à jour.</Alert> : null}
      {mutation.isError ? <Alert>{errorMessage(mutation.error, 'Enregistrement impossible.')}</Alert> : null}

      {/* Carte de présentation */}
      <Card>
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-800">
            <UserIcon className="h-7 w-7" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-display text-xl font-extrabold text-ink-900">{user.pseudonym}</p>
            <p className="text-sm text-muted">
              {[user.headline, location].filter(Boolean).join(' · ') || 'Profil à compléter'}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="teal">{user.role === 'intervenant' ? 'Intervenant' : 'Client'}</Badge>
              {user.otp_verified ? <Badge tone="green">Vérifié</Badge> : null}
              {(user.skills ?? []).map((s) => (
                <Badge key={s} tone="slate">
                  {s}
                </Badge>
              ))}
            </div>
          </div>
        </div>
        {user.bio ? <p className="mt-4 text-sm text-ink-800">{user.bio}</p> : null}
      </Card>

      {/* Formulaire profil public */}
      <Card>
        <h2 className="font-display text-lg font-extrabold text-ink-900">Informations publiques</h2>
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
          <Field
            label="Titre / métier"
            placeholder="Ex. : Designer produit · Paris, France"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            maxLength={120}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ville" value={city} onChange={(e) => setCity(e.target.value)} maxLength={80} />
            <Field label="Pays" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={80} />
          </div>
          <Field
            label="Compétences"
            hint="Séparées par des virgules (10 max)."
            placeholder="Ex. : Courses, Ménage, Électricité"
            value={skillsText}
            onChange={(e) => setSkillsText(e.target.value)}
          />
          <TextArea
            label="Présentation"
            placeholder="Quelques mots sur vous et votre activité…"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={1000}
          />
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? 'Enregistrement…' : 'Enregistrer le profil'}
          </Button>
        </form>
      </Card>

      {/* Confidentialité */}
      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" aria-hidden />
            <div>
              <h2 className="font-display font-extrabold text-ink-900">
                Vos coordonnées ne sont pas publiques
              </h2>
              <p className="mt-1 text-sm text-muted">
                L’adresse e-mail et le numéro de téléphone restent masqués pour tous les membres.
              </p>
            </div>
          </div>
          <Link
            to="/settings"
            className="shrink-0 rounded-md px-3 py-2 text-sm font-bold text-brand-700 hover:bg-brand-50"
          >
            Paramètres
          </Link>
        </div>
      </Card>
    </div>
  );
}
