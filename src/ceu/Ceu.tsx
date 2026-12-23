import './ceu.css';
import { useEffect, useRef } from 'react';
import { useHora } from '@/nucleo/dados';
import type { Hora } from '@/nucleo/tipos';
import { useMovimentoReduzido } from '@/ui/useMovimentoReduzido';
import { ceu, type EfeitoCeu, useCeu } from './contrato';

interface Palco {
  definirHora(h: Hora): void;
  parar(): void;
}

/** Espera a primeira tela aparecer antes de baixar o motor. */
function quandoSobrar(f: () => void): () => void {
  if ('requestIdleCallback' in window) {
    const id = requestIdleCallback(f, { timeout: 900 });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(f, 250);
  return () => clearTimeout(id);
}

/** O cenário do site inteiro. Fica montado uma vez, em App.tsx; as telas falam com ele por `useCeu` e `ceu`. */
export function Ceu() {
  const daFase = useHora();
  const forcada = useCeu((s) => s.horaForcada);
  const hora = forcada ?? daFase;
  const reduzido = useMovimentoReduzido();
  const horaAgora = useRef(hora);
  const palco = useRef<Palco | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const particulas = useRef<HTMLDivElement>(null);

  useEffect(() => {
    horaAgora.current = hora;
    palco.current?.definirHora(hora);
  }, [hora]);

  useEffect(() => {
    let vivo = true;
    // Efeitos pedidos antes de o motor chegar não se perdem.
    const espera: { e: EfeitoCeu; em: number }[] = [];
    const pararEspera = ceu.aoEfeito((e) => espera.push({ e, em: performance.now() }));
    const desistir = quandoSobrar(() => {
      void import('./palco').then(({ montarPalco }) => {
        if (!vivo || !caixa.current || !particulas.current) return;
        pararEspera();
        palco.current = montarPalco(caixa.current, particulas.current, horaAgora.current, reduzido);
        const agora = performance.now();
        espera.filter(({ em }) => agora - em < 2000).forEach(({ e }) => ceu.efeito(e));
      });
    });
    return () => {
      vivo = false;
      desistir();
      pararEspera();
      palco.current?.parar();
      palco.current = null;
    };
  }, [reduzido]);

  return (
    <>
      <div ref={caixa} className="ceu" aria-hidden="true" />
      <div ref={particulas} className="ceu-particulas" aria-hidden="true" hidden />
    </>
  );
}
