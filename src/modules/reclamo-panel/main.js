// Reclamo · panel del generador PQRS dentro de Generación documental.
import '../shared/module-embedded.css';
import '../../styles/fonts.css';
import './styles/app.css';
import './styles/guide.css';
import '../../styles/word-viewer.css';
import '../shared/module-bridge';
import './app.js';

/* El panel va anidado (shell → Generación documental → panel): el tema se copia del shell. */
try {
  const topRoot = window.top.document.documentElement;
  const mirror = () => { document.documentElement.dataset.theme = topRoot.getAttribute('data-theme') || 'light'; };
  mirror();
  new MutationObserver(mirror).observe(topRoot, { attributes: true, attributeFilter: ['data-theme'] });
} catch { /* sin acceso al shell: se queda con el tema heredado */ }
