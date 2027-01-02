import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyAppTheme, loadAppTheme } from './utils/appTheme';
import { installGlobalErrorCapture } from './utils/errorTelemetry';
import { FirebaseProvider, FirestoreErrorBoundary } from './components/FirebaseProvider';

applyAppTheme(loadAppTheme());
installGlobalErrorCapture();

// Ensure installed PWAs (e.g., Brave standalone) switch off stale cached bundles once a new SW takes over
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  import.meta.env.PROD
) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let didRefreshForSw = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || didRefreshForSw) return;
    didRefreshForSw = true;
    window.location.reload();
  });
}

createRoot(document.getElementById('root')!).render(
  <FirestoreErrorBoundary>
    <FirebaseProvider>
      <App />
    </FirebaseProvider>
  </FirestoreErrorBoundary>
);
