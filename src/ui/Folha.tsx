import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { BotaoIcone } from './Botao';
import { Marca } from './marca';

/** Folhas abertas, da mais antiga à mais nova. Só a de cima responde. */
const pilha: HTMLElement[] = [];
let foraDeAlcance: HTMLElement[] = [];

function atualizarFundo() {
  for (const el of foraDeAlcance) el.inert = false;
  const topo = pilha.at(-1);
  // Avisos continuam acessíveis: podem trazer um "Desfazer".
  foraDeAlcance = topo
    ? [...document.body.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.contains(topo) && !el.inert && !el.hasAttribute('data-avisos') && el.tagName !== 'SCRIPT')
    : [];
  for (const el of foraDeAlcance) el.inert = true;
  const raiz = document.documentElement;
  if (topo && !raiz.dataset.folha) {
    raiz.style.setProperty('--ui-barra', `${window.innerWidth - raiz.clientWidth}px`);
    raiz.dataset.folha = '';
  } else if (!topo) delete raiz.dataset.folha;
}

const ouvirFolha = (avisar: () => void) => {
  const o = new MutationObserver(avisar);
  o.observe(document.documentElement, { attributeFilter: ['data-folha'] });
  return () => o.disconnect();
};
/** Há uma folha na tela. Avisos sem pressa esperam: no celular eles cairiam em cima do que a pessoa está escrevendo. */
export const useFolhaAberta = () => useSyncExternalStore(ouvirFolha, () => document.documentElement.dataset.folha !== undefined);

export interface FolhaProps {
  aberta: boolean;
  /** Esc, fundo, botão de fechar ou arrastar para baixo. */
  aoFechar: () => void;
  titulo: string;
  descricao?: ReactNode;
  children?: ReactNode;
  /** Botões fixos no pé. */
  rodape?: ReactNode;
  /** Padrão 'm' (36rem). 'p' 27rem, 'g' 56rem. */
  tamanho?: 'p' | 'm' | 'g';
  /** No desktop. No celular é sempre gaveta embaixo, menos 'palco': sem folha, só o conteúdo sobre o céu escurecido. */
  posicao?: 'centro' | 'lateral' | 'palco';
  /** Impede fechar por fora (formulário com texto por gravar). O botão de fechar continua. */
  presa?: boolean;
  papel?: 'dialog' | 'alertdialog';
}

export function Folha(p: FolhaProps) {
  // Fica montada durante a saída.
  const [montada, setMontada] = useState(p.aberta);
  if (p.aberta && !montada) setMontada(true);
  useEffect(() => {
    if (p.aberta || !montada) return;
    const t = setTimeout(() => setMontada(false), 260);
    return () => clearTimeout(t);
  }, [p.aberta, montada]);
  return montada ? createPortal(<Miolo {...p} />, document.body) : null;
}

function Miolo({ aberta, aoFechar, titulo, descricao, children, rodape, tamanho = 'm', posicao = 'centro', presa, papel = 'dialog' }: FolhaProps) {
  const id = useId();
  const fora = useRef<HTMLDivElement>(null);
  const folha = useRef<HTMLDivElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;

  useLayoutEffect(() => {
    if (!aberta) return;
    const el = fora.current!;
    const antes = document.activeElement as HTMLElement | null;
    pilha.push(el);
    atualizarFundo();
    (el.querySelector<HTMLElement>('[data-foco-inicial]') ?? folha.current!).focus({ preventScroll: true });
    return () => {
      pilha.splice(pilha.indexOf(el), 1);
      atualizarFundo();
      // Depois do commit: o React devolve o foco ao que estava ativo e desfaria este.
      setTimeout(() => {
        const solto = !document.activeElement || document.activeElement === document.body || el.contains(document.activeElement);
        if (antes?.isConnected && solto) antes.focus({ preventScroll: true });
      });
    };
  }, [aberta]);

  const teclar = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && !e.defaultPrevented) {
      e.stopPropagation();
      if (!presa) aoFechar();
    }
    if (e.key !== 'Tab') return;
    const alvos = [...folha.current!.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter((x) => x.tabIndex >= 0 && x.offsetParent);
    const [primeiro, ultimo] = [alvos[0], alvos.at(-1)];
    if (!primeiro || !ultimo) return e.preventDefault();
    const dentro = document.activeElement;
    if (e.shiftKey && (dentro === primeiro || dentro === folha.current)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && dentro === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  };

  // ---------- arrastar a alça (celular) ----------
  const puxada = useRef<{ y: number; t: number } | null>(null);
  const puxar = useCallback((e: React.PointerEvent) => {
    if (!puxada.current) return;
    const d = Math.max(0, e.clientY - puxada.current.y);
    folha.current!.style.translate = `0 ${d}px`;
    fora.current!.style.setProperty('--ui-veu', String(1 - Math.min(0.8, d / 500)));
  }, []);
  const largar = useCallback((e: React.PointerEvent) => {
    const p = puxada.current;
    puxada.current = null;
    if (!p) return;
    const d = e.clientY - p.y;
    const rapido = d / Math.max(1, e.timeStamp - p.t) > 0.55 && d > 24;
    if (d > 130 || rapido) return fechar.current();
    const el = folha.current!;
    el.animate([{ translate: el.style.translate || '0 0' }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1.08)' });
    el.style.translate = '';
    fora.current!.style.removeProperty('--ui-veu');
  }, []);

  return (
    <div ref={fora} className="ui-folha-fora" data-saindo={!aberta || undefined} data-posicao={posicao} onKeyDown={teclar}>
      {posicao === 'palco' && <Marca nome="palco" />}
      {posicao === 'palco' && aberta && <Marca nome="palco-aberto" />}
      <div className="ui-folha-veu" onClick={presa ? undefined : aoFechar} />
      <div ref={folha} className="ui-folha" data-tamanho={tamanho} role={papel} aria-modal="true" aria-labelledby={`${id}-t`}
        aria-describedby={descricao ? `${id}-d` : undefined} tabIndex={-1}>
        <div className="ui-folha-topo" onPointerDown={(e) => {
          if (presa || posicao === 'palco' || (e.target as Element).closest('button') || window.innerWidth > 720) return;
          puxada.current = { y: e.clientY, t: e.timeStamp };
          e.currentTarget.setPointerCapture(e.pointerId);
        }} onPointerMove={puxar} onPointerUp={largar} onPointerCancel={largar}>
          <span className="ui-folha-alca" aria-hidden="true" />
          <h2 id={`${id}-t`}>{titulo}</h2>
          <BotaoIcone icone="fechar" rotulo="Fechar" dica="nenhuma" onClick={aoFechar} />
        </div>
        <div className="ui-folha-corpo">
          {descricao && <div id={`${id}-d`} className="ui-folha-descricao">{descricao}</div>}
          {children}
        </div>
        {rodape && <div className="ui-folha-pe">{rodape}</div>}
      </div>
    </div>
  );
}
