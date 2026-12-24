import { useEffect } from 'react';

/** Ninguém toca na tela enquanto assiste, e o celular apagaria no meio. O sistema solta a trava ao trocar de aba; na volta, pede de novo. */
export function useTelaAcesa(ligada: boolean) {
  useEffect(() => {
    if (!ligada || !('wakeLock' in navigator)) return;
    let trava: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((t) => (vivo ? (trava = t) : void t.release()), () => {});
    };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', pedir);
      void trava?.release();
    };
  }, [ligada]);
}
