import '@fontsource-variable/fraunces';
import '@fontsource-variable/dm-sans';
import './ui/styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if ('serviceWorker' in navigator && import.meta.env.PROD && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch(() => undefined);
}

// Ask the browser to keep local data even under storage pressure (granted
// automatically to apps added to the home screen on iOS / installed PWAs).
navigator.storage?.persist?.().catch(() => undefined);
