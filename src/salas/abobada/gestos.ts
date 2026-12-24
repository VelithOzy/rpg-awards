import { type RefObject, useEffect, useRef } from 'react';
import { type Camera, ceu, centroUtil, limitarCamera, paraMundo, useCeu, type Viewport } from '@/ceu/contrato';
import { movimentoReduzido } from '@/ui/movimento';

export const ZOOM = { min: 0.92, max: 3 } as const;
const FOLGA = 0.1;
/** Quanto do arrasto passa além da borda: a corda estica, mas puxa de volta. */
const ELASTICO = 0.32;

const prender = (z: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, z));
const alvo = () => useCeu.getState().camera;

/** Câmera em que o ponto `mundo` aparece no ponto `tela`, com o zoom pedido. */
function ancorar(mundo: { x: number; y: number }, tela: { x: number; y: number }, zoom: number, vp: Viewport): Camera {
  const c = centroUtil(vp);
  const longe = paraMundo({ x: 0, y: 0, zoom }, vp, tela);
  const meio = paraMundo({ x: 0, y: 0, zoom }, vp, c);
  return { x: mundo.x - (longe.x - meio.x), y: mundo.y - (longe.y - meio.y), zoom };
}
const elastica = (c: Camera, vp: Viewport): Camera => {
  const l = limitarCamera(c, vp, FOLGA);
  return { x: l.x + (c.x - l.x) * ELASTICO, y: l.y + (c.y - l.y) * ELASTICO, zoom: c.zoom };
};
function assentar() {
  const c = alvo();
  const zoom = prender(c.zoom);
  const l = limitarCamera({ ...c, zoom }, ceu.viewport(), FOLGA);
  if (Math.abs(l.x - c.x) + Math.abs(l.y - c.y) > 0.5 || zoom !== c.zoom) ceu.mirar(l.x, l.y, zoom, 'voo');
}

/** Aproxima ou afasta em torno de um ponto da tela. Sem ponto, em torno do centro. */
export function aproximar(fator: number, em?: { x: number; y: number }, passo: 'voo' | 'dedo' = 'voo') {
  const vp = ceu.viewport();
  const c = alvo();
  const tela = em ?? centroUtil(vp);
  const n = limitarCamera(ancorar(paraMundo(c, vp, tela), tela, prender(c.zoom * fator), vp), vp, FOLGA);
  ceu.mirar(n.x, n.y, n.zoom, passo);
}

interface Opcoes {
  /** Toque ou clique onde não há estrela. */
  aoToqueVazio?: () => void;
  /** A pessoa pegou o mapa. */
  aoPegar?: () => void;
}

/** Arrastar com inércia, roda, pinça e toque duplo, com limites elásticos. */
export function useGestos(ref: RefObject<HTMLElement | null>, opcoes: Opcoes) {
  const op = useRef(opcoes);
  op.current = opcoes;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dedos = new Map<number, { x: number; y: number }>();
    let mundo = { x: 0, y: 0 };
    let inicio = { x: 0, y: 0 };
    let arrastando = false;
    let engolir = false;
    let pinca: { dist: number; zoom: number } | null = null;
    let rastro: { x: number; y: number; t: number }[] = [];
    let inercia = 0;
    let assento: ReturnType<typeof setTimeout>;
    let toqueAnterior = { t: 0, x: 0, y: 0 };

    const parar = () => cancelAnimationFrame(inercia);
    const meio = () => {
      const ps = [...dedos.values()];
      return { x: ps.reduce((s, p) => s + p.x, 0) / ps.length, y: ps.reduce((s, p) => s + p.y, 0) / ps.length };
    };
    const distancia = () => {
      const [a, b] = [...dedos.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1;
    };
    /** O que está sob os dedos agora passa a ser a referência. */
    const agarrar = () => {
      mundo = paraMundo(ceu.cameraAtual(), ceu.viewport(), meio());
      pinca = dedos.size > 1 ? { dist: distancia(), zoom: ceu.cameraAtual().zoom } : null;
      rastro = [];
    };

    const descer = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as Element).closest('[data-sem-arrasto]')) return;
      parar();
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (dedos.size === 1) {
        inicio = { x: e.clientX, y: e.clientY };
        arrastando = false;
        engolir = false;
      } else arrastando = true;
      agarrar();
    };
    const mover = (e: PointerEvent) => {
      const d = dedos.get(e.pointerId);
      if (!d) return;
      d.x = e.clientX;
      d.y = e.clientY;
      if (!arrastando) {
        if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < (e.pointerType === 'mouse' ? 4 : 9)) return;
        arrastando = true;
        agarrar();
        op.current.aoPegar?.();
      }
      // A captura só começa com o arrasto; antes, um clique na estrela ainda é um clique.
      if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      el.dataset.arrastando = '';
      engolir = true;
      const vp = ceu.viewport();
      const m = meio();
      let zoom = alvo().zoom;
      if (pinca && dedos.size > 1) {
        const bruto = (pinca.zoom * distancia()) / pinca.dist;
        const preso = prender(bruto);
        zoom = preso * (bruto / preso) ** 0.3;
      }
      const c = elastica(ancorar(mundo, m, zoom, vp), vp);
      ceu.mirar(c.x, c.y, c.zoom, 'dedo');
      rastro.push({ ...m, t: e.timeStamp });
      while (rastro.length > 2 && e.timeStamp - rastro[0]!.t > 90) rastro.shift();
    };
    const subir = (e: PointerEvent) => {
      if (!dedos.delete(e.pointerId)) return;
      if (dedos.size) return agarrar();
      delete el.dataset.arrastando;
      if (!arrastando) {
        if (e.type !== 'pointerup' || (e.target as Element).closest('button, a, input')) return;
        const duplo = e.timeStamp - toqueAnterior.t < 320 && Math.hypot(e.clientX - toqueAnterior.x, e.clientY - toqueAnterior.y) < 30;
        toqueAnterior = { t: duplo ? 0 : e.timeStamp, x: e.clientX, y: e.clientY };
        if (duplo) aproximar(1.7, { x: e.clientX, y: e.clientY });
        else op.current.aoToqueVazio?.();
        return;
      }
      const [a, b] = [rastro[0], rastro.at(-1)];
      const dt = a && b ? (b.t - a.t) / 1000 : 0;
      const parado = !b || e.timeStamp - b.t > 60;
      if (!a || !b || dt < 0.012 || pinca || parado || movimentoReduzido()) return assentar();
      let v = { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
      let antes = performance.now();
      const deslizar = (agora: number) => {
        const passo = Math.min(0.04, (agora - antes) / 1000);
        antes = agora;
        const vp = ceu.viewport();
        const c = alvo();
        const origem = paraMundo(c, vp, { x: 0, y: 0 });
        const longe = paraMundo(c, vp, { x: v.x * passo, y: v.y * passo });
        const n = { x: c.x - (longe.x - origem.x), y: c.y - (longe.y - origem.y), zoom: c.zoom };
        const l = limitarCamera(n, vp, FOLGA);
        const fora = l.x !== n.x || l.y !== n.y;
        const atrito = Math.exp(-passo * (fora ? 14 : 3.6));
        v = { x: v.x * atrito, y: v.y * atrito };
        ceu.mirar(n.x, n.y, n.zoom, 'dedo');
        if (Math.hypot(v.x, v.y) > 22) inercia = requestAnimationFrame(deslizar);
        else assentar();
      };
      inercia = requestAnimationFrame(deslizar);
    };
    /** Soltar um arrasto em cima de uma estrela não entra nela. */
    const clicar = (e: MouseEvent) => {
      if (!engolir) return;
      engolir = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const rolar = (e: WheelEvent) => {
      if ((e.target as Element).closest('[data-sem-arrasto]')) return;
      e.preventDefault();
      parar();
      const px = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1);
      const fator = Math.exp(-Math.max(-240, Math.min(240, px)) * (e.ctrlKey ? 0.011 : 0.0019));
      aproximar(fator, { x: e.clientX, y: e.clientY }, 'dedo');
      clearTimeout(assento);
      assento = setTimeout(assentar, 160);
    };

    el.addEventListener('pointerdown', descer);
    el.addEventListener('pointermove', mover);
    el.addEventListener('pointerup', subir);
    el.addEventListener('pointercancel', subir);
    el.addEventListener('click', clicar, true);
    el.addEventListener('wheel', rolar, { passive: false });
    return () => {
      parar();
      clearTimeout(assento);
      el.removeEventListener('pointerdown', descer);
      el.removeEventListener('pointermove', mover);
      el.removeEventListener('pointerup', subir);
      el.removeEventListener('pointercancel', subir);
      el.removeEventListener('click', clicar, true);
      el.removeEventListener('wheel', rolar);
    };
  }, [ref]);
}
