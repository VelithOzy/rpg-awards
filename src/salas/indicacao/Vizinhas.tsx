import { useEffect } from 'react';
import { Carta } from '@/carta';
import { useViagem } from '@/casca/viagem';
import type { Arcano } from '@/nucleo/tipos';
import { som } from '@/som';
import { Icone } from '@/ui';
import { atalhoLivre } from './util';
import './vizinhas.css';

/** As estrelas ao lado no corpo do dragão. */
export function Vizinhas({ arcanoId, setas = false }: { arcanoId: string; /** Setas do teclado viajam. */ setas?: boolean }) {
  const { vizinhas, irPara, acesas } = useViagem();
  const { anterior, seguinte } = vizinhas(arcanoId);
  useEffect(() => {
    if (!setas) return;
    const tecla = (e: KeyboardEvent) => {
      const para = e.key === 'ArrowLeft' ? anterior : e.key === 'ArrowRight' ? seguinte : null;
      if (!para || !atalhoLivre(e)) return;
      e.preventDefault();
      irPara(para.id);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [setas, anterior, seguinte, irPara]);
  const porta = (a: Arcano | null, lado: 'e' | 'd') =>
    a ? (
      <button key={a.id} type="button" className="vizinha" data-lado={lado} data-acesa={acesas.has(a.id) || undefined} aria-label={`${lado === 'e' ? 'Estrela anterior' : 'Próxima estrela'}: ${a.titulo}`}
        onPointerEnter={(e) => e.pointerType === 'mouse' && som.tocar('passar', { grau: a.lugar })} onClick={() => irPara(a.id)}>
        <Icone nome={lado === 'e' ? 'esquerda' : 'direita'} />
        <Carta arcano={a} largura="2.75rem" sizes="90px" plana rotulo="" />
        <span className="vizinha-nome">{a.titulo}</span>
      </button>
    ) : <span key={lado} />;
  return <nav className="vizinhas" aria-label="Estrelas vizinhas">{porta(anterior, 'e')}{porta(seguinte, 'd')}</nav>;
}
