import '@fontsource-variable/grenze-gotisch';
import '@fontsource-variable/alegreya';
import '@fontsource/alegreya-sans/400.css';
import '@fontsource/alegreya-sans/500.css';
import '@fontsource/alegreya-sans/700.css';
import '@/estilo/tokens.css';
import '@/estilo/base.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { prepararArmazem } from '@/nucleo/armazem';
import { ligarSessao } from '@/nucleo/sessao';
import { App } from './App';

const raiz = createRoot(document.getElementById('raiz')!);

prepararArmazem().then(
  () => {
    ligarSessao();
    raiz.render(<StrictMode><App /></StrictMode>);
  },
  (erro: unknown) => {
    console.error(erro);
    raiz.render(
      <main style={{ padding: '15vh 1.5rem', maxWidth: '40rem', margin: '0 auto' }}>
        <h1>O céu não abriu</h1>
        <p>Não consegui falar com o banco de dados. Confira sua conexão e recarregue a página.</p>
      </main>,
    );
  },
);
