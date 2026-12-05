import { apiFetch } from '../../api/client';
import type { BackofficeStats, DisputeEntry, IntervenantProfileEntry, ModerationAlert } from '../../types';

interface ListResponse<T> {
  data: T[];
}

export async function fetchBackofficeStats(): Promise<BackofficeStats> {
  const res = await apiFetch<{ data: BackofficeStats }>('/backoffice/stats');
  return res.data;
}

export async function fetchIntervenants(): Promise<IntervenantProfileEntry[]> {
  const res = await apiFetch<ListResponse<IntervenantProfileEntry>>('/backoffice/intervenants');
  return res.data;
}

export async function reviewIntervenant(
  profileId: number,
  status: 'approved' | 'rejected',
  note?: string,
): Promise<unknown> {
  return apiFetch(`/backoffice/intervenants/${profileId}/review`, {
    method: 'POST',
    body: JSON.stringify({ status, review_note: note ?? null }),
  });
}

export async function fetchAlerts(): Promise<ModerationAlert[]> {
  const res = await apiFetch<ListResponse<ModerationAlert>>('/backoffice/alerts');
  return res.data;
}

export async function reviewAlert(alertId: number, status: 'reviewed' | 'dismissed'): Promise<unknown> {
  return apiFetch(`/backoffice/alerts/${alertId}/review`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });
}

export async function fetchDisputes(): Promise<DisputeEntry[]> {
  const res = await apiFetch<ListResponse<DisputeEntry>>('/backoffice/disputes');
  return res.data;
}

export async function resolveDispute(
  disputeId: number,
  decision: 'release' | 'refund',
  note: string,
): Promise<unknown> {
  return apiFetch(`/backoffice/disputes/${disputeId}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ decision, note }),
  });
}
