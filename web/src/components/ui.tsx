import { type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, useId } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Inbox } from 'lucide-react';
import {
  MISSION_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  REQUEST_TYPE_LABELS,
  formatDateTime,
  formatXof,
} from '../lib/utils';
import type { MissionStatus, PaymentStatus, RequestType, ServiceRequest } from '../types';

/* ---------- Button ---------- */

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-teal-700 text-white hover:bg-teal-800 active:bg-teal-900',
  secondary: 'bg-white text-teal-800 border border-teal-700 hover:bg-teal-50',
  danger: 'bg-red-600 text-white hover:bg-red-700',
  ghost: 'bg-transparent text-teal-800 hover:bg-teal-50',
};

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${buttonVariants[variant]} ${className}`}
      {...props}
    />
  );
}

/* ---------- Card ---------- */

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

/* ---------- Badge ---------- */

type BadgeTone = 'teal' | 'amber' | 'red' | 'slate' | 'green';

const badgeTones: Record<BadgeTone, string> = {
  teal: 'bg-teal-50 text-teal-800 ring-teal-600/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  red: 'bg-red-50 text-red-700 ring-red-600/25',
  slate: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-600/25',
};

export function Badge({ tone = 'slate', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${badgeTones[tone]}`}
    >
      {children}
    </span>
  );
}

/* ---------- Status badges métier ---------- */

const requestStatusMeta: Record<ServiceRequest['status'], { label: string; tone: BadgeTone }> = {
  published: { label: 'Publiée', tone: 'teal' },
  assigned: { label: 'Attribuée', tone: 'amber' },
  cancelled: { label: 'Annulée', tone: 'slate' },
};

export function RequestStatusBadge({ status }: { status: ServiceRequest['status'] }) {
  const meta = requestStatusMeta[status];
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

const missionStatusTones: Record<MissionStatus, BadgeTone> = {
  assigned: 'teal',
  in_progress: 'teal',
  proof_submitted: 'amber',
  on_the_way: 'amber',
  delivered: 'green',
  confirmed: 'green',
  cancelled: 'slate',
};

export function MissionStatusBadge({ status }: { status: MissionStatus }) {
  return <Badge tone={missionStatusTones[status]}>{MISSION_STATUS_LABELS[status]}</Badge>;
}

const paymentStatusTones: Record<PaymentStatus, BadgeTone> = {
  INITIE: 'slate',
  ATTENTE_FONDS: 'amber',
  SEQUESTRE: 'teal',
  VERSEMENT_ENVOYE: 'teal',
  ATTENTE_CONFIRMATION: 'amber',
  CLOTURE: 'green',
  LITIGE: 'red',
  REMBOURSE: 'slate',
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={paymentStatusTones[status]}>{PAYMENT_STATUS_LABELS[status]}</Badge>;
}

export function TypeBadge({ type }: { type: RequestType }) {
  return <Badge tone="slate">{REQUEST_TYPE_LABELS[type]}</Badge>;
}

/* ---------- Form fields ---------- */

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export function Field({ label, hint, id, ...props }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <input
        id={inputId}
        className="min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
        {...props}
      />
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  hint?: string;
}

export function TextArea({ label, hint, id, ...props }: TextAreaProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea
        id={inputId}
        className="min-h-24 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/30"
        {...props}
      />
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 rounded border-slate-300 text-teal-700 focus:ring-teal-700"
      />
      <label htmlFor={id} className="text-sm text-slate-700">
        {label}
      </label>
    </div>
  );
}

/* ---------- Feedback ---------- */

export function Alert({
  tone = 'error',
  children,
}: {
  tone?: 'error' | 'warning' | 'info' | 'success';
  children: ReactNode;
}) {
  const styles = {
    error: 'border-red-200 bg-red-50 text-red-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-900',
    info: 'border-teal-200 bg-teal-50 text-teal-900',
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  }[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${styles}`}>
      {tone === 'error' || tone === 'warning' ? <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> : null}
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
      <Inbox className="h-8 w-8 text-slate-400" aria-hidden />
      <p className="font-medium text-slate-700">{title}</p>
      {hint ? <p className="text-sm text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function Spinner({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 p-8 text-slate-600" role="status" aria-live="polite">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-teal-700 border-t-transparent" aria-hidden />
      <span className="text-sm">{label}</span>
    </div>
  );
}

/* ---------- List item ---------- */

export function ListItemLink({
  to,
  title,
  subtitle,
  trailing,
}: {
  to: string;
  title: string;
  subtitle?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-teal-600 focus-visible:outline-teal-700"
    >
      <div className="min-w-0">
        <p className="truncate font-semibold text-slate-900">{title}</p>
        {subtitle ? <div className="mt-1 text-sm text-slate-600">{subtitle}</div> : null}
      </div>
      {trailing}
    </Link>
  );
}

/* ---------- Divers ---------- */

export function Meta({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm text-slate-900">{value}</dd>
    </div>
  );
}

export { formatDateTime, formatXof };
