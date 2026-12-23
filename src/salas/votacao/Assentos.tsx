import { animate, AnimatePresence, motion } from 'motion/react';
import { useLayoutEffect, useRef } from 'react';
import { Carta, type CartaDoLeque, ORDINAL } from '@/carta';
import type { Arcano, Escolha } from '@/nucleo/tipos';
import { som } from '@/som';
import { useMovimentoReduzido } from '@/ui';
import { type Assentos as Lugares, lugarDe } from './escolhas';

const VALE: Record<Escolha, string> = { primeira: '1 ponto', segunda: 'meio ponto' };
export const lugarNaTela = (raiz: Element | null, e: Escolha) => raiz?.querySelector(`.assento[data-escolha="${e}"] .assento-lugar`) ?? null;

interface Props {
  arcano: Arcano;
  cartas: CartaDoLeque[];
  assentos: Lugares;
  pedidas: number;
  selado: boolean;
  /** Assento que a carta à frente ocuparia agora. */
  proximo: Escolha | null;
  /** Carta à frente, que um toque no assento vazio põe ali. */
  frente: string | null;
  /** Assento que espera a carta em voo: ela só aparece ao pousar. */
  chegando: Escolha | null;
  /** Assento sob a carta arrastada. */
  sobre: Escolha | null;
  travado: boolean;
  aoTocar: (e: Escolha) => void;
  aoInverter: () => void;
}

export function Assentos({ arcano, cartas, assentos, pedidas, selado, proximo, frente, chegando, sobre, travado, aoTocar, aoInverter }: Props) {
  const reduzido = useMovimentoReduzido();
  const lista = useRef<HTMLUListElement>(null);
  const onde = useRef(new Map<string, { e: Escolha; x: number; y: number; l: number }>());
  const nomeDe = (id?: string | null) => cartas.find((c) => c.id === id);
  const escolhas: Escolha[] = pedidas > 1 ? ['primeira', 'segunda'] : ['primeira'];

  // Carta que mudou de assento vem do outro, em arco: a troca se vê, não se lê.
  useLayoutEffect(() => {
    const base = lista.current!.getBoundingClientRect();
    const agora: typeof onde.current = new Map();
    for (const e of ['primeira', 'segunda'] as const) {
      const id = assentos[e];
      const lugar = lugarNaTela(lista.current, e);
      if (!id || !lugar) continue;
      const r = lugar.getBoundingClientRect();
      const novo = { e, x: r.left + r.width / 2 - base.left, y: r.top + r.height / 2 - base.top, l: r.width };
      const antes = onde.current.get(id);
      const carta = lugar.querySelector<HTMLElement>(`[data-carta="${CSS.escape(id)}"]`);
      if (antes && antes.e !== e && carta && !reduzido) {
        const alto = e === 'primeira' ? -26 : 26;
        animate(carta, { x: [antes.x - novo.x, (antes.x - novo.x) / 2, 0], y: [antes.y - novo.y, (antes.y - novo.y) / 2 + alto, 0], scale: [antes.l / novo.l, 1.06, 1], rotate: [0, e === 'primeira' ? -7 : 7, 0] }, { duration: 0.46, ease: [0.3, 0, 0.2, 1] });
      }
      agora.set(id, novo);
    }
    onde.current = agora;
  });

  return (
    <div className="assentos" data-um={pedidas < 2 || undefined}>
      <ul ref={lista} aria-label={pedidas > 1 ? 'As suas duas escolhas' : 'A sua escolha'}>
        {escolhas.map((e) => {
          const id = assentos[e];
          const carta = nomeDe(id);
          const aqui = !carta && !!frente && lugarDe(assentos, frente) !== e;
          const estado = !carta ? VALE[e] : selado ? 'selada' : 'falta selar';
          return (
            <li key={e} className="assento" data-escolha={e} data-cheio={!!carta || undefined} data-selado={(!!carta && selado) || undefined}
              data-proximo={(proximo === e && !travado) || undefined} data-sobre={sobre === e || undefined}>
              <button type="button" disabled={travado || (!carta && !aqui)} onClick={() => aoTocar(e)}
                aria-label={`${ORDINAL[e]} escolha, ${VALE[e]}: ${carta ? `${carta.nome}, ${estado}. Trazer a carta à frente` : `vazia${aqui ? `. Pôr ${nomeDe(frente)?.nome} aqui` : ''}`}`}>
                <span className="assento-lugar">
                  <span className="assento-vazio">{ORDINAL[e]}</span>
                  <AnimatePresence initial={false} custom={assentos}>
                    {carta && (
                      <motion.span key={carta.id} data-carta={carta.id} className="assento-carta" data-chegando={chegando === e || undefined} custom={assentos}
                        variants={{ sai: (depois: Lugares) => (reduzido || lugarDe(depois, carta.id) ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: 46, rotate: 14, scale: 0.8, transition: { duration: 0.3, ease: [0.5, 0, 0.9, 0.5] } }) }} exit="sai">
                        <Carta arcano={arcano} indicado={carta} largura="100%" sizes="180px" prioridade rotulo="" selada={selado && e} marcada={e} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
                <span className="assento-texto" aria-hidden="true">
                  <strong>{ORDINAL[e]} <span className="assento-palavra">escolha</span></strong>
                  <span className="assento-estado">{estado}</span>
                  {carta && <span className="assento-nome">{carta.nome}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {pedidas > 1 && (
        <button type="button" className="ui-botao-icone assentos-inverter" aria-label="Inverter as duas escolhas" disabled={travado || (!assentos.primeira && !assentos.segunda)}
          onClick={() => {
            som.tocar('virar', { volume: 0.7 });
            aoInverter();
          }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.500C8 5.500 14 5.200 19 8.500M19.500 4.500c.3 1.700.1 2.900-.5 4c-1.200.2-2.500 0-4-.700M20 14.500c-4 4-10 4.300-15 1M4.500 19.500c-.3-1.700-.1-2.900.5-4c1.200-.2 2.500 0 4 .7" /></svg>
          <span className="ui-dica" data-lado="cima" aria-hidden="true">Inverter as duas</span>
        </button>
      )}
    </div>
  );
}

export interface Voo { id: string; escolha: Escolha; de: DOMRect; vez: number }

/** A carta sai de onde estava, em arco, e pousa no assento já encolhida. */
export function CartaEmVoo({ voo, arcano, carta, raiz, aoPousar }: { voo: Voo; arcano: Arcano; carta: CartaDoLeque; raiz: React.RefObject<HTMLElement | null>; aoPousar: () => void }) {
  const corpo = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const alvo = lugarNaTela(raiz.current, voo.escolha)?.getBoundingClientRect();
    // Sem isto, a segunda montagem do StrictMode mediria a carta já deslocada pela primeira.
    corpo.current!.style.transform = 'none';
    const eu = corpo.current!.getBoundingClientRect();
    if (!alvo) return aoPousar();
    const meio = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2] as const;
    const [[ex, ey], [ax, ay], [bx, by]] = [meio(eu), meio(voo.de), meio(alvo)];
    // No desktop o assento está ao lado e a carta sobe; no celular está embaixo e ela abre para fora.
    const deLado = Math.abs(bx - ax) > Math.abs(by - ay);
    const curva = deLado ? { x: (ax + bx) / 2, y: (ay + by) / 2 - 34 } : { x: (ax + bx) / 2 + (bx < ax ? -1 : 1) * 36, y: ay + (by - ay) * 0.4 };
    const e = alvo.width / eu.width;
    const a = animate(corpo.current!, { x: [ax - ex, curva.x - ex, bx - ex], y: [ay - ey, curva.y - ey, by - ey], scale: [voo.de.width / eu.width, (1 + e) / 2, e], rotate: [0, bx > ax ? 9 : -9, 0] },
      { duration: 0.5, times: [0, 0.46, 1], ease: [[0.3, 0, 0.7, 0.8], [0.3, 0.3, 0.3, 1]] });
    a.then(aoPousar, () => {});
    return () => a.stop();
    // Um voo por montagem: a tela troca a key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={corpo} className="leitura-em-voo" aria-hidden="true">
      <Carta arcano={arcano} indicado={carta} largura={`${Math.round(voo.de.width)}px`} prioridade rotulo="" />
    </div>
  );
}
