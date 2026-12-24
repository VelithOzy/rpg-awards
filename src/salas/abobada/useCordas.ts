import { type RefObject, useEffect, useRef, useState } from 'react';
import { ceu, paraMundo } from '@/ceu/contrato';
import type { Ponto } from './desenho';

interface Ouvinte {
  /** O ponteiro foi de um ponto do mundo a outro, a `px` por segundo. `manso`: era um arrasto do mapa. */
  dedilhar(de: Ponto, ate: Ponto, px: number, manso: boolean): void;
  /** O dedo que toca está neste ponto da tela. Nulo quando saiu. */
  passar(tela: Ponto | null): void;
}

/** Dedo parado este tanto, em ms, e o mapa vira instrumento: dali em diante ele toca em vez de arrastar. */
const TOQUE_LONGO = 260;
/** O mesmo limite que faz de um toque um arrasto. */
const TREMIDA = 9;
/** Sem notícia do ponteiro por este tempo, em ms, o gesto recomeça: o céu pode ter andado sob ele. */
const PAUSA = 110;
/** Px por segundo abaixo disto é a mão passando, não dedilhando. */
const DEVAGAR = 60;
/** Cada corda descansa este tanto, em ms, antes de soar de novo. */
const DESCANSO = 130;

/**
 * Transforma o passeio do ponteiro em dedilhado. O mouse toca solto. O dedo, que também arrasta o mapa,
 * toca de verdade depois de um toque longo; no arrasto comum só soa a corda que escapar por baixo dele.
 */
export function useCordas(caixa: RefObject<HTMLElement | null>, ouvinte: Ouvinte) {
  const op = useRef(ouvinte);
  op.current = ouvinte;
  const [estado] = useState(() => {
    const onde = { x: -1, y: -1 };
    const soou = new Map<number, number>();
    return {
      onde,
      /** O ponteiro andou mesmo, ou foi a estrela que chegou até ele? */
      mexeu: (e: { clientX: number; clientY: number }) => e.clientX !== onde.x || e.clientY !== onde.y,
      livre(i: number, agora: number) {
        if (agora - (soou.get(i) ?? -DESCANSO) < DESCANSO) return false;
        soou.set(i, agora);
        return true;
      },
    };
  });

  useEffect(() => {
    const palco = caixa.current?.closest<HTMLElement>('.abobada');
    if (!palco) return;
    let antes: { p: Ponto; x: number; y: number; t: number } | null = null;
    let espera: ReturnType<typeof setTimeout> | undefined;
    let tocando: number | null = null;
    let inicio = { x: 0, y: 0 };
    let engolir = false;

    const parar = () => {
      clearTimeout(espera);
      if (tocando != null) op.current.passar(null);
      tocando = null;
      antes = null;
    };
    const descer = (e: PointerEvent) => {
      parar();
      engolir = false;
      if (e.pointerType === 'mouse' || !e.isPrimary || (e.target as Element).closest('[data-sem-arrasto], .abobada-painel, .abobada-lente')) return;
      const { clientX: x, clientY: y, pointerId } = e;
      inicio = { x, y };
      espera = setTimeout(() => {
        tocando = pointerId;
        // Para o arrasto do mapa, este dedo foi embora.
        palco.dispatchEvent(new PointerEvent('pointercancel', { pointerId }));
        op.current.passar({ x, y });
      }, TOQUE_LONGO);
    };
    const mover = (e: PointerEvent) => {
      const { clientX: x, clientY: y, timeStamp: t } = e;
      const mouse = e.pointerType === 'mouse';
      const passeia = tocando === e.pointerId;
      if (!mouse && !passeia && Math.hypot(x - inicio.x, y - inicio.y) > TREMIDA) clearTimeout(espera);
      estado.onde.x = x;
      estado.onde.y = y;
      const arrasta = palco.dataset.arrastando != null;
      if (mouse ? e.buttons || (e.target as Element).closest?.('.abobada-painel, .abobada-lente') : !passeia && !arrasta) return void (antes = null);
      const p = paraMundo(ceu.cameraAtual(), ceu.viewport(), { x, y });
      if (antes && t - antes.t < PAUSA) {
        const px = (Math.hypot(x - antes.x, y - antes.y) / Math.max(4, t - antes.t)) * 1000;
        if (px > DEVAGAR) op.current.dedilhar(antes.p, p, px, !mouse && !passeia);
      }
      antes = { p, x, y, t };
      if (!passeia) return;
      if (Math.hypot(x - inicio.x, y - inicio.y) > TREMIDA) engolir = true;
      op.current.passar({ x, y });
    };
    const subir = (e: PointerEvent) => {
      // O cancelamento que nós mesmos mandamos não conta.
      if (e.isTrusted) parar();
    };
    /** Quem tocou o mapa inteiro não quis entrar na estrela em que parou. */
    const clicar = (e: MouseEvent) => {
      if (!engolir) return;
      engolir = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const semMenu = (e: Event) => tocando != null && e.preventDefault();

    palco.addEventListener('pointerdown', descer);
    palco.addEventListener('pointermove', mover);
    palco.addEventListener('pointerup', subir);
    palco.addEventListener('pointercancel', subir);
    palco.addEventListener('contextmenu', semMenu);
    palco.addEventListener('click', clicar, true);
    return () => {
      parar();
      palco.removeEventListener('pointerdown', descer);
      palco.removeEventListener('pointermove', mover);
      palco.removeEventListener('pointerup', subir);
      palco.removeEventListener('pointercancel', subir);
      palco.removeEventListener('contextmenu', semMenu);
      palco.removeEventListener('click', clicar, true);
    };
  }, [caixa, estado]);
  return estado;
}
