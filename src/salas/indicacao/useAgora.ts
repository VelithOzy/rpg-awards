import { useEffect, useState } from 'react';
import { agora as agoraDoServidor } from '@/casca/prazo';

const MEIO_MINUTO = 30_000;
/** Uma hora que anda devagar, de meio em meio minuto: só para os "há 5 minutos" não envelhecerem na tela. */
export function useAgora(): number {
  const [, setVez] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setVez((v) => v + 1), MEIO_MINUTO);
    return () => clearInterval(t);
  }, []);
  // Arredondada, ela é a mesma entre dois desenhos, e a lista que não mudou não se refaz.
  return Math.floor(agoraDoServidor() / MEIO_MINUTO) * MEIO_MINUTO;
}
