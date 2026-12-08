import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { apiLogin, bearer, CLIENT, INTERVENANT } from './helpers';

/**
 * Appel audio LiveKit en conditions réelles : deux contextes navigateur
 * (client + intervenant) rejoignent la même salle mission-{id}.
 *
 * Le micro est simulé (--use-fake-device-for-media-stream) et chaque
 * contexte enregistre une vidéo (.webm dans test-results/videos).
 *
 * Prérequis : stack Docker up (api + livekit) et VITE_API_PROXY_TARGET
 * pointant sur le port du WAF si APP_PORT != 80.
 */
test.use({
  launchOptions: {
    args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
  },
});

async function joinCall(
  browser: Browser,
  token: string,
  missionId: number,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    permissions: ['microphone'],
    recordVideo: { dir: 'test-results/videos', size: { width: 1280, height: 720 } },
  });
  await context.addInitScript((t) => {
    localStorage.setItem('relais_token', t);
  }, token);
  const page = await context.newPage();
  await page.goto(`/missions/${missionId}/call`);
  // livekit-client est un gros chunk lazy : le premier chargement Vite est lent.
  await page
    .getByRole('button', { name: 'Démarrer l\'appel' })
    .click({ timeout: 90_000 });
  await expect(page.getByText('Appel en cours')).toBeVisible({ timeout: 60_000 });
  return { context, page };
}

test('appel audio LiveKit : client et intervenant se voient dans la salle', async ({
  browser,
  request,
}) => {
  test.setTimeout(300_000);
  const client = await apiLogin(request, CLIENT.email, CLIENT.password);
  const res = await request.get('/api/v1/missions', { headers: bearer(client.token) });
  expect(res.ok()).toBeTruthy();
  const missions = (await res.json()).data as { id: number }[];
  expect(missions.length).toBeGreaterThan(0);
  const missionId = missions[0].id;

  const intervenant = await apiLogin(request, INTERVENANT.email, INTERVENANT.password);

  const a = await joinCall(browser, client.token, missionId);
  const b = await joinCall(browser, intervenant.token, missionId);

  // Laisser le temps aux événements ParticipantConnected de se propager.
  await a.page.waitForTimeout(5_000);
  const participantsA = await a.page.getByLabel('Participants').innerText();
  const participantsB = await b.page.getByLabel('Participants').innerText();
  console.log('Participants page client:', JSON.stringify(participantsA));
  console.log('Participants page intervenant:', JSON.stringify(participantsB));

  // Chaque participant doit voir l'autre dans la salle (preuve de connexion RTC).
  await expect(a.page.getByLabel('Participants')).toContainText('Koffi-Lome');
  await expect(b.page.getByLabel('Participants')).toContainText('Akouvi-MTL');

  // Raccrocher proprement : une salle WebRTC ouverte bloque context.close().
  await a.page.getByRole('button', { name: 'Raccrocher' }).click();
  await b.page.getByRole('button', { name: 'Raccrocher' }).click();
  await a.page.waitForTimeout(1_000);

  await a.context.close();
  await b.context.close();
});
