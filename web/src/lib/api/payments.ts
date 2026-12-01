import { apiFetch } from '../../api/client';
import type { Payment } from '../../types';

export async function initiatePayment(missionId: number, idempotencyKey: string): Promise<Payment> {
  const res = await apiFetch<{ data: Payment }>('/payments', {
    method: 'POST',
    body: JSON.stringify({ mission_id: missionId }),
    idempotencyKey,
  });
  return res.data;
}

export async function confirmPayment(paymentId: number, otpCode: string): Promise<Payment> {
  const res = await apiFetch<{ data: Payment }>(`/payments/${paymentId}/confirm`, {
    method: 'POST',
    body: JSON.stringify({ otp: otpCode }),
  });
  return res.data;
}

export async function disputePayment(paymentId: number, reason: string): Promise<unknown> {
  return apiFetch(`/payments/${paymentId}/dispute`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}
