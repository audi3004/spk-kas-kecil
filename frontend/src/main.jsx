import ReactDOM from 'react-dom/client';
import { PrimeReactProvider } from 'primereact/api';
import 'primereact/resources/primereact.min.css';
import 'primeicons/primeicons.css';
import './styles/app.css';
import { AuthProvider } from './contexts/AuthContext';
import { AppearanceProvider } from './contexts/AppearanceContext';
import { App } from './app/App';
ReactDOM.createRoot(document.getElementById('root')).render(
  <PrimeReactProvider value={{ ripple: true }}>
    <AppearanceProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </AppearanceProvider>
  </PrimeReactProvider>,
);
