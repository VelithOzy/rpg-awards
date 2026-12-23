import { useEffect, useRef } from 'react';
import { avisar } from '@/ui';
import { recarregarUmaVez } from './carregar';
import { escrevendo } from './escrita';
import type { Rota } from './rotas';

const INTERVALO = 10 * 60_000;
export const scriptPrincipal = (html: string) => /<script(?=[^>]*\btype="module")[^>]*\bsrc="([^"]+)"/.exec(html)?.[1];

let vista = Date.now();
async function saiuVersaoNova(): Promise<boolean> {
  if (Date.now() - vista < INTERVALO || !navigator.onLine) return false;
  vista = Date.now();
  const daqui = document.querySelector('script[type=module][src]')?.getAttribute('src');
  const la = await fetch(location.pathname, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => '').then(scriptPrincipal);
  return !!daqui && !!la && la !== daqui;
}

/** Quem deixa a aba aberta por dias voltaria com o site antigo, que o banco já não entende. Recarrega num momento quieto. */
export function useVersaoNova({ sala }: Rota) {
  const agora = useRef(sala);
  agora.current = sala;
  useEffect(() => {
    const conferir = async () => {
      if (document.visibilityState !== 'visible' || agora.current === 'cerimonia' || !(await saiuVersaoNova())) return;
      // A mesa do mestre tem campos e folhas que se perderiam.
      const quieto = agora.current !== 'mestre' && !escrevendo() && !document.querySelector('dialog[open], [role=dialog], [role=alertdialog]');
      if (!quieto || !recarregarUmaVez())
        avisar({ tipo: 'info', chave: 'versao', duracao: 0, texto: 'Saiu uma versão nova do site.', acao: { rotulo: 'Recarregar', aoTocar: () => location.reload() } });
    };
    void conferir();
    const voltar = () => void conferir();
    document.addEventListener('visibilitychange', voltar);
    return () => document.removeEventListener('visibilitychange', voltar);
  }, [sala]);
}
