import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { applyAppTheme, loadAppTheme } from './utils/appTheme';
import { FirebaseProvider, FirestoreErrorBoundary } from './components/FirebaseProvider';

applyAppTheme(loadAppTheme());

createRoot(document.getElementById('root')!).render(
  <FirestoreErrorBoundary>
    <FirebaseProvider>
      <App />
    </FirebaseProvider>
  </FirestoreErrorBoundary>
);
