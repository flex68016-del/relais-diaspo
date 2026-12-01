import { ApiError } from '../api/client';
import type { MissionStatus, PaymentStatus, RequestType } from '../types';

const numberFmt = new Intl.NumberFormat('fr-FR');

export function formatXof(amount: number): string {
  return `${numberFmt.format(amount)} FCFA`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Traduit une ApiError (ou toute erreur) en message français lisible. */
export function errorMessage(err: unknown, fallback = 'Une erreur est survenue.'): string {
  if (err instanceof ApiError) {
    // Laravel renvoie parfois { message, errors: { champ: [msgs] } }
    const details = err.details as { errors?: Record<string, string[]> } | undefined;
    const firstFieldError = details?.errors
      ? Object.values(details.errors).flat()[0]
      : undefined;
    return firstFieldError || err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  course: 'Course / Courses à faire',
  service: 'Service à domicile',
  maison: 'Garde de maison',
  construction: 'Travaux / Construction',
};

export const MISSION_STATUS_LABELS: Record<MissionStatus, string> = {
  assigned: 'Mission assignée',
  in_progress: 'En cours',
  proof_submitted: 'Preuve soumise',
  on_the_way: 'En route',
  delivered: 'Livrée',
  confirmed: 'Confirmée',
  cancelled: 'Annulée',
};

export const MISSION_STATUS_ORDER: MissionStatus[] = [
  'assigned',
  'in_progress',
  'proof_submitted',
  'on_the_way',
  'delivered',
  'confirmed',
];

export const STEP_TYPE_LABELS: Record<string, string> = {
  in_progress: 'Démarrage des travaux',
  proof_submitted: 'Preuve / justificatif',
  on_the_way: 'En route vers le client',
  delivered: 'Livraison effectuée',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  INITIE: 'Paiement initié',
  ATTENTE_FONDS: 'En attente des fonds',
  SEQUESTRE: 'Fonds séquestrés',
  VERSEMENT_ENVOYE: 'Versement envoyé',
  ATTENTE_CONFIRMATION: 'Confirmation en attente',
  CLOTURE: 'Paiement clôturé',
  LITIGE: 'Litige en cours',
  REMBOURSE: 'Remboursé',
};

export function isTerminalPayment(status: PaymentStatus): boolean {
  return status === 'CLOTURE' || status === 'REMBOURSE';
}
