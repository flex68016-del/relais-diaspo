const API_BASE = '/api/v1';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function getToken(): string | null {
  return localStorage.getItem('relais_token');
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem('relais_token', token);
  } else {
    localStorage.removeItem('relais_token');
  }
}

/**
 * Callback invoqué sur toute réponse 401 : AuthProvider l'utilise pour
 * purger la session locale ; RequireAuth redirige ensuite vers /login.
 */
let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {},
): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.idempotencyKey) {
    headers.set('Idempotency-Key', options.idempotencyKey);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    setToken(null);
    unauthorizedHandler?.();
  }
  if (!res.ok) {
    throw new ApiError(
      data?.message || data?.error?.message || `Erreur HTTP ${res.status}`,
      res.status,
      data,
    );
  }

  return data as T;
}

/**
 * Télécharge un fichier protégé (ex. pièce jointe d'offre) avec le token
 * Sanctum, puis déclenche le téléchargement côté navigateur.
 */
export async function downloadProtectedFile(path: string, filename: string): Promise<void> {
  const token = getToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (res.status === 401) {
    setToken(null);
    unauthorizedHandler?.();
    throw new ApiError('Session expirée.', 401);
  }
  if (!res.ok) {
    throw new ApiError(`Erreur HTTP ${res.status}`, res.status);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
