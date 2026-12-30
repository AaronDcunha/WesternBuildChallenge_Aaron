import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import { Marketplace } from '@/app/Marketplace';
import '@/styles/index.css';

const root = document.getElementById('root');

if (!root) {
  throw new Error('The Investor Marketplace root element is missing.');
}

createRoot(root).render(
  <StrictMode>
    <HashRouter>
      <Marketplace />
    </HashRouter>
  </StrictMode>,
);
