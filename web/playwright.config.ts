import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // FS très lent sur ce poste : les premiers chargements Vite mettent ~1 min.
  timeout: 120_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:5173',
    locale: 'fr-FR',
    // API + FS lents : marge large sur les assertions.
    actionTimeout: 30_000,
  },
  expect: {
    timeout: 30_000,
  },
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    // Le FS Windows + node_modules volumineux rend le démarrage de Vite lent.
    timeout: 240_000,
  },
});
