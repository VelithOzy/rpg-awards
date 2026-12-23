/** Avisa o site quando uma data da agenda chega. Um relógio só para todas as telas. */
import { useSyncExternalStore } from 'react';
import { faseEm, proximaVirada } from './agenda';
import { armazem, type Cancelar } from './armazem';
import type { Agenda, Fase } from './tipos';

let agenda: Agenda | undefined;
let fase: Fase | undefined;
let viradas = 0;
let relogio: ReturnType<typeof setTimeout> | undefined;
let ligado = false;
const ouvintes = new Set<() => void>();

/** O acerto com o servidor chega depois da página, e aba escondida atrasa timers: confere de vez em quando. */
const CONFERIR = 20_000;

function conferir() {
  clearTimeout(relogio);
  const agora = armazem().agora();
  const nova = faseEm(agenda, agora);
  const falta = (proximaVirada(agenda, agora)?.em ?? Infinity) - agora;
  // Uma folga para o relógio do servidor já ter virado quando as leituras voltarem a tentar.
  relogio = setTimeout(conferir, Math.min(CONFERIR, falta + 200));
  if (nova === fase) return;
  fase = nova;
  viradas++;
  ouvintes.forEach((o) => o());
}

export function seguirAgenda(a: Agenda | undefined) {
  agenda = a;
  if (!ligado) {
    ligado = true;
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && conferir());
  }
  conferir();
}
export function aoVirar(o: () => void): Cancelar {
  ouvintes.add(o);
  return () => void ouvintes.delete(o);
}
/** Muda cada vez que a noite troca de fase. */
export const useVirada = () => useSyncExternalStore(aoVirar, () => viradas, () => viradas);
