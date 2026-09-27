import React from 'react';
import ReactDOM from 'react-dom/client';
import { ManagerApp } from '@/manager/ManagerApp';
import '@/index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ManagerApp requireAuthentication />
  </React.StrictMode>
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((error: unknown) => {
      console.error('Nooka mobile offline support could not be enabled:', error);
    });
  });
}
