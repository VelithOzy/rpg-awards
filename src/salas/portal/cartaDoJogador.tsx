import { useEffect, useRef, useState } from 'react';
import type { ArcanoDaCarta } from '@/carta';
import { Icone, Sigilo } from '@/ui';

/** papel, tinta, realce: as cores de cada sigilo, afinadas para impressão em carta. */
const TINTAS: [string, string, string][] = [
  ['#c3cdf6', '#1a2057', '#f2c14e'], ['#ffcf6b', '#7d2a12', '#fff0c4'], ['#cfdde0', '#1f3542', '#e2574c'], ['#f4b7a8', '#4d1233', '#f2c14e'],
  ['#a9d9b8', '#123f38', '#f0a63c'], ['#f2d486', '#4d2f0c', '#c8434a'], ['#c5bbe0', '#231a2f', '#e2574c'], ['#d2e08a', '#2b4413', '#c8434a'],
  ['#f0bd98', '#5f1a1c', '#ffd45c'], ['#a8d6f2', '#123c5a', '#f2c14e'], ['#ffb867', '#6d1d17', '#ffe08a'], ['#d6c0f5', '#2e1b5c', '#f7c873'],
];
export const TINTAS_DO_MESTRE = { papel: '#f3dfa2', tinta: '#3a1430', realce: '#c8434a' };

/** O baralho tem 22 arcanos, de 0 a XXI. Cada jogador é a carta seguinte: o arcano XXII. */
export function arcanoDoJogador(nome: string, sigilo: number | 'mestre', nobreza = 'RPG Awards 2027'): ArcanoDaCarta {
  const t = TINTAS[(sigilo === 'mestre' ? 0 : sigilo) % TINTAS.length]!;
  return {
    id: 'jogador', numero: 22, romano: 'XXII', nome, titulo: nobreza,
    tintas: sigilo === 'mestre' ? TINTAS_DO_MESTRE : { papel: t[0], tinta: t[1], realce: t[2] },
  };
}

const polar = (r: number, g: number) => `${(350 + r * Math.cos(g)).toFixed(1)} ${(520 + r * Math.sin(g)).toFixed(1)}`;
/** Raios de buril em volta do sigilo: linhas que engrossam para fora, como nas gravuras do baralho. */
const RAIOS = Array.from({ length: 120 }, (_, i) => {
  const g = (i / 120) * Math.PI * 2;
  const curto = i % 2 === 1;
  const w = curto ? 0.007 : 0.0115;
  return `M${polar(curto ? 330 : 262, g)}L${polar(900, g - w)}L${polar(900, g + w)}Z`;
}).join('');

function comporImagem(medalha: string, icone: boolean): string {
  const miolo = icone
    ? `<circle cx="350" cy="520" r="205" fill="#111"/><g transform="translate(206 368) scale(12)" fill="none" stroke="#fff" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round">${medalha}</g>`
    : medalha;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 936" width="700" height="936"><rect width="700" height="936" fill="#fff"/><path d="${RAIOS}" fill="#222"/><circle cx="350" cy="520" r="238" fill="#fff"/><circle cx="350" cy="520" r="236" fill="none" stroke="#222" stroke-width="5"/>${miolo}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const prontas = new Map<number | 'mestre', string>();

/**
 * O sigilo como gravura de carta. A carta imprime imagens em duas tintas, então o desenho
 * colorido do kit vira tinta e papel sem precisar de outra arte.
 */
export function useGravuraDoSigilo(sigilo: number | 'mestre'): { imagem: string | null; molde: React.ReactNode } {
  const molde = useRef<HTMLSpanElement>(null);
  const [imagem, setImagem] = useState<string | null>(prontas.get(sigilo) ?? null);
  useEffect(() => {
    let pronta = prontas.get(sigilo);
    if (!pronta) {
      const svg = molde.current?.querySelector('svg');
      if (!svg) return;
      if (sigilo === 'mestre') pronta = comporImagem(svg.innerHTML, true);
      else {
        const copia = svg.cloneNode(true) as SVGElement;
        for (const [k, v] of Object.entries({ x: 140, y: 310, width: 420, height: 420 })) copia.setAttribute(k, String(v));
        copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        pronta = comporImagem(copia.outerHTML, false);
      }
      prontas.set(sigilo, pronta);
    }
    setImagem(pronta);
  }, [sigilo]);
  return {
    imagem,
    molde: <span ref={molde} hidden>{sigilo === 'mestre' ? <Icone nome="coroa" /> : <Sigilo indice={sigilo} />}</span>,
  };
}
