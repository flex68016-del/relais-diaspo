import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { deleteAccount, updatePreferences } from '../lib/api/auth';
import { useAuth } from '../lib/auth';
import { errorMessage } from '../lib/utils';
import { Alert, Button, Card, Spinner } from '../components/ui';

function Toggle({
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-sm font-bold text-ink-900">{label}</p>
        <p className="text-xs text-muted">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
          checked ? 'bg-brand-700' : 'bg-line'
        }`}
      >
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-0.5'
          }`}
          aria-hidden
        />
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const prefs = user?.preferences ?? { mission_updates: true, weekly_summary: false };

  const prefsMutation = useMutation({
    mutationFn: updatePreferences,
    onSuccess: async () => {
      await refreshUser();
      setMessage({ tone: 'success', text: 'Préférences enregistrées.' });
    },
    onError: (err) => setMessage({ tone: 'error', text: errorMessage(err, 'Enregistrement impossible.') }),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAccount,
    onSuccess: async () => {
      await logout();
      navigate('/login');
    },
    onError: (err) => setMessage({ tone: 'error', text: errorMessage(err, 'Suppression impossible.') }),
  });

  if (!user) return <Spinner />;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Mon compte / Sécurité</p>
        <h1 className="font-display text-2xl font-extrabold text-ink-900">Paramètres</h1>
        <p className="text-sm text-muted">
          Choisissez ce que vous partagez et protégez votre compte.
        </p>
      </div>

      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      {/* Confidentialité */}
      <Card>
        <h2 className="font-display font-extrabold text-ink-900">Confidentialité</h2>
        <dl className="mt-2 divide-y divide-line">
          <div className="flex items-center justify-between py-3">
            <dt className="text-sm font-bold text-ink-900">Adresse e-mail publique</dt>
            <dd className="text-sm text-muted">Masquée</dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="text-sm font-bold text-ink-900">Téléphone public</dt>
            <dd className="text-sm text-muted">Masqué</dd>
          </div>
          <div className="flex items-center justify-between py-3">
            <dt className="text-sm font-bold text-ink-900">Messages et appels</dt>
            <dd className="text-sm text-muted">Dans la plateforme</dd>
          </div>
        </dl>
        <div className="mt-2 flex items-start gap-3 rounded-xl bg-brand-50 p-3">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
          <p className="text-sm text-ink-800">
            <strong>Protection par défaut.</strong> Les membres n’accèdent pas à vos coordonnées privées.
          </p>
        </div>
      </Card>

      {/* Sécurité du compte */}
      <Card>
        <h2 className="font-display font-extrabold text-ink-900">Sécurité du compte</h2>
        <dl className="mt-2 divide-y divide-line">
          <div className="flex items-center justify-between py-3">
            <dt className="text-sm font-bold text-ink-900">Vérification en deux étapes</dt>
            <dd className="flex items-center gap-1.5 text-sm text-muted">
              <ShieldCheck className="h-4 w-4 text-brand-700" aria-hidden />
              {user.otp_verified ? 'Activée' : 'Non vérifiée'}
            </dd>
          </div>
        </dl>
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={async () => {
            await logout();
            navigate('/login');
          }}
        >
          <LogOut className="h-4 w-4" aria-hidden />
          Se déconnecter
        </Button>
      </Card>

      {/* Notifications */}
      <Card>
        <h2 className="font-display font-extrabold text-ink-900">Préférences de notification</h2>
        <div className="mt-1 divide-y divide-line">
          <Toggle
            label="Mises à jour de mission"
            description="Offres, étapes, preuves et paiements."
            checked={prefs.mission_updates}
            disabled={prefsMutation.isPending}
            onChange={(v) => prefsMutation.mutate({ mission_updates: v })}
          />
          <Toggle
            label="Résumé hebdomadaire"
            description="Un récapitulatif de votre activité."
            checked={prefs.weekly_summary}
            disabled={prefsMutation.isPending}
            onChange={(v) => prefsMutation.mutate({ weekly_summary: v })}
          />
        </div>
      </Card>

      {/* Zone sensible */}
      <Card className="border-red-200">
        <h2 className="font-display font-extrabold text-red-700">Supprimer mon compte</h2>
        <p className="mt-1 text-sm text-muted">
          Vos données personnelles seront anonymisées conformément à la Loi n° 2019-014.
          Cette action est irréversible.
        </p>
        {confirmDelete ? (
          <div className="mt-3 flex flex-col gap-2">
            <Alert tone="warning">Confirmez la suppression définitive de votre compte.</Alert>
            <div className="flex gap-2">
              <Button
                variant="danger"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate()}
              >
                {deleteMutation.isPending ? 'Suppression…' : 'Confirmer la suppression'}
              </Button>
              <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
                Annuler
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" className="mt-3" onClick={() => setConfirmDelete(true)}>
            Supprimer mon compte
          </Button>
        )}
      </Card>
    </div>
  );
}
