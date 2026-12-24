import { aoLargar, prender } from '../ato';
import { cubica, entalhe, rosa } from './comum';

/**
 * O sol de carta de tarô: disco de ouro com um rosto sereno a buril, e duas coroas de raios, retos e em chama.
 * Tudo gravado uma vez, em unidades do raio do disco; o ato só gira, cresce e move.
 */
const TINTA = '#7a3b12';
const CLARO = '#fff4cd', OURO = '#f6cb66', COBRE = '#dd9838';
/** Quantos raios de cada coroa, e até onde chegam. */
const RAIOS = 8, RETO = 1.92, CHAMA = 2.2;
/** Lado das coroas em raios do disco. */
const ALCANCE_DOS_RAIOS = 2.3;
const DISCO_PX = 230, COROA_PX = 150;

type Artes = { sereno: HTMLCanvasElement; desperto: HTMLCanvasElement; retos: HTMLCanvasElement; chamas: HTMLCanvasElement };
let artes: Artes | null = null;
aoLargar(() => (artes = null));
const sol = (): Artes => (artes ??= { sereno: disco(false), desperto: disco(true), retos: coroa(false), chamas: coroa(true) });

function tela(meio: number, escala: number) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(meio * escala * 2);
  const g = c.getContext('2d')!;
  g.translate(c.width / 2, c.height / 2);
  g.scale(escala, escala);
  return { c, g };
}

/** Uma coroa: cada raio tem um lado na luz e outro hachurado, como a prata de uma lâmina antiga. */
function coroa(chama: boolean) {
  const { c, g } = tela(ALCANCE_DOS_RAIOS, COROA_PX), fim = chama ? CHAMA : RETO, meia = chama ? 0.15 : 0.17, N = 28;
  for (let k = 0; k < RAIOS; k++) {
    g.save();
    g.rotate(((k + (chama ? 0.5 : 0)) / RAIOS) * Math.PI * 2);
    // O eixo do raio (para +x) e a meia largura ao longo dele.
    const eixo = (u: number) => ({ x: 0.92 + (fim - 0.92) * u, y: chama ? 0.115 * Math.sin(u * Math.PI * 2.1) * (0.35 + 0.75 * u) : 0 });
    const larga = (u: number) => meia * (chama ? (1 - u) ** 0.75 * (1 + 0.25 * Math.sin(u * 5)) : 1 - u);
    const lado = (s: number) => {
      for (let i = 0; i <= N; i++) {
        const u = i / N, e = eixo(u);
        g.lineTo(e.x, e.y + s * larga(u));
      }
    };
    const volta = () => {
      for (let i = N; i >= 0; i--) {
        const e = eixo(i / N);
        g.lineTo(e.x, e.y);
      }
    };
    const luz = g.createLinearGradient(0.9, 0, fim, 0);
    luz.addColorStop(0, OURO);
    luz.addColorStop(0.6, '#ffe092');
    luz.addColorStop(1, CLARO);
    for (const s of [-1, 1]) {
      g.beginPath();
      lado(s);
      volta();
      g.fillStyle = s < 0 ? luz : COBRE;
      g.fill();
    }
    // A hachura do lado da sombra.
    g.strokeStyle = TINTA;
    g.lineWidth = 0.0085;
    g.globalAlpha = 0.75;
    g.beginPath();
    for (let i = 2; i < 24; i++) {
      const u = i / 27, a = eixo(u), b = eixo(Math.min(1, u + 0.035));
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y + larga(Math.min(1, u + 0.035)));
    }
    g.stroke();
    g.globalAlpha = 1;
    g.lineWidth = 0.017;
    g.lineJoin = 'round';
    g.beginPath();
    lado(-1);
    for (let i = N; i >= 0; i--) {
      const e = eixo(i / N);
      g.lineTo(e.x, e.y + larga(i / N));
    }
    g.stroke();
    g.lineWidth = 0.009;
    g.beginPath();
    volta();
    g.stroke();
    g.restore();
  }
  return c;
}

/** Um traço de buril por uma cúbica: entra fino, engorda, sai fino. */
function buril(g: CanvasRenderingContext2D, a: [number, number], b: [number, number], c: [number, number], d: [number, number], grosso: number) {
  const q = (v: [number, number]) => ({ x: v[0], y: v[1] });
  entalhe(g, Array.from({ length: 21 }, (_, i) => cubica(q(a), q(b), q(c), q(d), i / 20)), grosso);
}
function disco(aberto: boolean) {
  const { c, g } = tela(1.06, DISCO_PX);
  const luz = g.createRadialGradient(-0.28, -0.34, 0.05, 0, 0, 1);
  luz.addColorStop(0, '#fff6d4');
  luz.addColorStop(0.45, '#fbdc8a');
  luz.addColorStop(0.82, '#f0b850');
  luz.addColorStop(1, '#d98f33');
  g.fillStyle = luz;
  g.beginPath();
  g.arc(0, 0, 1, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = g.fillStyle = TINTA;
  for (const [r, l] of [[0.99, 0.022], [0.93, 0.008], [0.885, 0.012]] as const) {
    g.lineWidth = l;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  // O aro em grãos.
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    g.beginPath();
    g.arc(Math.cos(a) * 0.908, Math.sin(a) * 0.908, i % 4 ? 0.0065 : 0.013, 0, Math.PI * 2);
    g.fill();
  }
  // O volume: arcos de buril que seguem a esfera, do lado da sombra e embaixo.
  g.lineWidth = 0.0075;
  g.lineCap = 'round';
  for (let i = 0; i < 17; i++) {
    const r = 0.865 - i * 0.0185, curto = 0.95 - i * 0.045;
    g.globalAlpha = 0.72 - i * 0.03;
    g.beginPath();
    g.arc(0, 0, r, 0.55 - curto, 0.55 + curto);
    g.stroke();
  }
  for (let i = 0; i < 7; i++) {
    g.globalAlpha = 0.4 - i * 0.045;
    g.beginPath();
    g.arc(0, 0, 0.86 - i * 0.022, 2.5 - 0.4 + i * 0.05, 2.5 + 0.4 - i * 0.05);
    g.stroke();
  }
  g.globalAlpha = 1;
  for (const s of [-1, 1] as const) {
    const X = (x: number) => x * s;
    // Sobrancelha.
    buril(g, [X(0.1), -0.17], [X(0.17), -0.31], [X(0.38), -0.36], [X(0.57), -0.21], 0.042);
    // A dobra da pálpebra.
    buril(g, [X(0.15), -0.095], [X(0.24), -0.2], [X(0.42), -0.2], [X(0.5), -0.075], 0.014);
    if (aberto) {
      g.save();
      g.beginPath();
      g.moveTo(X(0.14), -0.045);
      g.bezierCurveTo(X(0.23), -0.165, X(0.4), -0.165, X(0.49), -0.035);
      g.bezierCurveTo(X(0.4), 0.045, X(0.23), 0.045, X(0.14), -0.045);
      g.fillStyle = '#fff8e2';
      g.fill();
      g.clip();
      g.fillStyle = '#b8661f';
      g.beginPath();
      g.arc(X(0.315), -0.058, 0.085, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#3d1806';
      g.beginPath();
      g.arc(X(0.315), -0.058, 0.04, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fffaf0';
      g.beginPath();
      g.arc(X(0.315) - 0.025, -0.085, 0.016, 0, Math.PI * 2);
      g.fill();
      g.restore();
      g.fillStyle = TINTA;
      // A pálpebra pousa sobre a íris: desperto, mas em paz.
      g.beginPath();
      g.moveTo(X(0.13), -0.05);
      g.bezierCurveTo(X(0.23), -0.19, X(0.41), -0.19, X(0.5), -0.04);
      g.bezierCurveTo(X(0.41), -0.13, X(0.23), -0.13, X(0.13), -0.05);
      g.fillStyle = '#f4c667';
      g.fill();
      g.fillStyle = TINTA;
      buril(g, [X(0.13), -0.045], [X(0.23), -0.14], [X(0.41), -0.14], [X(0.51), -0.03], 0.036);
      buril(g, [X(0.16), -0.035], [X(0.24), 0.05], [X(0.4), 0.05], [X(0.485), -0.03], 0.012);
    } else {
      buril(g, [X(0.14), -0.05], [X(0.23), 0.045], [X(0.41), 0.045], [X(0.5), -0.055], 0.034);
      for (let i = 0; i < 6; i++) {
        const u = 0.28 + i * 0.12, q = cubica({ x: 0.14, y: -0.05 }, { x: 0.23, y: 0.045 }, { x: 0.41, y: 0.045 }, { x: 0.5, y: -0.055 }, u);
        buril(g, [X(q.x), q.y], [X(q.x + 0.004 + 0.012 * i), q.y + 0.022], [X(q.x + 0.008 + 0.014 * i), q.y + 0.04], [X(q.x + 0.016 + 0.016 * i), q.y + 0.055 - 0.004 * i], 0.011);
      }
    }
    // A maçã do rosto, em arcos curtos.
    for (let i = 0; i < 6; i++) {
      const l = 0.115 * Math.sin(Math.PI * ((i + 0.8) / 6.6)), y = 0.13 + i * 0.026;
      buril(g, [X(0.43 - l), y - 0.012], [X(0.43 - l * 0.4), y + 0.012], [X(0.43 + l * 0.4), y + 0.012], [X(0.43 + l), y - 0.012], 0.0095);
    }
    // O canto da boca e a narina.
    buril(g, [X(0.215), 0.37], [X(0.245), 0.395], [X(0.25), 0.425], [X(0.235), 0.45], 0.013);
    buril(g, [X(0.055), 0.215], [X(0.1), 0.175], [X(0.125), 0.215], [X(0.085), 0.245], 0.018);
  }
  // O nariz desce de uma sobrancelha só, como manda a gravura.
  buril(g, [0.1, -0.17], [0.045, -0.05], [0.05, 0.08], [0.082, 0.17], 0.019);
  buril(g, [-0.05, 0.235], [-0.02, 0.262], [0.02, 0.262], [0.05, 0.235], 0.018);
  // A boca, com o começo de um sorriso.
  buril(g, [-0.205, 0.395], [-0.09, 0.43], [-0.04, 0.4], [0, 0.418], 0.026);
  buril(g, [0, 0.418], [0.04, 0.4], [0.09, 0.43], [0.205, 0.395], 0.026);
  buril(g, [-0.17, 0.39], [-0.08, 0.335], [-0.03, 0.35], [0, 0.366], 0.014);
  buril(g, [0, 0.366], [0.03, 0.35], [0.08, 0.335], [0.17, 0.39], 0.014);
  buril(g, [-0.12, 0.45], [-0.06, 0.515], [0.06, 0.515], [0.12, 0.45], 0.02);
  buril(g, [-0.1, 0.63], [-0.04, 0.665], [0.04, 0.665], [0.1, 0.63], 0.014);
  // Na testa, a estrela das categorias.
  rosa(g, 0, -0.56, 0.19, '#8a3d10', '#c9762a');
  g.strokeStyle = TINTA;
  g.lineWidth = 0.009;
  g.beginPath();
  g.arc(0, -0.56, 0.21, 0, Math.PI * 2);
  g.stroke();
  return c;
}

/** Desenha o sol. `raios` 0 a 1 e pouco: quanto as coroas saem de trás do disco. `abre` 0 a 1: os olhos. */
export function desenharSol(g: CanvasRenderingContext2D, x: number, y: number, R: number, raios: number, abre: number, giro: number, balanco: number, alfa = 1) {
  if (alfa <= 0.004 || R < 1) return;
  const s = sol();
  for (const [arte, a, k] of [[s.chamas, giro + balanco, raios], [s.retos, giro - balanco * 0.6, raios * 0.98 + 0.02]] as const) {
    if (raios <= 0.01) break;
    const l = R * ALCANCE_DOS_RAIOS * lerpRaio(k);
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.globalAlpha = alfa;
    g.drawImage(arte, -l, -l, l * 2, l * 2);
    g.restore();
  }
  const l = R * 1.06;
  g.globalAlpha = alfa;
  g.drawImage(s.sereno, x - l, y - l, l * 2, l * 2);
  g.globalAlpha = alfa * prender(abre);
  if (abre > 0) g.drawImage(s.desperto, x - l, y - l, l * 2, l * 2);
}
/** Recolhidos, os raios cabem atrás do disco. */
const lerpRaio = (k: number) => 0.44 + 0.56 * k;
