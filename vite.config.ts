import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const isCapacitorBuild = process.env.CAPACITOR_BUILD === 'true';
const rawBasePath = (process.env.VITE_BASE_PATH || '/').trim();
const normalizedBase = rawBasePath.endsWith('/') ? rawBasePath : `${rawBasePath}/`;

const DEV_TTS_VOICES: Record<string, { voiceName: string; rate?: string }> = {
  jenny: { voiceName: 'en-US-AvaMultilingualNeural', rate: '-4%' },
  ana: { voiceName: 'en-US-AnaNeural', rate: '0%' },
  sonia: { voiceName: 'en-US-EmmaMultilingualNeural', rate: '-4%' },
  maisie: { voiceName: 'en-GB-HollieNeural', rate: '-4%' },
};

function livePhraseTtsDevPlugin(): Plugin {
  const memCache = new Map<string, Buffer>();

  return {
    name: 'readseed-live-phrase-tts',
    configureServer(server) {
      server.middlewares.use('/api/tts', async (req, res) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost');
          const rawText = (url.searchParams.get('text') || '').trim();
          const voiceKey = (url.searchParams.get('voice') || 'jenny').trim();
          if (!rawText || rawText.length > 240) {
            res.statusCode = 400;
            res.end('Invalid text');
            return;
          }

          const voiceCfg = DEV_TTS_VOICES[voiceKey] || DEV_TTS_VOICES.jenny;
          const cacheKey = `${voiceCfg.voiceName}::${rawText.toLowerCase()}`;
          let mp3Buf = memCache.get(cacheKey);

          if (!mp3Buf) {
            const tts = new MsEdgeTTS();
            try {
              await tts.setMetadata(
                voiceCfg.voiceName,
                OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
              );
              const prosody = voiceCfg.rate && voiceCfg.rate !== '0%' ? { rate: voiceCfg.rate } : undefined;
              const { audioStream } = tts.toStream(rawText, prosody);
              const chunks: Buffer[] = [];
              for await (const chunk of audioStream) {
                chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
              }
              mp3Buf = Buffer.concat(chunks);
            } finally {
              try {
                tts.close();
              } catch {
                // ignore
              }
            }

            if (mp3Buf.length < 300) {
              res.statusCode = 502;
              res.end('Empty TTS audio');
              return;
            }

            if (memCache.size >= 250) {
              const oldest = memCache.keys().next().value;
              if (oldest) memCache.delete(oldest);
            }
            memCache.set(cacheKey, mp3Buf);
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.end(mp3Buf);
        } catch (err) {
          console.warn('[ReadSeed Dev TTS] synthesis error:', err);
          res.statusCode = 502;
          res.end('TTS unavailable');
        }
      });
    },
  };
}

export default defineConfig({
  base: isCapacitorBuild ? '/' : normalizedBase,
  plugins: [
    react(),
    livePhraseTtsDevPlugin(),
    // Disable Service Worker when bundling inside a native Android APK so overwrite upgrades always load fresh bundled stories immediately
    !isCapacitorBuild &&
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icon-192.svg', 'icon-512.svg', 'apple-touch-icon.png'],
        manifest: {
          name: 'ReadSeed 读籽 · 小学英语分级阅读',
          short_name: 'ReadSeed 读籽',
          description:
            '本地优先的小学英语分级绘本阅读平板应用，支持完整文章歌词式朗读、童声女声切换、点词查义与生词本。',
          theme_color: '#2F6F4E',
          background_color: '#FAF6EE',
          display: 'standalone',
          orientation: 'landscape',
          start_url: normalizedBase,
          scope: normalizedBase,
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
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          runtimeCaching: [
            {
              // IMPORTANT: Never intercept .mp3 in CacheFirst without Range support —
              // mobile browsers (especially iOS Safari & WeChat) send HTTP 206 Range requests for <audio>
              // and fail silently if SW breaks 206 Partial Content responses.
              urlPattern: /(?:\/[^/]+)?\/(illustrations|audio)\/.*\.(jpg|jpeg|png|webp|json)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'readseed-media-v7',
                expiration: {
                  maxEntries: 1200,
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
      ignored: ['**/android/**', '**/dist/**', '**/public/audio/**', '**/public/bgm/**'],
    },
  },
});
