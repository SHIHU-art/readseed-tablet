import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/app.css';

// When a newer PWA Service Worker takes control after a web deploy, auto-reload once
// so mobile browsers never get stuck showing stale cached CSS/JS.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
}

// Wipe legacy media caches that previously cached .mp3 without Range (206) support
if (typeof window !== 'undefined' && 'caches' in window) {
  void Promise.all([
    window.caches.delete('readseed-media-v5'),
    window.caches.delete('readseed-media-v6'),
  ]).catch(() => {});
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
