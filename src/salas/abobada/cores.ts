/** Cor em números, para o canvas não depender do que o navegador entende numa `fillStyle`. */
export type Cor = readonly [r: number, g: number, b: number];

/** Lê `#rrggbb` e o `rgb(...)` que o navegador devolve. O que não entender vira branco. */
export function lerCor(texto: string): Cor {
  const hex = /^#([0-9a-f]{6})$/i.exec(texto.trim());
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1]!.slice(i, i + 2), 16)) as unknown as Cor;
  const n = texto.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  return n?.length === 3 ? (n as unknown as Cor) : [255, 255, 255];
}
export const tinta = ([r, g, b]: Cor, alfa = 1) => `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${alfa})`;

const linear = (v: number) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const gama = (v: number) => 255 * Math.max(0, Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
function paraOklab(c: Cor): Cor {
  const [r, g, b] = c.map(linear) as unknown as Cor;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
/** O mesmo que `color-mix(in oklab, a quanto%, b)`. `quanto` vai de 0 a 1. */
export function misturar(a: Cor, b: Cor, quanto: number): Cor {
  const [p, q] = [paraOklab(a), paraOklab(b)];
  const [L, A, B] = p.map((v, i) => v * quanto + q[i]! * (1 - quanto)) as unknown as Cor;
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    gama(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    gama(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    gama(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export interface CoresDaHora { luz: string; metal: string; texto: string; letra: string; dia: boolean }
/** A passagem das cores da hora dura 2,4 s (tokens.css). Quem acaba de chegar pode pegá-la no meio. */
const PASSAGEM = 3000;
/** De quanto em quanto se relê uma cor que está passando, em ms. */
const RELER = 400;

/**
 * As cores da hora para quem pinta. Ler o estilo obriga o navegador a refazê-lo: só vale a pena
 * enquanto a hora está mudando, e quem avisa é o próprio `<html data-hora>`.
 */
export function vigiarCores() {
  const raiz = document.documentElement;
  let cores: CoresDaHora | null = null;
  let lidaEm = -Infinity;
  let mudaAte = performance.now() + PASSAGEM;
  const vigia = new MutationObserver(() => {
    mudaAte = performance.now() + PASSAGEM;
    lidaEm = -Infinity;
  });
  /** Num aparelho engasgado a passagem termina depois da hora: a última leitura é dela. */
  const passou = (e: TransitionEvent) => {
    if (e.target === raiz) lidaEm = -Infinity;
  };
  raiz.addEventListener('transitionend', passou);
  vigia.observe(raiz, { attributes: true, attributeFilter: ['data-hora', 'data-virada'] });
  return {
    /** O mesmo objeto enquanto nada mudou. */
    ler(agora: number): CoresDaHora {
      if (cores && (lidaEm > mudaAte || agora - lidaEm < RELER)) return cores;
      lidaEm = agora;
      const c = getComputedStyle(raiz);
      const v = (nome: string) => c.getPropertyValue(nome).trim();
      const novas = { luz: v('--luz') || '#fff', metal: v('--metal') || '#fff', texto: v('--texto') || '#fff', letra: v('--fonte-texto') || 'serif', dia: raiz.dataset.hora === 'dia' };
      if (!cores || (Object.keys(novas) as (keyof CoresDaHora)[]).some((k) => novas[k] !== cores![k])) cores = novas;
      return cores;
    },
    parar() {
      vigia.disconnect();
      raiz.removeEventListener('transitionend', passou);
    },
  };
}
