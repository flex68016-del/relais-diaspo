import { expect, test } from '@playwright/test';

test('page de connexion affiche les onglets et le formulaire', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Relais Diaspora' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Connexion' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Inscription' })).toBeVisible();
  await expect(page.getByLabel('E-mail')).toBeVisible();
  await expect(page.getByLabel('Mot de passe')).toBeVisible();
});

test('l’onglet inscription exige le consentement Loi 2019-014', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('tab', { name: 'Inscription' }).click();
  await expect(page.getByText(/Loi n° 2019-014/)).toBeVisible();
  const submit = page.getByRole('button', { name: 'Créer mon compte' });
  await expect(submit).toBeDisabled();
});
