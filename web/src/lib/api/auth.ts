import { apiFetch, setToken } from '../../api/client';
import type { AuthResponse, AuthUser } from '../../types';

export interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: 'client' | 'intervenant';
  specialty?: string;
  consent_accepted: boolean;
}

export function register(payload: RegisterPayload): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function verifyOtp(code: string): Promise<{ message: string; user: AuthUser }> {
  return apiFetch('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export async function fetchMe(): Promise<AuthUser> {
  const res = await apiFetch<{ user: AuthUser }>('/auth/me');
  return res.user;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch('/auth/logout', { method: 'POST' });
  } finally {
    setToken(null);
  }
}

export function deleteAccount(): Promise<{ message: string }> {
  return apiFetch('/auth/me', { method: 'DELETE' });
}

/** Enregistre le token retourné par login/register. */
export function storeAuthToken(token: string): void {
  setToken(token);
}
