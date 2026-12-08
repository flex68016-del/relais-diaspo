import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  // Cible du proxy /api et /app (Reverb) en dev : par défaut le port 80 du
  // compose (APP_PORT). Sur une machine où le port 80 est occupé, définir
  // VITE_API_PROXY_TARGET=http://localhost:8090 dans web/.env.local.
  const proxyTarget = loadEnv(mode, process.cwd(), 'VITE_').VITE_API_PROXY_TARGET ?? 'http://localhost';

  return {
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/icon-192.svg', 'icons/icon-512.svg'],
      manifest: {
        name: 'Relais Diaspora',
        short_name: 'Relais',
        description:
          'Commander, suivre et payer à distance des courses et des services au pays, sans jamais échanger ses contacts.',
        theme_color: '#0f766e',
        background_color: '#f8fafc',
        display: 'standalone',
        lang: 'fr',
        start_url: '/',
        icons: [
          {
            src: '/icons/icon-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
          {
            src: '/icons/icon-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,webp,svg,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            urlPattern: ({ url }) =>
              url.pathname.startsWith('/api/v1/requests') ||
              url.pathname.startsWith('/api/v1/missions'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'relais-api-cache',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 7 },
              networkTimeoutSeconds: 4,
            },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: proxyTarget,
        changeOrigin: true,
      },
      // WebSocket Reverb (protocole Pusher, endpoint /app/{key}) en dev.
      '/app': {
        target: proxyTarget,
        changeOrigin: true,
        ws: true,
      },
    },
  },
  };
});
