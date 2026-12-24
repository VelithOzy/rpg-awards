import { memo, useRef } from 'react';
import { useRespirar } from '@/ui/respirar';

/** Rosa de oito pontas, facetada como nas cartas náuticas: metade de cada ponta na luz, metade na sombra. */
const pt = (r: number, g: number) => `${(50 + r * Math.sin((g * Math.PI) / 180)).toFixed(2)} ${(50 - r * Math.cos((g * Math.PI) / 180)).toFixed(2)}`;
const PONTAS = [0, 90, 180, 270].map((g) => ({ g, r: 47 })).concat([45, 135, 225, 315].map((g) => ({ g, r: 25 })));
const faceta = (lado: 1 | -1) => (p: { g: number; r: number }) => `M50 50L${pt(p.r, p.g)}L${pt(10.5, p.g + 22.5 * lado)}Z`;
const CLARAS = PONTAS.map(faceta(1)).join('');
const ESCURAS = PONTAS.map(faceta(-1)).join('');
const CONTORNO = `M${Array.from({ length: 16 }, (_, i) => (i % 2 ? pt(10.5, i * 22.5) : pt(i % 4 ? 25 : 47, i * 22.5))).join('L')}Z`;

/** Hora do lobo: o brilho corre o corpo do dragão, como quem respira. */
const PULSO: Keyframe[] = [{ opacity: 0.62, easing: 'ease-in-out' }, { opacity: 1, scale: 1.75, offset: 0.22, easing: 'ease-in-out' }, { opacity: 0.62, offset: 0.55, easing: 'ease-in-out' }, { opacity: 0.62 }];

/** A rosa da estrela, a `i`-ésima do mapa. As luzes em volta dela são do canvas (luzes.ts). */
export const DesenhoDaEstrela = memo(function DesenhoDaEstrela({ i, nascendo, pulsa }: { i: number; nascendo: boolean; pulsa: boolean }) {
  const rosa = useRef<SVGSVGElement>(null);
  useRespirar(rosa, PULSO, 4400, pulsa, i * 200);
  return (
    <span className="abobada-tamanho" aria-hidden="true"><span className="abobada-astro" data-nascendo={nascendo || undefined}>
      <svg ref={rosa} viewBox="0 0 100 100" className="abobada-rosa">
        <path className="abobada-contorno" d={CONTORNO} />
        <path className="abobada-clara" d={CLARAS} />
        <path className="abobada-escura" d={ESCURAS} />
        <circle className="abobada-miolo" cx="50" cy="50" r="4" />
      </svg>
    </span></span>
  );
});
