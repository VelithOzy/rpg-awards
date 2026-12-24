import { useEffect, useRef, useState } from 'react';
import { Carta } from '@/carta';
import type { Arcano } from '@/nucleo/tipos';
import { Botao } from '@/ui';

const SEGUNDOS = 6;

/** Avança sozinho, à vista, e qualquer "ficar" cancela. */
export function ASeguir({ arcano, faltam, aoIr, aoFicar }: { arcano: Arcano; faltam: number; aoIr: () => void; aoFicar: () => void }) {
  const [resta, setResta] = useState(SEGUNDOS);
  const ir = useRef(aoIr);
  ir.current = aoIr;
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => botao.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (resta <= 0) return ir.current();
    // Aba escondida não viaja sozinha.
    const t = setTimeout(() => setResta((r) => (document.hidden ? r : r - 1)), 1000);
    return () => clearTimeout(t);
  }, [resta]);
  return (
    <div className="a-seguir"
      // Quem selou segurando Enter ainda está com a tecla apertada quando este botão recebe o foco.
      onKeyDownCapture={(e) => e.repeat && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation())}>
      <Carta arcano={arcano} largura="3.25rem" sizes="110px" plana rotulo="" />
      <div>
        <p>{faltam === 1 ? 'A seguir, a última' : `A seguir, faltam ${faltam}`}</p>
        <strong data-longo={arcano.titulo.length > 26 || undefined}>{arcano.titulo}</strong>
      </div>
      <div className="a-seguir-botoes">
        <Botao ref={botao} variante="principal" onClick={aoIr}>Ir agora <span className="a-seguir-n" aria-hidden="true">{resta}</span></Botao>
        <Botao onClick={aoFicar}>Ficar aqui</Botao>
      </div>
      <span className="a-seguir-tempo" aria-hidden="true" style={{ animationDuration: `${SEGUNDOS}s` }} />
    </div>
  );
}
