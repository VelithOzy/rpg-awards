import { useEffect } from 'react';
import { api } from '@/nucleo/api';
import { armazem } from '@/nucleo/armazem';
import { useConfig, usePalco } from '@/nucleo/dados';
import { avisar } from '@/ui';

const MIN = 60_000;
/** Faltando 5 minutos para o fim marcado, ganha mais 15. */
export const novoFim = (fecha: number, agora: number) => (fecha - agora > 5 * MIN ? null : Math.max(fecha, agora) + 15 * MIN);

/** Cerimônia que atrasa não pode ser cortada pelo relógio: enquanto o show não chega aos créditos, o fim anda. */
export function useProlongarCerimonia() {
  const { fase, agenda } = useConfig();
  const cena = usePalco().valor?.cena.tipo;
  const fecha = agenda?.cerimoniaFecha;
  const noAr = fase === 'cerimonia' && !!cena && cena !== 'final' && !!fecha;
  useEffect(() => {
    if (!noAr) return;
    const t = setTimeout(() => {
      const fim = novoFim(fecha, armazem().agora());
      if (fim) void api.salvarAgenda({ ...agenda, cerimoniaFecha: fim }).then(
        () => avisar({ tipo: 'info', chave: 'prolongar', texto: 'A cerimônia ainda está no ar: o fim dela passou para 15 minutos depois.' }),
        (e: unknown) => console.warn('Fim da cerimônia não prolongado:', e),
      );
    }, Math.max(0, fecha - armazem().agora() - 5 * MIN) + 50);
    return () => clearTimeout(t);
  }, [noAr, fecha, agenda]);
}
