import { useState, type FormEvent } from 'react';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { errorMessage } from '../lib/utils';
import type { UserRole } from '../types';
import { Lock } from 'lucide-react';
import { Alert, Button, Card, Checkbox, Field } from '../components/ui';

type Mode = 'login' | 'register';
type Step = 'form' | 'otp';

export default function LoginPage() {
  const { login, register, verifyOtp, user } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<Mode>('login');
  const [step, setStep] = useState<Step>('form');
  const [pendingRole, setPendingRole] = useState<UserRole>('client');
  const [otpCode, setOtpCode] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'client' | 'intervenant'>('client');
  const [specialty, setSpecialty] = useState('');
  const [consent, setConsent] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Si déjà connecté, on renvoie vers l'accueil.
  if (user && step === 'form') {
    return <Navigate to="/" replace />;
  }

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(errorMessage(err, 'Connexion impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!consent) {
      setError('Vous devez accepter le traitement de vos données (Loi n° 2019-014).');
      return;
    }
    if (role === 'intervenant' && specialty.trim() === '') {
      setError('Veuillez indiquer votre spécialité.');
      return;
    }
    setBusy(true);
    try {
      const res = await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
        specialty: role === 'intervenant' ? specialty.trim() : undefined,
        consent_accepted: consent,
      });
      setPendingRole(res.user.role);
      setOtpCode(res.otpHint ?? '');
      setInfo(
        res.otpHint
          ? 'Compte créé. En environnement de développement, le code OTP est pré-rempli.'
          : 'Compte créé. Un code de vérification vous a été envoyé.',
      );
      setStep('otp');
    } catch (err) {
      setError(errorMessage(err, 'Inscription impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await verifyOtp(otpCode.trim());
      navigate('/');
    } catch (err) {
      setError(errorMessage(err, 'Code invalide.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center px-4 py-8">
      <h2 className="mb-6 text-center font-display text-xl font-extrabold tracking-tight text-ink-900">
        Relais <span className="text-brand-600">Diaspora</span>
      </h2>
      {step === 'otp' ? (
        <Card>
          <h2 className="font-display text-lg font-extrabold text-ink-900">Vérification OTP</h2>
          {info ? <Alert tone="info">{info}</Alert> : null}
          <p className="mt-3 text-sm text-muted">
            {pendingRole === 'intervenant'
              ? 'Votre compte intervenant sera examiné par un responsable avant activation.'
              : 'Entrez le code à 6 chiffres reçu pour activer votre compte.'}
          </p>
          <form onSubmit={handleVerifyOtp} className="mt-4 flex flex-col gap-4">
            <Field
              label="Code OTP"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              required
              hint="En développement, le code simulé est 123456."
            />
            {error ? <Alert>{error}</Alert> : null}
            <Button type="submit" disabled={busy || otpCode.length !== 6}>
              {busy ? 'Vérification…' : 'Valider le code'}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setStep('form')}>
              Retour
            </Button>
          </form>
        </Card>
      ) : (
        <Card className="p-6">
          <p className="text-xs font-bold uppercase tracking-widest text-brand-700">Espace membre</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-ink-900">
            {mode === 'login' ? 'Heureux de vous revoir.' : 'Rejoignez le réseau.'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {mode === 'login'
              ? 'Connectez-vous pour suivre vos demandes et missions.'
              : 'Créez votre compte pour commander ou proposer vos services.'}
          </p>

          <div
            role="tablist"
            aria-label="Mode de connexion"
            className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-canvas p-1"
          >
            {(['login', 'register'] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`min-h-10 rounded-md text-sm font-bold transition-colors ${
                  mode === m ? 'bg-white text-ink-900 shadow-sm' : 'text-muted'
                }`}
              >
                {m === 'login' ? 'Connexion' : 'Inscription'}
              </button>
            ))}
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-5 flex flex-col gap-4">
              <Field
                label="E-mail"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Field
                label="Mot de passe"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {error ? <Alert>{error}</Alert> : null}
              <Button type="submit" disabled={busy}>
                {busy ? 'Connexion…' : 'Se connecter'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="mt-5 flex flex-col gap-4">
              <fieldset>
                <legend className="mb-2 text-xs font-bold uppercase tracking-wider text-muted">Je suis</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['client', 'Client'],
                      ['intervenant', 'Intervenant'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={role === value}
                      onClick={() => setRole(value)}
                      className={`min-h-11 rounded-lg border px-3 py-2 text-sm font-bold transition-colors ${
                        role === value
                          ? 'border-brand-700 bg-brand-50 text-brand-800'
                          : 'border-line bg-white text-muted'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </fieldset>

              <Field
                label="Nom complet"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Field
                label="E-mail"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Field
                label="Téléphone"
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                hint="Utilisé uniquement pour la vérification de votre compte, jamais partagé."
              />
              {role === 'intervenant' ? (
                <Field
                  label="Spécialité"
                  placeholder="Ex. : Électricien, Ménage, Livraison…"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  required
                />
              ) : null}
              <Field
                label="Mot de passe"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                hint="8 caractères minimum."
              />
              <Checkbox
                label={
                  <span>
                    J'accepte le traitement de mes données personnelles conformément à la{' '}
                    <strong>Loi n° 2019-014</strong> sur la protection des données au Bénin.
                  </span>
                }
                checked={consent}
                onChange={setConsent}
              />
              {error ? <Alert>{error}</Alert> : null}
              <Button type="submit" disabled={busy || !consent}>
                {busy ? 'Création…' : 'Créer mon compte'}
              </Button>
            </form>
          )}

          <p className="mt-5 flex items-center gap-2 border-t border-line pt-4 text-xs text-muted">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Vos coordonnées restent privées : ni e-mail ni téléphone ne sont partagés.
          </p>
          <p className="mt-3 text-center text-xs">
            <Link to="/accueil" className="font-bold text-brand-700 hover:underline">
              Découvrir la plateforme
            </Link>
          </p>
        </Card>
      )}
    </main>
  );
}
