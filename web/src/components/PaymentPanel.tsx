import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { confirmPayment, disputePayment, initiatePayment } from '../lib/api/payments';
import { useAuth } from '../lib/auth';
import { errorMessage, formatXof, isTerminalPayment, PAYMENT_STATUS_LABELS } from '../lib/utils';
import type { Mission } from '../types';
import { Lock } from 'lucide-react';
import { Alert, Badge, Button, Card, Field, PaymentStatusBadge } from './ui';

const STATUS_ORDER = [
  'INITIE',
  'ATTENTE_FONDS',
  'SEQUESTRE',
  'VERSEMENT_ENVOYE',
  'ATTENTE_CONFIRMATION',
  'CLOTURE',
] as const;

export default function PaymentPanel({ mission }: { mission: Mission }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const payment = mission.payment ?? null;

  const [otp, setOtp] = useState('');
  const [disputeReason, setDisputeReason] = useState('');
  const [showDispute, setShowDispute] = useState(false);
  const [message, setMessage] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['mission', mission.id] });
    void queryClient.invalidateQueries({ queryKey: ['missions'] });
  };

  const initMutation = useMutation({
    mutationFn: () => initiatePayment(mission.id, crypto.randomUUID()),
    onSuccess: () => {
      setMessage({ tone: 'success', text: 'Paiement séquestre initié. En attente de la confirmation des fonds.' });
      invalidate();
    },
    onError: (err) => setMessage({ tone: 'error', text: errorMessage(err, 'Initiation du paiement impossible.') }),
  });

  const confirmMutation = useMutation({
    mutationFn: () => confirmPayment(payment!.id, otp.trim()),
    onSuccess: () => {
      setMessage({ tone: 'success', text: 'Réception confirmée. Le paiement est clôturé et le reçu généré.' });
      setOtp('');
      invalidate();
    },
    onError: (err) => setMessage({ tone: 'error', text: errorMessage(err, 'Confirmation impossible.') }),
  });

  const disputeMutation = useMutation({
    mutationFn: () => disputePayment(payment!.id, disputeReason.trim()),
    onSuccess: () => {
      setMessage({ tone: 'info', text: 'Litige enregistré. Un responsable va l\'examiner.' });
      setShowDispute(false);
      setDisputeReason('');
      invalidate();
    },
    onError: (err) => setMessage({ tone: 'error', text: errorMessage(err, 'Ouverture du litige impossible.') }),
  });

  const isClient = user?.id === mission.client.id;
  const isIntervenant = user?.id === mission.intervenant.id;
  const canDispute =
    payment !== null &&
    (payment.status === 'SEQUESTRE' || payment.status === 'ATTENTE_CONFIRMATION' || payment.status === 'VERSEMENT_ENVOYE');

  return (
    <Card aria-labelledby="payment-heading">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 id="payment-heading" className="font-display font-extrabold text-ink-900">
            Paiement séquestre
          </h2>
          <p className="text-xs text-muted">Vérifiez le bénéficiaire et le montant avant de continuer.</p>
        </div>
        {payment ? <PaymentStatusBadge status={payment.status} /> : <Badge tone="slate">Aucun paiement</Badge>}
      </div>

      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Bénéficiaire</dt>
          <dd className="font-semibold text-ink-900">
            {user?.id === mission.client.id ? mission.intervenant.pseudonym : mission.client.pseudonym}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-bold uppercase tracking-wider text-muted">Mission</dt>
          <dd className="font-semibold text-ink-900">{mission.request?.title ?? `#${mission.id}`}</dd>
        </div>
      </dl>

      {payment ? (
        <>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">Montant</dt>
              <dd className="font-semibold text-ink-900">{formatXof(payment.amount_xof)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted">Référence PSP</dt>
              <dd className="font-mono text-xs text-ink-800">{payment.psp_reference || '—'}</dd>
            </div>
            {payment.receipt_number ? (
              <div className="col-span-2">
                <dt className="text-xs uppercase tracking-wide text-muted">Reçu</dt>
                <dd className="font-semibold text-emerald-700">{payment.receipt_number}</dd>
              </div>
            ) : null}
          </dl>

          {/* Timeline des statuts */}
          <ol className="mt-4 flex flex-col gap-1" aria-label="Étapes du paiement">
            {STATUS_ORDER.map((s) => {
              const reached =
                payment.status === 'LITIGE' || payment.status === 'REMBOURSE'
                  ? ['INITIE', 'ATTENTE_FONDS', 'SEQUESTRE'].includes(s) || s === 'SEQUESTRE'
                  : STATUS_ORDER.indexOf(payment.status as (typeof STATUS_ORDER)[number]) >=
                    STATUS_ORDER.indexOf(s);
              const isCurrent = payment.status === s;
              return (
                <li key={s} className="flex items-center gap-2 text-xs">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      reached ? 'bg-brand-700' : 'bg-line'
                    }`}
                    aria-hidden
                  />
                  <span className={isCurrent ? 'font-semibold text-brand-800' : reached ? 'text-muted' : 'text-muted/60'}>
                    {PAYMENT_STATUS_LABELS[s]}
                  </span>
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <p className="text-sm text-muted">
          Le paiement est conservé en séquestre jusqu'à validation de la remise, puis versé à
          l'intervenant après sa confirmation.
        </p>
      )}

      {message ? (
        <div className="mt-3">
          <Alert tone={message.tone === 'error' ? 'error' : message.tone === 'success' ? 'success' : 'info'}>
            {message.text}
          </Alert>
        </div>
      ) : null}

      <div className="mt-4 flex flex-col gap-3">
        {!payment && isClient && mission.status !== 'cancelled' ? (
          <>
            <div className="flex items-start gap-2 rounded-xl bg-brand-50 p-3 text-sm text-ink-800">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
              Le paiement est conservé en séquestre jusqu'à validation de la remise, puis versé à
              l'intervenant après sa confirmation.
            </div>
            <Button onClick={() => initMutation.mutate()} disabled={initMutation.isPending}>
            {initMutation.isPending ? 'Initiation…' : 'Initier le paiement séquestre'}
            </Button>
          </>
        ) : null}

        {payment?.status === 'ATTENTE_CONFIRMATION' && isIntervenant ? (
          <form
            className="flex flex-col gap-2"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              if (otp.trim().length === 6) confirmMutation.mutate();
            }}
          >
            <Field
              label="Code de confirmation à 6 chiffres"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              required
            />
            <Button type="submit" disabled={confirmMutation.isPending || otp.length !== 6}>
              {confirmMutation.isPending ? 'Confirmation…' : 'Confirmer la réception des fonds'}
            </Button>
          </form>
        ) : null}

        {payment && canDispute && !isTerminalPayment(payment.status) ? (
          showDispute ? (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                if (disputeReason.trim().length >= 10) disputeMutation.mutate();
              }}
            >
              <Field
                label="Motif du litige"
                placeholder="Décrivez le problème (10 caractères minimum)…"
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                required
              />
              <div className="flex gap-2">
                <Button type="submit" variant="danger" disabled={disputeMutation.isPending}>
                  {disputeMutation.isPending ? 'Envoi…' : 'Ouvrir le litige'}
                </Button>
                <Button type="button" variant="ghost" onClick={() => setShowDispute(false)}>
                  Annuler
                </Button>
              </div>
            </form>
          ) : (
            <Button variant="secondary" onClick={() => setShowDispute(true)}>
              Signaler un litige
            </Button>
          )
        ) : null}
      </div>
    </Card>
  );
}
