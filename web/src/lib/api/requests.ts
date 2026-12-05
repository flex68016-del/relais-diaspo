import { apiFetch } from '../../api/client';
import type { Offer, RequestType, ServiceRequest } from '../../types';

export interface CreateRequestPayload {
  type: RequestType;
  title: string;
  description: string;
  budget_max_xof: number;
  city: string;
  address_private?: string;
  payload: Record<string, unknown>;
}

export async function fetchRequests(): Promise<ServiceRequest[]> {
  const res = await apiFetch<{ data: ServiceRequest[] }>('/requests');
  return res.data;
}

export async function fetchRequest(id: number): Promise<ServiceRequest> {
  const res = await apiFetch<{ data: ServiceRequest }>(`/requests/${id}`);
  return res.data;
}

export async function createRequest(
  body: CreateRequestPayload,
): Promise<{ request: ServiceRequest; warning?: string | null }> {
  const res = await apiFetch<{ data: ServiceRequest; warning?: string | null }>('/requests', {
    method: 'POST',
    body: JSON.stringify(body),
  });
  return { request: res.data, warning: res.warning ?? null };
}

export async function submitOffer(
  requestId: number,
  body: { price_xof: number; estimated_hours: number; message: string; attachment?: File | null },
): Promise<Offer> {
  // Pièce jointe éventuelle (devis, candidature) : on passe en multipart.
  if (body.attachment) {
    const form = new FormData();
    form.append('price_xof', String(body.price_xof));
    form.append('estimated_hours', String(body.estimated_hours));
    form.append('message', body.message);
    form.append('attachment', body.attachment);
    const res = await apiFetch<{ data: Offer }>(`/requests/${requestId}/offers`, {
      method: 'POST',
      body: form,
    });
    return res.data;
  }
  const res = await apiFetch<{ data: Offer }>(`/requests/${requestId}/offers`, {
    method: 'POST',
    body: JSON.stringify({
      price_xof: body.price_xof,
      estimated_hours: body.estimated_hours,
      message: body.message,
    }),
  });
  return res.data;
}

export interface AcceptOfferResult {
  mission_id: number;
  delivery_code: string;
  message: string;
}

export async function acceptOffer(offerId: number): Promise<AcceptOfferResult> {
  return apiFetch<AcceptOfferResult>(`/offers/${offerId}/accept`, { method: 'POST' });
}
