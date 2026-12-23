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
 * voo: mola longa, para viajar entre estrelas. dedo: colada, para arrastar e pinçar. corte: já.
 */
export type Passo = 'voo' | 'dedo' | 'corte';
const RIGIDEZ = { voo: 3.4, dedo: 30 } as const;

/** Mola com amortecimento crítico, resolvida de forma exata: estável com qualquer dt. */
export function mola(valor: number, veloc: number, alvo: number, rigidez: number, dt: number): [number, number] {
  const d = valor - alvo;
  const b = veloc + rigidez * d;
  const e = Math.exp(-rigidez * dt);
  return [alvo + (d + b * dt) * e, (veloc - rigidez * b * dt) * e];
}

let consulta: MediaQueryList | null = null;
const reduzido = () => (consulta ??= matchMedia('(prefers-reduced-motion: reduce)')).matches;

export function criarRelogio(ler: () => { camera: Camera; margens: Margens }) {
  const inicio = ler().camera;
  const viva: Camera = { ...inicio };
  // x, y e log do zoom: em log, aproximar e afastar têm o mesmo peso.
  const v = { x: 0, y: 0, z: 0 };
  let passo: Passo = 'voo';
  const assinantes = new Set<(q: QuadroCeu) => void>();
  let pedido = 0;
  let ultimo = 0;
  let assinatura = '';

  const margens: Margens = { ...ler().margens };
  const viewport: Viewport = { largura: 1, altura: 1, margens };
  const quadro: QuadroCeu = { camera: viva, viewport, escala: 1, mudou: true, dt: 0, agora: 0 };

  function medir() {
    viewport.largura = window.innerWidth;
    viewport.altura = window.innerHeight;
    Object.assign(margens, ler().margens);
  }

  function andar(dt: number) {
    const alvo = ler().camera;
    if (passo === 'corte' || reduzido()) {
      Object.assign(viva, alvo);
      v.x = v.y = v.z = 0;
      return;
    }
    const r = RIGIDEZ[passo];
    [viva.x, v.x] = mola(viva.x, v.x, alvo.x, r, dt);
    [viva.y, v.y] = mola(viva.y, v.y, alvo.y, r, dt);
    let lz: number;
    [lz, v.z] = mola(Math.log(viva.zoom), v.z, Math.log(alvo.zoom), r, dt);
    viva.zoom = Math.exp(lz);
    // Chegou: encosta no alvo para `mudou` poder virar false.
    if (Math.abs(viva.x - alvo.x) + Math.abs(viva.y - alvo.y) < 0.02 && Math.abs(viva.zoom - alvo.zoom) < 0.0004) {
      Object.assign(viva, alvo);
      v.x = v.y = v.z = 0;
    }
  }

  function atualizar(agora: number, dt: number) {
    medir();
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
      medir();
      return { ...viewport, margens: { ...margens } };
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
