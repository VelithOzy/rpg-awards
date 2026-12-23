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

const raiz = document.getElementById('raiz')!;

/** O index.html já traz o título pintado; o React assume quando os dados estiverem à mão. */
function abrir(tela: React.ReactNode) {
  raiz.replaceChildren();
  createRoot(raiz).render(tela);
}

prepararArmazem().then(
  () => {
    ligarSessao();
    abrir(<StrictMode><App /></StrictMode>);
  },
  (erro: unknown) => {
    console.error(erro);
    abrir(
      <main className="casca-falha" role="alert">
        <h1>O céu não abriu</h1>
        <p>Não consegui falar com o banco de dados. Confira a sua conexão e recarregue a página.</p>
        <div><button type="button" className="ui-botao ui-chapa" data-variante="principal" onClick={() => location.reload()}><span>Recarregar a página</span></button></div>
      </main>,
    );
  },
);
