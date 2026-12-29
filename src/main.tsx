import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { App } from '@/app/App';
import '@/styles/index.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('The Investor Marketplace root element is missing.');
}

createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
