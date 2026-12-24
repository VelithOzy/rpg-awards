import { movimentoReduzido } from '@/ui/movimento';
import { type Camera, escalaDe, type Margens, type Viewport } from './projecao';

/** O que cada assinante recebe por quadro. Reaproveitado entre quadros: leia, não guarde. */
export interface QuadroCeu {
  /** Câmera já suavizada. */
  camera: Camera;
  /** Janela visível em px, com as margens em uso. */
  viewport: Viewport;
  /** px de tela por unidade de mundo, já com o zoom. */
  escala: number;
  /** Câmera, janela ou margens mudaram desde o quadro anterior. Se `false`, não há o que mover. */
  mudou: boolean;
  /** Segundos desde o quadro anterior, no máximo 0.05. */
  dt: number;
  /** Instante do quadro em ms, como em `performance.now()`. */
  agora: number;
}

/**
 * Como a câmera chega aonde mandaram.
 * voo: mola longa. estrela: recua, atravessa e mergulha, de uma estrela a outra.
 * dedo: colada, para arrastar e pinçar. corte: já.
 */
export type Passo = 'voo' | 'estrela' | 'dedo' | 'corte';
const RIGIDEZ = { voo: 3.4, estrela: 9, dedo: 30 } as const;
/** O painel mudou de altura: o centro da área útil escorrega até o novo lugar. */
const RIGIDEZ_DAS_MARGENS = 7;

/** Mola com amortecimento crítico, resolvida de forma exata: estável com qualquer dt. */
export function mola(valor: number, veloc: number, alvo: number, rigidez: number, dt: number): [number, number] {
  const d = valor - alvo;
  const b = veloc + rigidez * d;
  const e = Math.exp(-rigidez * dt);
  return [alvo + (d + b * dt) * e, (veloc - rigidez * b * dt) * e];
}

/**
 * O caminho mais curto aos olhos entre dois enquadres (van Wijk e Nuij, 2003): quanto mais longe, mais
 * a câmera recua no meio. `visivel` é a largura de mundo que cabe na tela com zoom 1.
 */
export function tracarVoo(de: Camera, para: Camera, visivel: number): { segundos: number; em: (t: number) => Camera } {
  const RO = 1.25;
  const w0 = visivel / de.zoom, w1 = visivel / para.zoom;
  const dx = para.x - de.x, dy = para.y - de.y, u1 = Math.hypot(dx, dy);
  let s: number;
  let ponto: (s: number) => [u: number, w: number];
  if (u1 < 1) {
    s = Math.abs(Math.log(w1 / w0)) / RO;
    const sinal = w1 < w0 ? -1 : 1;
    ponto = (x) => [s ? x / s : 1, w0 * Math.exp(sinal * RO * x)];
  } else {
    const r2 = RO * RO;
    const b = (w: number, sinal: number) => (w1 * w1 - w0 * w0 + sinal * r2 * r2 * u1 * u1) / (2 * w * r2 * u1);
    const raiz = (v: number) => Math.log(Math.sqrt(v * v + 1) - v);
    const r0 = raiz(b(w0, 1)), r1 = raiz(b(w1, -1));
    s = (r1 - r0) / RO;
    ponto = (x) => [(w0 * (Math.cosh(r0) * Math.tanh(RO * x + r0) - Math.sinh(r0))) / (r2 * u1), (w0 * Math.cosh(r0)) / Math.cosh(RO * x + r0)];
  }
  return {
    segundos: Math.min(2.1, Math.max(0.6, 0.5 + 0.62 * s)),
    em(t) {
      if (t >= 1) return { ...para };
      const [u, w] = ponto(s * (0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, t))));
      return { x: de.x + dx * u, y: de.y + dy * u, zoom: visivel / w };
    },
  };
}

export function criarRelogio(ler: () => { camera: Camera; margens: Margens }) {
  const inicio = ler().camera;
  const viva: Camera = { ...inicio };
  // x, y e log do zoom: em log, aproximar e afastar têm o mesmo peso.
  const v = { x: 0, y: 0, z: 0 };
  let passo: Passo = 'voo';
  let voo: { em: (t: number) => Camera; segundos: number; t: number; para: Camera } | null = null;
  const vm = { topo: 0, base: 0, lados: 0, direita: 0 };
  const assinantes = new Set<(q: QuadroCeu) => void>();
  let pedido = 0;
  let ultimo = 0;
  let assinatura = '';

  const margens: Margens = { ...ler().margens };
  const viewport: Viewport = { largura: 1, altura: 1, margens };
  const quadro: QuadroCeu = { camera: viva, viewport, escala: 1, mudou: true, dt: 0, agora: 0 };

  /** `dt` 0 encosta já. Janela que mudou de tamanho também: ali não há movimento a mostrar. */
  function medir(dt = 0) {
    const l = window.innerWidth, a = window.innerHeight;
    const jaz = !dt || l !== viewport.largura || a !== viewport.altura || passo === 'corte' || movimentoReduzido();
    viewport.largura = l;
    viewport.altura = a;
    const alvo = ler().margens;
    for (const k of ['topo', 'base', 'lados', 'direita'] as const) {
      const para = alvo[k] ?? 0;
      if (jaz || Math.abs((margens[k] ?? 0) - para) < 0.05) {
        margens[k] = para;
        vm[k] = 0;
      } else [margens[k], vm[k]] = mola(margens[k] ?? 0, vm[k], para, RIGIDEZ_DAS_MARGENS, dt);
    }
  }

  function andar(dt: number) {
    const fim = ler().camera;
    let alvo = fim;
    if (passo === 'corte' || movimentoReduzido()) {
      Object.assign(viva, alvo);
      v.x = v.y = v.z = 0;
      voo = null;
      return;
    }
    if (passo !== 'estrela') voo = null;
    else {
      // Parte de onde a câmera estiver, mesmo no meio de outro voo; a mola guarda o embalo.
      if (voo?.para !== fim) voo = { ...tracarVoo({ ...viva }, fim, (viewport.largura - 2 * margens.lados - (margens.direita ?? 0)) / escalaDe(viewport)), t: 0, para: fim };
      voo.t += dt / voo.segundos;
      alvo = voo.em(voo.t);
    }
    const r = RIGIDEZ[passo];
    [viva.x, v.x] = mola(viva.x, v.x, alvo.x, r, dt);
    [viva.y, v.y] = mola(viva.y, v.y, alvo.y, r, dt);
    let lz: number;
    [lz, v.z] = mola(Math.log(viva.zoom), v.z, Math.log(alvo.zoom), r, dt);
    viva.zoom = Math.exp(lz);
    // Chegou: encosta no alvo para `mudou` poder virar false.
    if (alvo !== fim && voo && voo.t < 1) return;
    if (Math.abs(viva.x - alvo.x) + Math.abs(viva.y - alvo.y) < 0.02 && Math.abs(viva.zoom - alvo.zoom) < 0.0004) {
      Object.assign(viva, alvo);
      v.x = v.y = v.z = 0;
    }
  }

  function atualizar(agora: number, dt: number) {
    medir(dt);
    andar(dt);
    quadro.agora = agora;
    quadro.dt = dt;
    quadro.escala = escalaDe(viewport, viva.zoom);
    const nova = `${viva.x},${viva.y},${viva.zoom},${viewport.largura},${viewport.altura},${margens.topo},${margens.base},${margens.lados},${margens.direita}`;
    quadro.mudou = nova !== assinatura;
    assinatura = nova;
  }

  function bater(agora: number) {
    pedido = requestAnimationFrame(bater);
    const dt = ultimo ? Math.min(0.05, (agora - ultimo) / 1000) : 1 / 60;
    ultimo = agora;
    atualizar(agora, dt);
    for (const a of assinantes) a(quadro);
  }

  return {
    definirPasso: (p: Passo) => void (passo = p),
    /** Cópia da câmera suavizada, válida fora do laço também. */
    camera(): Camera {
      if (!assinantes.size) Object.assign(viva, ler().camera);
      return { ...viva };
    },
    viewport(): Viewport {
      return { largura: window.innerWidth, altura: window.innerHeight, margens: { ...ler().margens } };
    },
    assinar(cb: (q: QuadroCeu) => void) {
      if (!assinantes.size) {
        // Ninguém olhava: não há voo a mostrar.
        Object.assign(viva, ler().camera);
        ultimo = 0;
        pedido = requestAnimationFrame(bater);
      }
      assinantes.add(cb);
      medir();
      quadro.escala = escalaDe(viewport, viva.zoom);
      // Primeira chamada já, para posicionar antes da pintura.
      cb({ ...quadro, mudou: true, dt: 0, agora: performance.now() });
      return () => {
        assinantes.delete(cb);
        if (!assinantes.size) cancelAnimationFrame(pedido);
      };
    },
  };
}
