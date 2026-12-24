import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const isCapacitorBuild = process.env.CAPACITOR_BUILD === 'true';

export default defineConfig({
  plugins: [
    react(),
    // Disable Service Worker when bundling inside a native Android APK so overwrite upgrades always load fresh bundled stories immediately
    !isCapacitorBuild &&
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icon-192.svg', 'icon-512.svg'],
        manifest: {
          name: 'ReadSeed 读籽 · 小学英语分级阅读',
          short_name: 'ReadSeed 读籽',
          description:
            '本地优先的小学英语分级绘本阅读平板应用，支持完整文章歌词式朗读、童声女声切换、点词查义与生词本。',
          theme_color: '#2F6F4E',
          background_color: '#FAF6EE',
          display: 'standalone',
          orientation: 'landscape',
          start_url: '/',
          icons: [
            {
              src: 'icon-192.svg',
              sizes: '192x192',
              type: 'image/svg+xml',
              purpose: 'any',
            },
            {
              src: 'icon-512.svg',
              sizes: '512x512',
              type: 'image/svg+xml',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          runtimeCaching: [
            {
              urlPattern: /\/(illustrations|audio)\/.*\.(jpg|jpeg|png|webp|mp3)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'readseed-media-v4',
                expiration: {
                  maxEntries: 800,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
              },
            },
          ],
        },
      }),
  ].filter(Boolean),
  server: {
    port: 5173,
    watch: {
      ignored: ['**/android/**', '**/dist/**'],
    },
  },
});
