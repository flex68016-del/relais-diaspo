import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Briefcase, CheckCircle2, Home, MessageSquare, ShieldCheck, ShoppingBag, Wallet } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { Button } from '../components/ui';
import type { RequestType } from '../types';
import { REQUEST_TYPE_LABELS } from '../lib/utils';

const typeIcons: Record<RequestType, typeof Wallet> = {
  course: Wallet,
  service: Briefcase,
  maison: Home,
  construction: ShoppingBag,
};

const typeHints: Record<RequestType, string> = {
  course: 'Liste d’articles et reçu d’achat',
  service: 'Rendez-vous et compte rendu',
  maison: 'Surveillance et rapports photos',
  construction: 'Devis et preuves photo datées',
};

const steps = [
  { icon: CheckCircle2, title: 'Publiez votre demande', text: 'Choisissez un type et décrivez votre besoin.' },
  { icon: Briefcase, title: 'Comparez les offres', text: 'Choisissez votre intervenant selon le prix et le délai proposés.' },
  { icon: ShieldCheck, title: 'Collaborez en confiance', text: 'Échangez dans la plateforme, sans coordonnées.' },
  { icon: MessageSquare, title: 'Suivez et validez la remise', text: 'Retrouvez les preuves et validez la remise.' },
];

export default function LandingPage() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;

  const ctaTo = '/login';

  return (
    <div className="flex flex-col gap-14">
      {/* Héros */}
      <section className="relative overflow-hidden rounded-[23px] bg-ink-900 shadow-lg">
        <img
          src="/img/hero-livraison.jpg"
          alt=""
          aria-hidden="true"
          width={1600}
          height={1274}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-ink-900/95 via-ink-900/75 to-ink-900/30"
          aria-hidden="true"
        />
        <div className="relative flex min-h-[24rem] flex-col justify-center gap-[15px] p-5 sm:min-h-[28rem] sm:p-8 lg:min-h-[32rem] lg:p-12">
          <p className="text-[11px] font-bold uppercase tracking-[1.43px] text-mint-300">
            Au service de la diaspora
          </p>
          <h1 className="max-w-2xl font-display text-[34px] font-extrabold leading-[1.09] tracking-[-1.19px] text-white sm:text-5xl lg:text-6xl">
            Vos courses et services au pays, à distance.
          </h1>
          <p className="max-w-xl text-[15px] leading-[1.45] text-white/80 sm:text-base">
            Publiez une demande, choisissez une offre et suivez la mission jusqu’à la remise.
            Payez dans Relais Diaspora, sans partager vos coordonnées.
          </p>
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:gap-3">
            <Link to={ctaTo}>
              <Button className="px-[15px] py-3 text-[13px]">
                Explorer les demandes
              </Button>
            </Link>
            <Link to="/login">
              <Button variant="secondary" className="bg-white px-[15px] py-3 text-[13px] text-ink-900 hover:bg-brand-50">
                Créer mon compte
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Types de demandes */}
      <section aria-labelledby="types-title">
        <p className="text-xs font-bold uppercase tracking-widest text-muted">01 / Les types de demandes</p>
        <h2 id="types-title" className="mt-2 font-display text-2xl font-extrabold text-ink-900">
          Quatre façons de faire appel à un intervenant
        </h2>
        <p className="mt-1 text-sm text-muted">Choisissez le parcours qui correspond à votre besoin.</p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {(Object.keys(REQUEST_TYPE_LABELS) as RequestType[]).map((type) => {
            const Icon = typeIcons[type];
            return (
              <li key={type} className="flex items-start gap-3 rounded-2xl border border-line bg-white p-4 transition-shadow hover:shadow-md">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <p className="font-display font-extrabold text-ink-900">{REQUEST_TYPE_LABELS[type]}</p>
                  <p className="text-sm text-muted">{typeHints[type]}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <Link to={ctaTo} className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-brand-700 hover:underline">
          Toutes les missions <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>

      {/* Comment ça marche */}
      <section aria-labelledby="steps-title">
        <p className="text-xs font-bold uppercase tracking-widest text-muted">02 / Comment ça marche</p>
        <h2 id="steps-title" className="mt-2 font-display text-2xl font-extrabold text-ink-900">
          De la demande à la remise
        </h2>
        <ol className="mt-6 grid gap-3 sm:grid-cols-2">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex items-start gap-3 rounded-2xl border border-line bg-white p-4 transition-shadow hover:shadow-md">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-ink-900 text-mint-300">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <p className="font-display font-extrabold text-ink-900">
                  {String(i + 1).padStart(2, '0')} · {title}
                </p>
                <p className="text-sm text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA final */}
      <section className="rounded-2xl bg-ink-900 p-6 text-white">
        <p className="text-xs font-bold uppercase tracking-widest text-mint-300">03 / Passez à l’action</p>
        <h2 className="mt-2 font-display text-2xl font-extrabold">
          Gérez vos demandes depuis Relais Diaspora.
        </h2>
        <Link to="/login" className="mt-4 inline-block">
          <Button className="bg-mint-300 text-ink-900 hover:bg-mint-300/90">
            Rejoindre Relais Diaspora
          </Button>
        </Link>
      </section>
    </div>
  );
}
