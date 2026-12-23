import { useState } from 'react';
import { arteDe } from '@/dados/arte';
import type { Arcano } from '@/nucleo/tipos';
import './selo.css';

/** A gravura do arcano como selo postal, picotado, colado na página. */
export function Selo({ arcano, vazio, tamanho = '3.5rem' }: { arcano: Pick<Arcano, 'id' | 'romano' | 'tintas'>; /** Ainda sem nada: só a marca de onde ele vai. */ vazio?: boolean; tamanho?: string }) {
  const arte = arteDe(arcano.id);
  const [pronta, setPronta] = useState(false);
  return (
    <span className="selo" data-vazio={vazio || undefined} aria-hidden="true" style={{ width: tamanho, '--papel': arcano.tintas.papel, '--tinta': arcano.tintas.tinta } as React.CSSProperties}>
      <span className="selo-gravura" style={arte ? { backgroundImage: `url("${arte.mini}")` } : undefined}>
        {arte && (
          <picture>
            <source type="image/avif" srcSet={arte.srcset('avif')} sizes="72px" />
            <img src={arte.src} srcSet={arte.srcset('webp')} sizes="72px" alt="" loading="lazy" decoding="async" draggable={false} data-pronta={pronta || undefined}
              ref={(el) => { if (el?.complete && el.naturalWidth && !pronta) setPronta(true); }} onLoad={() => setPronta(true)}
              style={{ objectPosition: arte.foco ? `${arte.foco.x * 100}% ${arte.foco.y * 100}%` : undefined }} />
          </picture>
        )}
        <span className="selo-numero">{arcano.romano}</span>
      </span>
    </span>
  );
}
