import { useSyncExternalStore } from 'react';

const consulta = () => window.matchMedia('(prefers-reduced-motion: reduce)');

export function useMovimentoReduzido(): boolean {
  return useSyncExternalStore(
    (o) => {
      const m = consulta();
      m.addEventListener('change', o);
      return () => m.removeEventListener('change', o);
    },
    () => consulta().matches,
    () => false,
  );
}
