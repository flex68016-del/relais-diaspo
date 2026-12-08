import { expect, test } from '@playwright/test';
import { CLIENT, INTERVENANT, loginViaUi } from './helpers';

// Vidéo enregistrée sur les deux contextes : sert de capture pour la
// vidéo de démonstration (docs/video/) et débogage en cas d'échec.
test.use({ video: 'on' });

//
// Parcours CDC (a) — 100 % UI :
// client publie une demande de type « course » → l'intervenant la voit →
// il propose une offre → le client accepte → la mission est créée.
// Deux contextes navigateur distincts simulent les deux utilisateurs.
//

test('course complète : demande, offre, acceptation et mission créée', async ({ browser, page }) => {
  test.setTimeout(240_000);
  const stamp = Date.now();
  // Identifiant sans longue suite de chiffres : le modérateur masquerait un
  // numéro de téléphone potentiel dans le titre (13 chiffres >= seuil).
  const runId = stamp.toString(36);
  const title = `Courses E2E ${runId}`;

  // --- Client : connexion UI puis publication de la demande ---
  await loginViaUi(page, CLIENT.email, CLIENT.password);
  await page.goto('/requests/new');

  // Type « course » est sélectionné par défaut ; on remplit le formulaire.
  await page.getByLabel('Titre').fill(title);
  await page.getByLabel('Description').fill(`Faire les courses E2E ${runId} au marché et livrer à domicile.`);
  await page.getByLabel('Article 1', { exact: true }).fill('Riz parfumé');
  await page.getByLabel('Quantité article 1', { exact: true }).fill('2');
  await page.getByLabel('Prix approximatif article 1', { exact: true }).fill('5000');
  await page.getByLabel('Ville').fill('Lomé');
  await page.getByLabel('Budget maximum (FCFA)').fill('10000');
  await page.getByLabel('Adresse précise (optionnel)').fill(`Repère E2E ${runId}`);

  await page.getByRole('button', { name: 'Publier la demande' }).click();
  await page.waitForURL(/\/requests\/\d+/);
  const requestUrl = page.url();
  const requestId = Number(requestUrl.match(/requests\/(\d+)/)?.[1]);
  expect(requestId).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();

  // --- Intervenant : second contexte, il voit la demande et fait une offre ---
  const origin = new URL(page.url()).origin;
  const intervenantContext = await browser.newContext({
    baseURL: origin,
    locale: 'fr-FR',
    recordVideo: { dir: 'test-results/videos', size: { width: 1280, height: 720 } },
  });
  try {
    const iPage = await intervenantContext.newPage();
    await loginViaUi(iPage, INTERVENANT.email, INTERVENANT.password);

    // La demande publiée apparaît dans « Explorer les demandes ».
    await iPage.goto('/');
    await expect(iPage.getByRole('heading', { name: 'Explorer les demandes' })).toBeVisible();
    await iPage.getByRole('link', { name: new RegExp(title) }).click();
    await iPage.waitForURL(new RegExp(`/requests/${requestId}`));

    await iPage.getByRole('button', { name: 'Proposer une offre' }).click();
    await iPage.getByLabel('Prix proposé (FCFA)').fill('8500');
    await iPage.getByLabel('Délai estimé (h)').fill('2');
    await iPage.getByLabel("Note à l’attention du client").fill(`Offre E2E ${runId} : passage rapide au marché.`);
    await iPage.getByRole('button', { name: 'Envoyer mon offre' }).click();
    await expect(iPage.getByText(/Comparer les offres \(1\)/)).toBeVisible();
  } finally {
    await intervenantContext.close();
  }

  // --- Client : il accepte l'offre → mission créée ---
  await page.goto(requestUrl);
  await expect(page.getByText(/Comparer les offres \(1\)/)).toBeVisible();

  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Choisir cette offre' }).click();

  await expect(page.getByText(/Offre acceptée !/)).toBeVisible();

  // Côté UI : le client accède à la mission créée et au chat.
  await page.getByRole('button', { name: 'Voir la mission' }).click();
  await page.waitForURL(/\/missions\/\d+/);
  await expect(page.getByRole('button', { name: 'Chat' })).toBeVisible();
});
