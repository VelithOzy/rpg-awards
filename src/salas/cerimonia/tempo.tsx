/**
 * O tempo da cerimônia. Tudo o que aparece é função dos segundos desde `palco.desde`:
 * quem chega no meio monta a cena já no estado certo, e repetir (seq novo) recomeça.
 *
 * Três ferramentas, da mais barata à mais cara:
 *  1. CSS: `style={em(3.2, 0.8)}` com uma classe `cer-*`. O atraso negativo põe a animação no ponto certo.
 *  2. `useMarco`: quantos instantes já passaram, para trocar o que está montado.
 *  3. `useRoteiro` e `useCeuEm`: som, partículas e céu, na hora exata.
 */
import { createContext, type CSSProperties, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { ceu, type EstadoCeu } from '@/ceu/contrato';
import { armazem } from '@/nucleo/armazem';
import { useAosPoucos } from '../aosPoucos';

export const decorrido = (desde: number) => Math.max(0, (armazem().agora() - desde) / 1000);

export interface Medida {
  w: number; h: number; emPe: boolean;
  /** Celular deitado: quanto o recorte da câmera come do texto da direita, em px, além da margem de sempre. */
  aparo: number;
}
export interface ContextoDoPalco extends Medida {
  /** Rege o céu e o som da página. A miniatura da direção só mostra. */
  aoVivo: boolean;
  reduzido: boolean;
  /** Corpo de letra maior, para quem vê de longe. */
  telao: boolean;
}
export const Contexto = createContext<ContextoDoPalco>({ w: 1920, h: 1080, emPe: false, aparo: 0, aoVivo: false, reduzido: false, telao: false });
export const usePalcoVivo = () => useContext(Contexto);

/** Segundos já passados quando a cena montou. Fica parado: é a âncora das animações de CSS. */
export function useT0(desde: number): number {
  const [t0] = useState(() => decorrido(desde));
  return t0;
}

/** Começa em `inicio` segundos e dura `dura`. Vale dentro de um elemento com `--t0`. */
export const em = (inicio: number, dura = 0.8, extra?: CSSProperties): CSSProperties =>
  ({ animationDelay: `calc(${inicio.toFixed(3)}s - var(--t0))`, animationDuration: `${dura}s`, ...extra });
export const raizDoTempo = (t0: number) => ({ '--t0': `${t0.toFixed(3)}s` }) as CSSProperties;

/** O que só monta no meio da cena precisa da própria âncora: a animação de CSS conta a partir da montagem. */
export function Ancora({ desde, children }: { desde: number; children: ReactNode }) {
  return <div className="cer-ancora" style={raizDoTempo(useT0(desde))}>{children}</div>;
}

/** Vinte cartas de uma vez travam a cena: montam de duas em duas, nas folgas, cada par com a sua âncora. Vêm na ordem em que entram em cena. */
export function Levas<T>({ desde, itens, children }: { desde: number; itens: T[]; children: (item: T, i: number) => ReactNode }) {
  const [n] = useAosPoucos(itens.length, 2, 2);
  return itens.slice(0, n).flatMap((_, i) => (i % 2 ? [] : [<Ancora key={i} desde={desde}>{itens.slice(i, i + 2).map((x, k) => children(x, i + k))}</Ancora>]));
}

/** Quantos dos `marcos` (segundos, em ordem) já passaram. */
export function useMarco(desde: number, marcos: number[]): number {
  const contar = () => {
    const t = decorrido(desde) + 0.004;
    let n = 0;
    while (n < marcos.length && marcos[n]! <= t) n++;
    return n;
  };
  const [passados, setPassados] = useState(contar);
  const chave = marcos.join();
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const bater = () => {
      const n = contar();
      setPassados(n);
      const falta = marcos[n];
      if (falta !== undefined) t = setTimeout(bater, Math.max(8, (falta - decorrido(desde)) * 1000));
    };
    bater();
    return () => clearTimeout(t);
    // `chave` resume os marcos.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desde, chave]);
  return passados;
}

export type Passo = [quando: number, fazer: () => void];
/** Um som que passou há menos que isto ainda vale; depois, tocar atrasado é pior que calar. */
const TOLERANCIA = 0.5;

/** Faz cada passo na sua hora, uma vez. O que já passou quando a pessoa chegou não acontece. */
export function useRoteiro(desde: number, passos: Passo[], ligado = true) {
  const atuais = useRef(passos);
  atuais.current = passos;
  const feitos = useRef({ desde: -1, ate: new Set<number>() });
  useEffect(() => {
    if (!ligado) return;
    if (feitos.current.desde !== desde) feitos.current = { desde, ate: new Set() };
    const { ate } = feitos.current;
    const t = decorrido(desde);
    const ts = atuais.current.map(([quando], i) => {
      if (quando < t - TOLERANCIA || ate.has(i)) return 0;
      return setTimeout(() => {
        ate.add(i);
        atuais.current[i]?.[1]();
      }, Math.max(0, (quando - t) * 1000));
    });
    return () => ts.forEach((x) => x && clearTimeout(x));
  }, [desde, ligado, passos.length]);
}

type ParteDoCeu = Partial<Omit<EstadoCeu, 'camera'>>;
/** O céu em cada instante. O que já passou é aplicado junto, na chegada. */
export function useCeuEm(desde: number, passos: [quando: number, parte: ParteDoCeu][], ligado = true) {
  const atuais = useRef(passos);
  atuais.current = passos;
  const chave = JSON.stringify(passos);
  useEffect(() => {
    if (!ligado) return;
    const t = decorrido(desde);
    ceu.ajustar(Object.assign({}, ...atuais.current.filter(([q]) => q <= t).map(([, p]) => p)) as ParteDoCeu);
    const ts = atuais.current.filter(([q]) => q > t).map(([q, p]) => setTimeout(() => ceu.ajustar(p), (q - t) * 1000));
    return () => ts.forEach(clearTimeout);
  }, [desde, ligado, chave]);
}

/** Repouso do céu entre cenas: cada cena parte daqui e muda o que precisa. */
export const CEU_DE_PALCO: ParteDoCeu = { horaForcada: 'aurora', eclipse: 0, energia: 0.18, veu: 0.4, eclipseEm: null };
