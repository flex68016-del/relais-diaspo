import { CheckCircle2, Globe, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui';

const pillars = [
  {
    icon: Globe,
    title: 'Demander',
    text: 'Publiez un besoin et comparez les offres reçues.',
  },
  {
    icon: MessageSquare,
    title: 'Suivre',
    text: 'Retrouvez les étapes et les preuves sans échanger vos coordonnées.',
  },
  {
    icon: CheckCircle2,
    title: 'Payer',
    text: 'Vérifiez le montant et autorisez le paiement dans la plateforme.',
  },
];

export default function AboutPage() {
  return (
    <div className="flex flex-col gap-10">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-brand-700">
          À propos / Notre mission
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold text-ink-900">
          Commander au pays, même à distance.
        </h1>
        <p className="mt-3 max-w-xl text-base text-muted">
          Relais Diaspora permet de commander des courses et des services, de suivre leur
          réalisation et de payer à distance.
        </p>
      </section>

      <ul className="grid gap-3 sm:grid-cols-3">
        {pillars.map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <p className="font-display font-extrabold text-ink-900">{title}</p>
            <p className="text-sm text-muted">{text}</p>
          </li>
        ))}
      </ul>

      <section>
        <Link to="/login">
          <Button>Créer mon compte</Button>
        </Link>
      </section>
    </div>
  );
}
