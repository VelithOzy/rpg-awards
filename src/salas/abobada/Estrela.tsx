import { memo } from 'react';
import type { Arcano } from '@/nucleo/tipos';

/** Rosa de oito pontas, facetada como nas cartas náuticas: metade de cada ponta na luz, metade na sombra. */
const pt = (r: number, g: number) => `${(50 + r * Math.sin((g * Math.PI) / 180)).toFixed(2)} ${(50 - r * Math.cos((g * Math.PI) / 180)).toFixed(2)}`;
const PONTAS = [0, 90, 180, 270].map((g) => ({ g, r: 47 })).concat([45, 135, 225, 315].map((g) => ({ g, r: 25 })));
const faceta = (lado: 1 | -1) => (p: { g: number; r: number }) => `M50 50L${pt(p.r, p.g)}L${pt(10.5, p.g + 22.5 * lado)}Z`;
const CLARAS = PONTAS.map(faceta(1)).join('');
const ESCURAS = PONTAS.map(faceta(-1)).join('');
const CONTORNO = `M${Array.from({ length: 16 }, (_, i) => (i % 2 ? pt(10.5, i * 22.5) : pt(i % 4 ? 25 : 47, i * 22.5))).join('L')}Z`;
const PEQUENA = 'M50 4L58 42L96 50L58 58L50 96L42 58L4 50L42 42Z';

interface EstrelaProps {
  arcano: Arcano;
  acesa: boolean;
  /** Indicações minhas aqui: as companheiras em volta. */
  quantas: number;
  nascendo: boolean;
  /** Convite discreto: a próxima da votação. */
  chama: boolean;
}

export const DesenhoDaEstrela = memo(function DesenhoDaEstrela({ arcano, acesa, quantas, nascendo, chama }: EstrelaProps) {
  const companheiras = acesa ? Math.min(6, quantas - 1) : 0;
  return (
    <span className="abobada-astro" data-nascendo={nascendo || undefined} aria-hidden="true">
      {chama && <span className="abobada-farol" />}
      <span className="abobada-halo" />
      <span className="abobada-canto" />
      <svg viewBox="0 0 100 100" className="abobada-rosa">
        <path className="abobada-contorno" d={CONTORNO} />
        <path className="abobada-clara" d={CLARAS} />
        <path className="abobada-escura" d={ESCURAS} />
        <circle className="abobada-miolo" cx="50" cy="50" r="4" />
      </svg>
      {companheiras > 0 && (
        <span className="abobada-orbita">
          {Array.from({ length: companheiras }, (_, i) => (
            <svg key={i} viewBox="0 0 100 100" style={{ '--a': `${(arcano.numero * 47 + i * 137.5) % 360}deg`, '--d': 1 + ((i * 0.37) % 0.5) } as React.CSSProperties}><path d={PEQUENA} /></svg>
          ))}
        </span>
      )}
    </span>
  );
});
