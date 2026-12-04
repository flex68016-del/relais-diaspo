import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch, getToken, setToken, setUnauthorizedHandler } from './client';

function mockJsonResponse(status: number, body: unknown) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  setToken(null);
  setUnauthorizedHandler(null);
});

describe('apiFetch', () => {
  it('retourne le JSON sur une réponse 200', async () => {
    vi.stubGlobal('fetch', vi.fn(() => mockJsonResponse(200, { ok: true })));
    const res = await apiFetch<{ ok: boolean }>('/ping');
    expect(res.ok).toBe(true);
  });

  it('envoie le token Bearer quand présent', async () => {
    setToken('tok123');
    const fetchMock = vi.fn<typeof fetch>(() => mockJsonResponse(200, {}));
    vi.stubGlobal('fetch', fetchMock);
    await apiFetch('/me');
    const init = fetchMock.mock.calls[0][1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe('Bearer tok123');
  });

  it('envoie l’en-tête Idempotency-Key', async () => {
    const fetchMock = vi.fn<typeof fetch>(() => mockJsonResponse(201, { id: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    await apiFetch('/payments', { method: 'POST', body: '{}', idempotencyKey: 'uuid-1' });
    const init = fetchMock.mock.calls[0][1];
    const headers = new Headers(init?.headers);
    expect(headers.get('Idempotency-Key')).toBe('uuid-1');
  });

  it('lève une ApiError avec le message serveur sur 422', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() =>
        mockJsonResponse(422, { message: 'Le code OTP est invalide.', errors: { code: ['invalide'] } }),
      ),
    );
    const promise = apiFetch('/auth/verify-otp', { method: 'POST', body: '{}' });
    await expect(promise).rejects.toBeInstanceOf(ApiError);
    await expect(promise).rejects.toMatchObject({
      status: 422,
      message: 'Le code OTP est invalide.',
    });
  });

  it('lève une ApiError sur 500', async () => {
    vi.stubGlobal('fetch', vi.fn(() => mockJsonResponse(500, {})));
    await expect(apiFetch('/boom')).rejects.toBeInstanceOf(ApiError);
  });

  it('purge le token et notifie le handler sur 401', async () => {
    setToken('tok123');
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    vi.stubGlobal('fetch', vi.fn(() => mockJsonResponse(401, { message: 'Non authentifié.' })));

    await expect(apiFetch('/me')).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBeNull();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});

describe('getToken / setToken', () => {
  it('persiste et relit le token', () => {
    expect(getToken()).toBeNull();
    setToken('abc');
    expect(getToken()).toBe('abc');
    setToken(null);
    expect(getToken()).toBeNull();
  });
});
