import { expect, type APIRequestContext, type Page } from '@playwright/test';

// Comptes de démonstration (voir README.md / DatabaseSeeder).
export const CLIENT = { email: 'akouvi@diaspora.test', password: 'Password123!' };
export const INTERVENANT = { email: 'koffi@intervenant.test', password: 'Password123!' };
export const ADMIN = { email: 'admin@relais.test', password: 'Password123!' };

const API = '/api/v1';

/** Connexion via l'UI (onglet Connexion) puis attente de la redirection vers l'accueil. */
export async function loginViaUi(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByRole('tab', { name: 'Connexion' }).click();
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await page.waitForURL(/\/$/);
}

/** Login direct via l'API pour préparer des données (retourne le token Sanctum). */
export async function apiLogin(
  request: APIRequestContext,
  email: string,
  password: string,
): Promise<{ token: string; user: { id: number; role: string } }> {
  // /auth/login est throttlé (5 req/min) : une seule relance après la fenêtre.
  let res = await request.post(`${API}/auth/login`, {
    data: { email, password },
  });
  if (res.status() === 429) {
    await new Promise((r) => setTimeout(r, 65_000));
    res = await request.post(`${API}/auth/login`, {
      data: { email, password },
    });
  }
  expect(res.ok(), `Login API impossible pour ${email}`).toBeTruthy();
  const body = (await res.json()) as { token: string; user: { id: number; role: string } };
  return body;
}

export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}
