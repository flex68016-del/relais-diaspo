import { apiFetch } from '../../api/client';
import type { UserNotification } from '../../types';

export async function fetchNotifications(): Promise<UserNotification[]> {
  const res = await apiFetch<{ data: UserNotification[] }>('/notifications');
  return res.data;
}

export async function markNotificationRead(id: number): Promise<UserNotification> {
  const res = await apiFetch<{ data: UserNotification }>(`/notifications/${id}/read`, {
    method: 'POST',
  });
  return res.data;
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiFetch('/notifications/read-all', { method: 'POST' });
}
