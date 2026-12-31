/// <reference types="vite/client" />

/**
 * Resolve a root-relative public asset path (e.g. "/audio/...", "/illustrations/...", "/bgm/...")
 * against Vite's configured BASE_URL so the app works identically at "/" (local dev & Android APK)
 * and under any subpath such as "/readseed-tablet/" (GitHub Pages web version).
 */
export function publicAssetUrl(path: string): string {
  if (!path) return path;
  if (/^(?:https?:|blob:|data:)/i.test(path)) return path;
  const rawBase =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.BASE_URL
      ? import.meta.env.BASE_URL
      : '/';
  const base = rawBase.replace(/\/+$/, '');
  const rel = path.replace(/^\/+/, '');
  return `${base}/${rel}`;
}
