import { useLayoutEffect, useRef, useState } from 'react';
import type { Palco as EstadoDoPalco, Revelado } from '@/nucleo/tipos';
import { Palco } from '@/salas/cerimonia/Palco';

const [W, H] = [1920, 1080];

/** O palco de verdade, em tamanho de TV, reduzido. Não toca o som nem o céu da página. */
export function Miniatura({ palco, revelados }: { palco: EstadoDoPalco | null; revelados: Record<string, Revelado> }) {
  const moldura = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0);
  useLayoutEffect(() => {
    const el = moldura.current!;
    const medir = () => setEscala(el.clientWidth / W);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return (
    <div ref={moldura} className="dir-mini" data-hora="aurora" role="img" aria-label="O que os jogadores veem agora">
      <div inert style={{ width: W, height: H, transform: `scale(${escala})` }}>
        <Palco palco={palco} revelados={revelados} aoVivo={false} telao />
      </div>
    </div>
  );
}
