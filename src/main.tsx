import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './mejoras.css';

const el = document.getElementById('root');
if (!el) throw new Error('Elemento #root no encontrado');
createRoot(el).render(<App />);
