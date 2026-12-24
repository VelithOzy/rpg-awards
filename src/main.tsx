import '@/estilo/fontes.css';
import '@/estilo/tokens.css';
import '@/estilo/base.css';
import { StrictMode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { recarregarUmaVez } from '@/casca/carregar';
import { prepararArmazem } from '@/nucleo/armazem';
import { ligarSessao } from '@/nucleo/sessao';
import { App } from './App';

let raiz: Root | undefined;

/** O index.html já traz o título pintado. O React o troca pela porta já montada, sem esperar o banco e sem um quadro vazio no meio. */
function abrir(tela: React.ReactNode) {
  raiz ??= createRoot(document.getElementById('raiz')!);
  raiz.render(tela);
}

function falhar(erro: unknown) {
  console.error(erro);
  // O arquivo do banco pode ter mudado de nome numa publicação nova.
  if (erro instanceof TypeError && recarregarUmaVez()) return;
  abrir(
    <main className="casca-falha" role="alert">
      <h1>O céu não abriu</h1>
      <p>Não consegui falar com o banco de dados. Confira a sua conexão e recarregue a página.</p>
      <div><button type="button" className="ui-botao ui-chapa" data-variante="principal" onClick={() => location.reload()}><span>Recarregar a página</span></button></div>
    </main>,
  );
}

prepararArmazem(falhar).then(() => {
  ligarSessao();
  abrir(<StrictMode><App /></StrictMode>);
}, falhar);
