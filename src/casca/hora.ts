import { armazemDemo } from '@/nucleo/armazem';
import type { Hora } from '@/nucleo/tipos';

/** Também lida por um script no index.html, antes da primeira pintura. */
const CHAVE = 'rpga:hora';
export function lembrarHora(h: Hora) {
  if (armazemDemo()) return;
  try {
    localStorage.setItem(CHAVE, h);
  } catch {
    // Sem armazenamento, a próxima visita só começa na véspera.
  }
}
