import React from 'react';
import { createRoot } from 'react-dom/client';
// MapLibre CSS は App.jsx の動的 import で読み込む（初回表示を軽く）
import './index.css';
import './features.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
