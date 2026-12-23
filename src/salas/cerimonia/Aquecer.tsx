import { useEffect, useState } from 'react';
import { Carta } from '@/carta';
import type { Arcano } from '@/nucleo/tipos';
import { larguraBase } from './poses';
import { usePalcoVivo } from './tempo';

const ESPERA = 1500;
const DURA = 5000;
/** Uma vez por página basta: depois disso o navegador já tem os efeitos prontos. */
let pronto = false;

/**
 * Na primeira vez que o navegador pinta ouro, máscara e carta apagada, a placa de vídeo prepara cada efeito
 * e a tela para por até um segundo. Aqui isso acontece cedo, quase invisível, e não quando a carta vira.
 * Precisa ficar dentro da tela: escondido ou fora dela, o navegador não pinta nada.
 */
export function Aquecer({ arcano }: { arcano: Arcano }) {
  const medidas = usePalcoVivo();
  const [vez, setVez] = useState(0);
  useEffect(() => {
    if (pronto) return;
    const ts = [setTimeout(() => setVez(1), ESPERA), setTimeout(() => { pronto = true; setVez(2); }, ESPERA + DURA)];
    return () => ts.forEach(clearTimeout);
  }, []);
  if (vez !== 1) return null;
  const c = larguraBase(medidas);
  const carta = (extra: { vencedora?: boolean; apagada?: boolean; virada?: boolean }) => (
    <div className="cer-mesa-carta" style={{ width: c, opacity: 0.5 }}><Carta arcano={arcano} indicado={{ nome: arcano.nome, origem: arcano.titulo }} largura={`${c}px`} sizes="1px" comSom={false} {...extra} /></div>
  );
  return (
    <div className="cer-aquecer" aria-hidden="true">
      {carta({ vencedora: true })}{carta({ apagada: true })}{carta({ virada: true, apagada: true })}
      <h2><span className="cer-letra-ouro">A</span></h2>
      <i className="cer-clarao" style={{ animationDuration: '2s' }} />
    </div>
  );
}
