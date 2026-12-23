import { useEffect, useState } from 'react';
import { em } from './tempo';

const TITULO = '"Grenze Gotisch Variable"';
let pincel: CanvasRenderingContext2D | null = null;

/** A medida só vale com a fonte carregada; quando ela chega, quem usou `useCaber` mede de novo. */
let fontes = typeof document !== 'undefined' && !!document.fonts?.check(`450 40px ${TITULO}`);
export function useFontes() {
  const [prontas, setProntas] = useState(fontes);
  useEffect(() => {
    if (fontes) return setProntas(true);
    void document.fonts.load(`450 40px ${TITULO}`, 'RPG Awards').then(() => {
      fontes = true;
      setProntas(true);
    });
  }, []);
  return prontas;
}

/** Palavra curta não fica sozinha no fim nem no começo da linha: anda com a seguinte. */
export function grupos(texto: string): string[][] {
  const g: string[][] = [];
  let aberto = false;
  for (const p of texto.split(/\s+/).filter(Boolean)) {
    const atual = g.at(-1);
    if (atual && aberto && [...atual, p].join(' ').length <= 15) atual.push(p);
    else g.push([p]);
    aberto = p.length <= 3;
  }
  return g;
}
export const colar = (texto: string) => grupos(texto).map((g) => g.join('\u00a0')).join(' ');

export interface Espaco { largura: number; linhas: number; max: number; min?: number; /** Altura máxima do bloco, com entrelinha de 0,9. */ alto?: number }

/** Maior corpo, em px, em que o texto cabe na largura e no número de linhas sem quebrar palavra. */
export function caber(texto: string, { largura, linhas, max, min = 16, alto = Infinity }: Espaco): number {
  pincel ??= document.createElement('canvas').getContext('2d')!;
  pincel.font = `460 100px ${TITULO}`;
  const palavras = grupos(texto).map((g) => pincel!.measureText(g.join(' ')).width / 100);
  const espaco = pincel.measureText(' ').width / 100;
  const cabe = (corpo: number) => {
    // Folga: o navegador equilibra as linhas e a letra gótica tem hastes que passam da caixa.
    const l = (largura / corpo) * 0.97;
    let [n, x] = [1, 0];
    for (const p of palavras) {
      if (p > l) return false;
      if (x && x + espaco + p > l) {
        n++;
        x = p;
      } else x += (x ? espaco : 0) + p;
    }
    return n <= linhas && n * corpo * 0.9 <= alto;
  };
  let [a, b] = [min, max];
  if (cabe(max)) return max;
  for (let i = 0; i < 12; i++) {
    const meio = (a + b) / 2;
    if (cabe(meio)) a = meio;
    else b = meio;
  }
  return a;
}
/** Alegreya: largura média de uma letra, em corpos, com a folga das quebras. */
const LETRA = 0.46;
export const linhasDe = (texto: string, corpo: number, largura: number) => Math.ceil((texto.length * LETRA * corpo) / largura);

export function useCaber(texto: string, espaco: Espaco): number {
  useFontes();
  return caber(texto, espaco);
}

/** Título que se escreve letra a letra a partir de `inicio`. Lido de uma vez pelo leitor de tela. */
export function Letras({ texto, inicio, passo = 0.045, dura = 0.9, efeito = 'cer-letra' }: { texto: string; inicio: number; passo?: number; dura?: number; efeito?: string }) {
  let n = 0;
  return (
    <>
      <span className="so-leitor">{texto}</span>
      <span aria-hidden="true">
        {grupos(texto).map((grupo, i) => (
          <span key={i}>
            {i > 0 && ' '}
            <span className="cer-palavra">
              {grupo.map((palavra, k) => (
                <span key={k}>{k > 0 && '\u00a0'}{[...palavra].map((letra, j) => <span key={j} className={efeito} style={em(inicio + n++ * passo, dura)}>{letra}</span>)}</span>
              ))}
            </span>
          </span>
        ))}
      </span>
    </>
  );
}
