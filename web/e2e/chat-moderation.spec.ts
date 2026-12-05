import { expect, test } from '@playwright/test';
import { ADMIN, apiLogin, bearer, CLIENT, INTERVENANT } from './helpers';

//
// Parcours CDC (b) — message avec contact bloqué :
// la mission est préparée via l'API (login → demande → offre → acceptation),
// puis l'intervenant envoie depuis l'UI un message contenant un numéro de
// téléphone. La modération doit le masquer (is_blocked) et créer une alerte.
//

test('message contenant un numéro de téléphone est masqué et alerté', async ({ page, request }) => {
  // Relances possibles sur 429 (throttle login) : marge plus large.
  test.setTimeout(300_000);
  const stamp = Date.now();
  const runId = stamp.toString(36);

  // --- Préparation de la mission via API (Sanctum) ---
  const clientAuth = await apiLogin(request, CLIENT.email, CLIENT.password);
  const intervenantAuth = await apiLogin(request, INTERVENANT.email, INTERVENANT.password);

  const createRes = await request.post('/api/v1/requests', {
    headers: bearer(clientAuth.token),
    data: {
      type: 'course',
      title: `Course modération E2E ${runId}`,
      description: `Demande de test modération ${runId}.`,
      budget_max_xof: 8000,
      city: 'Lomé',
      payload: { articles: [{ name: 'Savon', quantity: 3 }] },
    },
  });
  expect(createRes.ok(), 'Création de la demande impossible').toBeTruthy();
  const requestId = ((await createRes.json()) as { data: { id: number } }).data.id;

  const offerRes = await request.post(`/api/v1/requests/${requestId}/offers`, {
    headers: bearer(intervenantAuth.token),
    data: { price_xof: 6000, estimated_hours: 2, message: `Offre modération ${runId}.` },
  });
  expect(offerRes.ok(), 'Soumission de l\'offre impossible').toBeTruthy();
  const offerId = ((await offerRes.json()) as { data: { id: number } }).data.id;

  const acceptRes = await request.post(`/api/v1/offers/${offerId}/accept`, {
    headers: bearer(clientAuth.token),
  });
  expect(acceptRes.ok(), 'Acceptation de l\'offre impossible').toBeTruthy();
  const missionId = ((await acceptRes.json()) as { mission_id: number }).mission_id;
  expect(missionId).toBeGreaterThan(0);

  // --- UI : l'intervenant ouvre le chat de la mission et envoie le message piégé ---
  // Le token Sanctum est injecté dans le contexte (le login UI a déjà été
  // exercé par le parcours « course complète » et /auth/login est throttlé).
  // L'intervenant est choisi comme expéditeur : le compte client cumule les
  // alertes des runs précédents et finit restreint (>= 3 alertes / 7 jours).
  const phone = `+228 97 ${String(stamp).slice(-2)} ${String(stamp).slice(-4)}`;
  const poisoned = `Bonjour, pouvez-vous m'appeler au ${phone} pour coordonner la livraison ?`;

  await page.addInitScript((token: string) => {
    window.localStorage.setItem('relais_token', token);
  }, intervenantAuth.token);
  await page.goto(`/missions/${missionId}/chat`);
  // fetchMe + rendu peuvent dépasser 30 s quand l'API Docker est lente.
  await expect(page.getByRole('heading', { name: 'Conversation liée à une mission' })).toBeVisible({ timeout: 90_000 });

  await page.locator('#chat-input').fill(poisoned);
  await page.getByRole('button', { name: 'Envoyer le message' }).click();

  // La modération affiche l'avertissement et marque le message comme bloqué.
  // Sous charge (tests parallèles), l'API Docker peut mettre >30 s à répondre.
  await expect(page.getByText('Contact masqué')).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText('Message bloqué par la modération').first()).toBeVisible({ timeout: 90_000 });
  await expect(page.getByText('[numéro masqué]').first()).toBeVisible({ timeout: 90_000 });

  // --- Vérification API : le contenu est filtré et une alerte existe ---
  const messagesRes = await request.get(`/api/v1/missions/${missionId}/messages`, {
    headers: bearer(clientAuth.token),
  });
  expect(messagesRes.ok()).toBeTruthy();
  const messages = (
    (await messagesRes.json()) as {
      data: { id: number; body_filtered: string; is_blocked: boolean }[];
    }
  ).data;

  const blocked = messages.find(
    (m) => m.is_blocked && m.body_filtered.includes('[numéro masqué]'),
  );
  expect(blocked, 'Aucun message bloqué avec numéro masqué trouvé').toBeTruthy();
  expect(blocked!.body_filtered).not.toContain(phone.replace(/\s/g, ''));

  // Le back-office doit avoir enregistré une alerte de modération.
  const adminAuth = await apiLogin(request, ADMIN.email, ADMIN.password);
  const alertsRes = await request.get('/api/v1/backoffice/alerts?status=open', {
    headers: bearer(adminAuth.token),
  });
  expect(alertsRes.ok()).toBeTruthy();
  const alerts = ((await alertsRes.json()) as {
    data: { message_id: number; category: string }[];
  }).data;
  expect(
    alerts.some((a) => a.message_id === blocked!.id),
    'Aucune alerte de modération pour le message bloqué',
  ).toBeTruthy();
});
