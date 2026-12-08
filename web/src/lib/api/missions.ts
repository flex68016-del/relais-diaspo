import { apiFetch } from '../../api/client';
import type { CallTokenResponse, ChatMessage, Mission, MissionStep, MissionSummary } from '../../types';

export async function fetchMissions(): Promise<MissionSummary[]> {
  const res = await apiFetch<{ data: MissionSummary[] }>('/missions');
  return res.data;
}

export async function fetchMission(id: number): Promise<Mission> {
  const res = await apiFetch<{ data: Mission }>(`/missions/${id}`);
  return res.data;
}

export interface NewStepPayload {
  step_type: 'in_progress' | 'proof_submitted' | 'on_the_way' | 'delivered';
  note: string;
  proof?: File | null;
}

export async function addMissionStep(missionId: number, payload: NewStepPayload): Promise<MissionStep> {
  const form = new FormData();
  form.append('step_type', payload.step_type);
  form.append('note', payload.note);
  if (payload.proof) {
    form.append('proof', payload.proof);
  }
  const res = await apiFetch<{ data: MissionStep }>(`/missions/${missionId}/steps`, {
    method: 'POST',
    body: form,
  });
  return res.data;
}

export interface DeliverResult {
  message: string;
  mission_status: string;
  payment_status?: string | null;
}

export async function deliverMission(missionId: number, deliveryCode: string): Promise<DeliverResult> {
  return apiFetch<DeliverResult>(`/missions/${missionId}/deliver`, {
    method: 'POST',
    body: JSON.stringify({ delivery_code: deliveryCode }),
  });
}

export async function fetchMessages(missionId: number): Promise<ChatMessage[]> {
  const res = await apiFetch<{ data: ChatMessage[] }>(`/missions/${missionId}/messages`);
  return res.data;
}

export interface SendMessageResult {
  message: ChatMessage;
  warning?: string | null;
}

export async function sendMessage(missionId: number, body: string): Promise<SendMessageResult> {
  // L'API imbrique `warning` dans `data` (voir ChatController@store).
  const res = await apiFetch<{ data: ChatMessage }>(
    `/missions/${missionId}/messages`,
    { method: 'POST', body: JSON.stringify({ body }) },
  );
  return { message: res.data, warning: res.data.warning ?? null };
}

export async function fetchCallToken(missionId: number): Promise<CallTokenResponse> {
  const res = await apiFetch<{ data: CallTokenResponse }>(`/missions/${missionId}/call-token`, {
    method: 'POST',
  });
  return res.data;
}
