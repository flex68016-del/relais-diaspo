import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { errorMessage } from '../lib/utils';
import type { UserRole } from '../types';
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
    <main className="mx-auto flex min-h-[70dvh] max-w-md flex-col justify-center py-8">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Relais Diaspora</h1>
        <p className="mt-1 text-sm text-slate-600">
          Commandez, suivez et payez à distance — sans jamais échanger vos contacts.
        </p>
      </div>

      {step === 'otp' ? (
        <Card>
          <h2 className="mb-2 text-lg font-semibold">Vérification OTP</h2>
          {info ? <Alert tone="info">{info}</Alert> : null}
          <p className="mt-3 text-sm text-slate-600">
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
        <Card>
          <div role="tablist" aria-label="Mode de connexion" className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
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
                className={`min-h-10 rounded-lg text-sm font-semibold transition-colors ${
                  mode === m ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                }`}
              >
                {m === 'login' ? 'Connexion' : 'Inscription'}
              </button>
            ))}
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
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
            <form onSubmit={handleRegister} className="flex flex-col gap-4">
              <fieldset>
                <legend className="mb-2 text-sm font-medium text-slate-700">Je suis</legend>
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
                      className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                        role === value
                          ? 'border-teal-700 bg-teal-50 text-teal-800'
                          : 'border-slate-300 bg-white text-slate-600'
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
        </Card>
      )}
    </main>
  );
}
