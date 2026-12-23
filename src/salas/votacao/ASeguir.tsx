import { useEffect, useRef, useState } from 'react';
import { Carta } from '@/carta';
import type { Arcano } from '@/nucleo/tipos';
import { Botao } from '@/ui';

const SEGUNDOS = 6;

/** Avança sozinho, à vista, e qualquer "ficar" cancela. */
export function ASeguir({ arcano, faltam, conta, aoIr, aoFicar }: { arcano: Arcano; faltam: number; conta: boolean; aoIr: () => void; aoFicar: () => void }) {
  const [resta, setResta] = useState(SEGUNDOS);
  const ir = useRef(aoIr);
  ir.current = aoIr;
  const botao = useRef<HTMLButtonElement>(null);
  useEffect(() => botao.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!conta) return;
    if (resta <= 0) return ir.current();
    // Aba escondida não viaja sozinha.
    const t = setTimeout(() => setResta((r) => (document.hidden ? r : r - 1)), 1000);
    return () => clearTimeout(t);
  }, [conta, resta]);
  return (
    <div className="a-seguir" data-conta={conta || undefined}
      // Quem selou segurando Enter ainda está com a tecla apertada quando este botão recebe o foco.
      onKeyDownCapture={(e) => e.repeat && (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation())}>
      <Carta arcano={arcano} largura="3.75rem" sizes="120px" rotulo="" />
      <div>
        <p>{conta ? 'A seguir' : 'Próxima sem voto'}</p>
        <strong>{arcano.titulo}</strong>
        <p>{faltam === 1 ? 'É a última que falta.' : `Faltam ${faltam}.`}</p>
      </div>
      <div className="a-seguir-botoes">
        <Botao ref={botao} variante="principal" onClick={aoIr}>{conta ? <>Ir agora <span className="a-seguir-n" aria-hidden="true">{resta}</span></> : 'Ir para lá'}</Botao>
        {conta && <Botao onClick={aoFicar}>Ficar aqui</Botao>}
      </div>
      {conta && <span className="a-seguir-tempo" aria-hidden="true" style={{ animationDuration: `${SEGUNDOS}s` }} />}
    </div>
  );
}
