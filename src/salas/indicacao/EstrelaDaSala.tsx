import { useEffect, useRef } from 'react';
import type { Arcano } from '@/nucleo/tipos';
import { useMovimentoReduzido } from '@/ui';
import './estrela.css';

/** A mesma rosa de oito pontas do mapa. */
const pt = (r: number, g: number) => `${(50 + r * Math.sin((g * Math.PI) / 180)).toFixed(2)} ${(50 - r * Math.cos((g * Math.PI) / 180)).toFixed(2)}`;
const PONTAS = [0, 90, 180, 270].map((g) => ({ g, r: 47 })).concat([45, 135, 225, 315].map((g) => ({ g, r: 25 })));
const faceta = (lado: 1 | -1) => PONTAS.map((p) => `M50 50L${pt(p.r, p.g)}L${pt(10.5, p.g + 22.5 * lado)}Z`).join('');
const CLARAS = faceta(1);
const ESCURAS = faceta(-1);
const CONTORNO = `M${Array.from({ length: 16 }, (_, i) => (i % 2 ? pt(10.5, i * 22.5) : pt(i % 4 ? 25 : 47, i * 22.5))).join('L')}Z`;
const PEQUENA = 'M50 4L58 42L96 50L58 58L50 96L42 58L4 50L42 42Z';

interface Props {
  arcano: Pick<Arcano, 'tintas' | 'numero'>;
  /** 0 apagada; acima de 1, companheiras em volta. */
  quantas: number;
  /** Mudou, brilhou. */
  pulso?: number;
  className?: string;
  ref?: React.Ref<HTMLSpanElement>;
}

export function EstrelaDaSala({ arcano, quantas, pulso = 0, className, ref }: Props) {
  const reduzido = useMovimentoReduzido();
  const rosa = useRef<SVGSVGElement>(null);
  const halo = useRef<HTMLSpanElement>(null);
  const primeiro = useRef(pulso);
  useEffect(() => {
    if (pulso === primeiro.current || reduzido) return;
    rosa.current?.animate([{ scale: 1, rotate: '0deg' }, { scale: 2.1, rotate: '60deg', offset: 0.3 }, { scale: 1, rotate: '90deg' }], { duration: 1000, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' });
    halo.current?.animate([{ transform: 'scale(0.4)', opacity: 1 }, { transform: 'scale(2.2)', opacity: 1, offset: 0.3 }, { transform: 'scale(1)', opacity: 0.8 }], { duration: 1300, easing: 'ease-out' });
  }, [pulso, reduzido]);
  const companheiras = Math.max(0, Math.min(7, quantas - 1));
  return (
    <span ref={ref} className={['estrela-sala', className].filter(Boolean).join(' ')} data-acesa={quantas > 0 || undefined} aria-hidden="true"
      style={{ '--papel': arcano.tintas.papel, '--tinta': arcano.tintas.tinta, '--n': Math.min(7, quantas) } as React.CSSProperties}>
      <span ref={halo} className="estrela-sala-halo" />
      <svg ref={rosa} viewBox="0 0 100 100" className="estrela-sala-rosa">
        <path className="estrela-sala-contorno" d={CONTORNO} />
        <path className="estrela-sala-clara" d={CLARAS} />
        <path className="estrela-sala-escura" d={ESCURAS} />
      </svg>
      {companheiras > 0 && (
        <span className="estrela-sala-orbita">
          {Array.from({ length: companheiras }, (_, i) => (
            <svg key={i} viewBox="0 0 100 100" style={{ '--a': `${(arcano.numero * 47 + i * 137.5) % 360}deg`, '--d': 1 + ((i * 0.37) % 0.4) } as React.CSSProperties}><path d={PEQUENA} /></svg>
          ))}
        </span>
      )}
    </span>
  );
}
