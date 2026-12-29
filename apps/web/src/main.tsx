import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './index.css';

const pratinjau = import.meta.env.DEV && location.pathname.match(/^\/pratinjau\/(.+)$/)?.[1];
const isi = pratinjau
  ? await import('./Pratinjau.tsx').then(({ Pratinjau }) => <Pratinjau nama={pratinjau} />)
  : <App />;

createRoot(document.getElementById('root')!).render(<StrictMode>{isi}</StrictMode>);
