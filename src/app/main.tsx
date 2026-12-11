import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { NotesPage } from '../pages/notes';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('Missing #root element');
const root = createRoot(container);

function render(persisted: boolean | null) {
  root.render(
    <StrictMode>
      <NotesPage persisted={persisted} />
    </StrictMode>,
  );
}

render(null);
void registerSW({ immediate: true });
navigator.storage.persist().then(render, () => {
  render(false);
});
