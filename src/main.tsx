import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyAppTheme, loadAppTheme } from './utils/appTheme';
import { installGlobalErrorCapture } from './utils/errorTelemetry';
import { FirebaseProvider, FirestoreErrorBoundary } from './components/FirebaseProvider';

applyAppTheme(loadAppTheme());
installGlobalErrorCapture();

createRoot(document.getElementById('root')!).render(
  <FirestoreErrorBoundary>
    <FirebaseProvider>
      <App />
    </FirebaseProvider>
  </FirestoreErrorBoundary>
);
