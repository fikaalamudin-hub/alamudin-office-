import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Tab yang diklik otomatis digeser ke tengah bar
document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest('.tab-bar > button');
  btn?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
});
