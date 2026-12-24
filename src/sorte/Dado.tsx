import { useEffect, useState } from 'react';
import { som } from '@/som';
import { useMovimentoReduzido } from '@/ui';

/** Quando cada face aparece enquanto o dado rola, em ms: depressa no começo, custando no fim. */
const TOMBOS = [0, 70, 140, 215, 300, 395, 505, 640, 800, 1000];
const ROLA = 1260;

/** Um d20 visto de frente. Rola uma vez, para no número e avisa. */
export function Dado({ numero, rolar, aoParar }: { numero: number; rolar: boolean; aoParar?: () => void }) {
  const reduzido = useMovimentoReduzido();
  const [face, setFace] = useState<number | null>(rolar ? null : numero);
  const parado = face === numero;
  useEffect(() => {
    if (!rolar) return setFace(numero);
    const parar = () => {
      setFace(numero);
      if (numero === 1) som.tocar('erro');
      else som.tocar('acender', { grau: Math.round(numero / 2.5), volume: 0.5 + numero / 40 });
      aoParar?.();
    };
    if (reduzido) return parar();
    // Os números do caminho nunca são o da chegada: ele só aparece quando o dado para.
    const ts = TOMBOS.map((em, i) => setTimeout(() => {
      setFace(1 + ((numero + 6 + i * 7) % 20) || 20);
      if (i % 2 === 0) som.tocar('toque', { volume: 0.5 - i * 0.035, lado: 0.3 - i * 0.05 });
    }, em));
    ts.push(setTimeout(parar, ROLA));
    return () => ts.forEach(clearTimeout);
    // O dado rola uma vez por montagem.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <svg className="sorte-dado" viewBox="-50 -54 100 108" data-rolando={!parado || undefined} data-numero={parado ? numero : undefined}
      role="img" aria-label={parado ? `d20: ${numero}` : 'O dado está rolando'}>
      <g>
        <path className="sorte-dado-corpo" d="M0-50L43.300-25V25L0 50L-43.300 25V-25Z" />
        <path className="sorte-dado-face" d="M0-27L25 17H-25Z" />
        <path className="sorte-dado-aresta" d="M0-50V-27M43.300-25L0-27L-43.300-25M43.300-25L25 17L43.300 25M-43.300-25L-25 17L-43.300 25M25 17L0 50L-25 17M0-27L25 17H-25Z" />
        <text y="10" textAnchor="middle">{face}</text>
      </g>
    </svg>
  );
}
