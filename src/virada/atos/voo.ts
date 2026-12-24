import { lerpar, mesa, type PalcoDoAto, passo, prender } from '../ato';
import type { Ponto } from '@/ceu/projecao';
import { cubica, entalhe, risco } from './comum';
import { CORPO, lugarDoMundo } from './corpo';

/**
 * O dragão que se solta da constelação: o corpo escorre por uma trilha que começa no próprio desenho das estrelas e
 * segue pelo céu. Quem voa é a trilha percorrida; por isso ele se desenrola de verdade, volta por volta.
 */
const TINTA = '#7a3b12', PELE = '#f9dc98', SOMBRA = '#df9d43', LUZ = '#fff6dc';

/** Em que fração do corpo o pescoço encontra a cabeça. */
const NUCA = 0.966;
/** O voo em coordenadas de mundo: dá a volta por trás do sol e passa na frente dele, para cima e para a direita. */
const VOO: readonly (readonly [number, number])[] = [
  [1080, 172], [950, 112], [800, 66], [650, 54], [520, 92], [434, 190], [438, 300], [540, 388], [700, 404], [850, 352], [1000, 280], [1150, 236], [1300, 190], [1430, 100], [1530, -50], [1600, -220], [1660, -420],
];
const PASSO = 8, MACIO = 5;
const trilha = (() => {
  const n = Math.round(NUCA * (CORPO.x.length - 1)), pontos: [number, number][] = [];
  for (let i = 0; i <= n; i += 2) pontos.push([CORPO.x[i]!, CORPO.y[i]!]);
  const nuca = (pontos.length - 1) as number;
  const chaves = [pontos[nuca - 1]!, pontos[nuca]!, ...VOO, VOO.at(-1)!] as [number, number][];
  for (let i = 1; i < chaves.length - 2; i++) {
    const [a, b, c, d] = [chaves[i - 1]!, chaves[i]!, chaves[i + 1]!, chaves[i + 2]!];
    for (let j = 1; j <= 24; j++) {
      const u = j / 24;
      const em = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);
      pontos.push([em(0), em(1)]);
    }
  }
  const soma = [0];
  for (let i = 1; i < pontos.length; i++) soma.push(soma[i - 1]! + Math.hypot(pontos[i]![0] - pontos[i - 1]![0], pontos[i]![1] - pontos[i - 1]![1]));
  const total = soma.at(-1)!, N = Math.floor(total / PASSO), x = new Float32Array(N + 1), y = new Float32Array(N + 1);
  for (let i = 0, j = 1; i <= N; i++) {
    while (j < pontos.length - 1 && soma[j]! < i * PASSO) j++;
    const u = prender((i * PASSO - soma[j - 1]!) / (soma[j]! - soma[j - 1]! || 1));
    x[i] = lerpar(pontos[j - 1]![0], pontos[j]![0], u);
    y[i] = lerpar(pontos[j - 1]![1], pontos[j]![1], u);
  }
  // Uma gravura pode dobrar em quina; um corpo que corre, não.
  for (let k = 0; k < 2; k++) for (const v of [x, y]) {
    const antes = v.slice();
    for (let i = MACIO; i <= N - MACIO; i++) {
      let s = 0;
      for (let j = -MACIO; j <= MACIO; j++) s += antes[i + j]!;
      v[i] = s / (MACIO * 2 + 1);
    }
  }
  return { x, y, n: N, corpo: soma[nuca]!, voo: total - soma[nuca]! };
})();

export interface Voo {
  /** Quanto a cabeça já andou no voo, de 0 a 1. */
  andou: number;
  /** Comprimento do corpo em relação ao da constelação: longe, ele parece menor. */
  tamanho: number;
  /** 0 a 1: a ondulação própria do nado no ar. */
  nada: number;
  /** Fração do corpo já desfeita, a partir da cauda. */
  desfez: number;
  /** Asas: abertura de 0 a 1, e a batida de -1 (embaixo) a 1 (no alto). */
  asa: number;
  bate: number;
}

const P = { x: 0, y: 0 };
/** O ponto do corpo na fração `s` (0 cauda, 1 nuca), em unidades de mundo. */
export function pontoDoVoo(v: Voo, s: number, t: number) {
  const em = trilha.corpo + v.andou * trilha.voo - trilha.corpo * v.tamanho * (1 - s), q = prender(em / PASSO, 0, trilha.n - 1.001), i = Math.floor(q), f = q - i;
  const ax = trilha.x[i]!, ay = trilha.y[i]!, dx = trilha.x[i + 1]! - ax, dy = trilha.y[i + 1]! - ay, l = Math.hypot(dx, dy) || 1;
  const onda = v.nada * 17 * Math.sin(em / 105 - t * 4.4) * Math.min(1, (1 - s) * 5);
  P.x = ax + dx * f - (dy / l) * onda;
  P.y = ay + dy * f + (dx / l) * onda;
  return P;
}

// ---------- a cabeça ----------
/** De perfil, focinho para +x e dorso para -y, com a nuca em (0, 0); uns 200 de comprimento. */
const CRANIO = new Path2D('M-16 -35C2 -58 30 -76 62 -74L92 -92C90 -76 98 -62 112 -56C136 -50 158 -52 178 -40C196 -30 204 -10 196 14C194 20 188 24 184 28C182 14 174 6 160 4C134 0 110 6 86 17C72 23 62 28 54 34C40 20 8 6 -16 8Z');
const QUEIXO = new Path2D('M-16 0C20 4 40 18 54 34C82 42 110 40 138 30C150 26 160 28 164 36C156 54 128 66 98 68C60 74 20 60 -16 35Z');
const SOMBRA_DO_CRANIO = new Path2D('M-16 -4C20 -14 54 -10 84 -8C116 -8 150 -16 172 -10C184 -6 192 2 196 14C194 20 188 24 184 28C182 14 174 6 160 4C134 0 110 6 86 17C72 23 62 28 54 34C40 20 8 6 -16 8Z');
const BOCA = new Path2D('M54 34C62 28 72 23 86 17C110 6 134 0 160 4C172 6 180 12 183 24C176 34 168 34 160 29C146 25 140 30 130 33C104 40 78 41 54 34Z');
const DENTES = new Path2D('M176 10L180 34L166 5ZM152 3L152 19L141 3ZM130 5L127 19L118 9ZM107 10L103 23L95 14ZM150 27L146 13L138 30ZM122 35L119 23L111 37Z');
const OLHO = new Path2D('M78 -38C88 -52 106 -50 116 -36C104 -30 90 -30 78 -38Z');
const VINCOS = new Path2D('M66 -66C84 -60 98 -56 118 -42M70 -24C88 -14 110 -18 126 -28M126 -46C142 -42 156 -42 168 -34M134 -30C148 -24 160 -22 172 -24M4 -44C22 -56 40 -62 58 -62M0 -30C20 -40 38 -46 56 -46M30 -26C38 -14 40 0 34 12M44 -30C54 -16 56 0 50 16M-10 14C10 18 28 30 40 44M-8 26C12 32 28 42 44 54M70 50C90 54 112 52 132 44M178 -26C186 -24 188 -16 182 -12');
/** A crista da face: pele entre três espinhos, atrás da mandíbula. */
const LEQUE = new Path2D('M34 -14C10 -20 -16 -22 -44 -10C-34 0 -36 10 -62 22C-42 26 -36 36 -48 58C-24 50 -10 48 6 60C10 44 20 26 40 16Z');
const ESPINHOS = new Path2D('M34 -6C8 -14 -16 -16 -44 -10M34 4C2 4 -30 10 -62 22M34 10C8 20 -20 36 -48 58');
const pt = (x: number, y: number) => ({ x, y });
const curva = (a: Ponto, b: Ponto, c: Ponto, d: Ponto) => Array.from({ length: 17 }, (_, i) => cubica(a, b, c, d, i / 16));
const CHIFRES = [curva(pt(62, -66), pt(20, -138), pt(-70, -150), pt(-138, -96)), curva(pt(34, -56), pt(6, -104), pt(-50, -112), pt(-96, -78))];
function aCabeca(g: CanvasRenderingContext2D, t: number, leve: boolean) {
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = TINTA;
  g.lineWidth = 3.4;
  g.fillStyle = SOMBRA;
  g.fill(LEQUE);
  g.stroke(LEQUE);
  g.lineWidth = 2;
  g.stroke(ESPINHOS);
  // Chifres: um de cada lado, varridos para trás.
  for (const c of CHIFRES) {
    g.fillStyle = TINTA;
    entalhe(g, c, 31, (u) => (1 - u) ** 0.8);
    g.fillStyle = '#fdeec2';
    entalhe(g, c, 22, (u) => (1 - u) ** 0.9);
  }
  g.fillStyle = '#6d1f16';
  g.fill(BOCA);
  g.fillStyle = PELE;
  g.fill(QUEIXO);
  g.fill(CRANIO);
  g.fillStyle = SOMBRA;
  g.fill(SOMBRA_DO_CRANIO);
  g.fillStyle = '#fffaf0';
  g.fill(DENTES);
  g.lineWidth = 1.4;
  g.stroke(DENTES);
  g.lineWidth = 2;
  g.stroke(VINCOS);
  g.lineWidth = 3.6;
  g.stroke(QUEIXO);
  g.stroke(CRANIO);
  g.fillStyle = '#fff4c8';
  g.fill(OLHO);
  g.stroke(OLHO);
  g.fillStyle = '#b3310f';
  g.beginPath();
  g.ellipse(99, -40, 6, 9, 0, 0, Math.PI * 2);
  g.fill();
  if (leve) return;
  // Barba e bigodes, que o vento leva para trás.
  g.fillStyle = TINTA;
  const vento = (x: number, y: number, longo: number, cai: number, fase: number, grosso: number) => risco(g, Array.from({ length: 12 }, (_, i) => {
    const u = i / 11;
    return pt(x - longo * u, y + cai * Math.sin(u * 1.6) + 15 * u * Math.sin(u * 6 - t * 5 + fase));
  }), grosso, (u) => Math.min(1, u * 8) * (1 - u));
  vento(186, -8, 230, 58, 0, 8);
  vento(118, 66, 90, 34, 1, 13);
  vento(92, 68, 96, 30, 2, 14);
  vento(66, 68, 90, 24, 3, 12);
}

// ---------- o corpo ----------
const NOS = 168;
const X = new Float32Array(NOS + 1), Y = new Float32Array(NOS + 1), NX = new Float32Array(NOS + 1), NY = new Float32Array(NOS + 1), W = new Float32Array(NOS + 1), DORSO = new Float32Array(NOS + 1);
/** Em que nó ficam os ombros. */
const OMBRO = 0.83;

/** Onde está cada nó do corpo neste quadro: lugar, normal, meia largura e para que lado cai o dorso. */
function posar(p: PalcoDoAto, t: number, v: Voo, n: number, grosso: number) {
  const o = lugarDoMundo(p);
  for (let i = 0; i <= n; i++) {
    const s = i / n, q = pontoDoVoo(v, s, t), j = Math.round(s * NUCA * (CORPO.w.length - 1));
    X[i] = o.x + q.x * o.k;
    Y[i] = o.y + q.y * o.k;
    // A ponta que se desfaz afina até sumir.
    W[i] = Math.min(CORPO.w[j]!, 42) * 1.02 * grosso * o.k * passo(s, v.desfez - 0.001, v.desfez + 0.1 * Math.min(1, v.desfez * 8) + 0.002);
  }
  for (let i = 0; i <= n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n, i + 1), dx = X[b]! - X[a]!, dy = Y[b]! - Y[a]!, l = Math.hypot(dx, dy) || 1;
    NX[i] = dy / l;
    NY[i] = -dx / l;
    // De que lado está o dorso: em cima, seja qual for o rumo; de pé, ele se mostra de quina.
    DORSO[i] = prender((dx / l) * 2.2, -1, 1);
  }
  for (let i = 1; i < n; i++) DORSO[i] = (DORSO[i - 1]! * 3 + DORSO[i]! + DORSO[Math.min(n, i + 3)]!) / 5;
}

/** Desenha o voo, sempre em duas partes e nesta ordem. O que ainda está sobre a constelação vai atrás do sol; o que já se soltou passa na frente dele. */
export function dragaoQueVoa(p: PalcoDoAto, t: number, v: Voo, alfa: number, frente: boolean) {
  if (alfa <= 0.004 || v.desfez >= 1) return;
  const { g } = p, o = lugarDoMundo(p), n = p.leve ? NOS / 2 : NOS, grosso = (0.55 + 0.45 * v.tamanho) * lerpar(1, p.largura < p.altura ? 1.75 : 1, passo(v.andou, 0, 0.3));
  // Cada quadro o desenha duas vezes, atrás do sol e na frente: a segunda aproveita o corpo da primeira.
  if (!frente) posar(p, t, v, n, grosso);
  // Em que nó o corpo deixa a constelação.
  const parte = Math.round(n * prender(1 - (v.andou * trilha.voo) / (trilha.corpo * v.tamanho))), ombro = Math.round(OMBRO * n);
  const de = Math.max(Math.floor(v.desfez * n), frente ? parte : 0), ate = frente ? n : parte, temAsa = v.desfez < OMBRO + 0.05 && ombro >= parte === frente;
  g.lineJoin = 'round';
  if (temAsa) asaDoVoo(p, v, ombro, o.k * grosso, alfa, false);
  g.lineCap = 'butt';
  const CHAPA = p.leve ? 3 : 5;
  // Opacos, os pedaços de um fio se cobrem um pouco e a emenda some.
  const ponta = alfa > 0.97 ? 'square' : 'butt';
  const fita = (a: number, b: number, f0: (i: number) => number, f1: (i: number) => number) => {
    g.beginPath();
    for (let i = a; i <= b; i++) g.lineTo(X[i]! + NX[i]! * W[i]! * f0(i), Y[i]! + NY[i]! * W[i]! * f0(i));
    for (let i = b; i >= a; i--) g.lineTo(X[i]! + NX[i]! * W[i]! * f1(i), Y[i]! + NY[i]! * W[i]! * f1(i));
  };
  // Um traço reto por vez: a linha quebrada inteira custaria à placa integrada quatro vezes mais.
  const reta = (x0: number, y0: number, x1: number, y1: number) => {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.stroke();
  };
  /** Um fio ao longo do corpo, a `f` larguras do eixo; no lado do dorso se `segue`. */
  const fio = (a: number, b: number, f: number, segue: boolean) => {
    for (let i = a; i < b; i++) {
      const j = i + 1, k0 = W[i]! * f * (segue ? DORSO[i]! : 1), k1 = W[j]! * f * (segue ? DORSO[j]! : 1);
      reta(X[i]! + NX[i]! * k0, Y[i]! + NY[i]! * k0, X[j]! + NX[j]! * k1, Y[j]! + NY[j]! * k1);
    }
  };
  // Da cauda para a nuca, chapa por chapa: onde o corpo cruza consigo, a parte mais perto da cabeça passa na frente.
  for (let a = de; a < ate; a += CHAPA) {
    const b = Math.min(ate, a + CHAPA), fim = Math.min(n, b + 1);
    g.globalAlpha = alfa;
    // Espinhos do dorso.
    g.fillStyle = TINTA;
    g.beginPath();
    for (let i = a; i < b; i++) {
      const d = DORSO[i]!, h = W[i]! * (0.42 + 0.16 * (i % 2)) * Math.abs(d);
      if (h < 0.8) continue;
      const bx = X[i]! + NX[i]! * W[i]! * d * 0.94, by = Y[i]! + NY[i]! * W[i]! * d * 0.94, c = X[i + 1]! + NX[i + 1]! * W[i + 1]! * d * 0.94, e = Y[i + 1]! + NY[i + 1]! * W[i + 1]! * d * 0.94;
      g.moveTo(bx, by);
      g.lineTo(bx + NX[i]! * h * Math.sign(d) - (c - bx) * 0.7, by + NY[i]! * h * Math.sign(d) - (e - by) * 0.7);
      g.lineTo(c, e);
    }
    g.fill();
    fita(a, fim, () => 1, () => -1);
    g.fillStyle = PELE;
    g.fill();
    fita(a, fim, (i) => -DORSO[i]!, (i) => 0.12 * DORSO[i]!);
    g.fillStyle = SOMBRA;
    g.fill();
    g.strokeStyle = LUZ;
    g.lineWidth = Math.max(0.6, 3.4 * o.k * grosso);
    g.lineCap = ponta;
    fio(a, fim, 0.62, true);
    // As placas da barriga e os fios de buril do dorso.
    g.strokeStyle = TINTA;
    g.lineWidth = Math.max(0.5, 1.15 * o.k);
    g.globalAlpha = 0.62 * alfa;
    g.lineCap = 'butt';
    for (let i = a; i < b; i++) {
      // A placa é um arco raso, em tantas retas quantas o tamanho dela na tela pede.
      const d = W[i]! * DORSO[i]!, j = Math.min(n, i + 1), e = W[j]! * DORSO[i]! * 0.5, nx = NX[i]! * d, ny = NY[i]! * d;
      const x0 = X[i]! - nx, y0 = Y[i]! - ny, x1 = X[j]! - NX[j]! * e, y1 = Y[j]! - NY[j]! * e, x2 = X[i]! + nx * 0.1, y2 = Y[i]! + ny * 0.1;
      const partes = prender(Math.ceil(Math.abs(d) / 7), 1, 6);
      for (let q = 1, ax = x0, ay = y0; q <= partes; q++) {
        const u = q / partes, k0 = (1 - u) * (1 - u), k1 = 2 * u * (1 - u), k2 = u * u, bx = x0 * k0 + x1 * k1 + x2 * k2, by = y0 * k0 + y1 * k1 + y2 * k2;
        reta(ax, ay, bx, by);
        ax = bx;
        ay = by;
      }
    }
    for (const f of [0.14, 0.36, 0.82]) fio(a, fim, f, true);
    g.globalAlpha = alfa;
    g.lineWidth = Math.max(0.8, 2.3 * o.k);
    g.lineCap = ponta;
    fio(a, fim, 1, false);
    fio(a, fim, -1, false);
  }
  if (temAsa) asaDoVoo(p, v, ombro, o.k * grosso, alfa, true);

  if (!frente) return;
  const k = Math.max(1, Math.round(n * 0.02)), d = DORSO[n - 1]!, tam = o.k * grosso * 1.18;
  g.save();
  g.translate(X[n]!, Y[n]!);
  g.rotate(Math.atan2(Y[n]! - Y[n - k]!, X[n]! - X[n - k]!));
  // Ao mudar de rumo a cabeça rola com o pescoço, em vez de ficar de ponta-cabeça.
  g.scale(tam, tam * (d < 0 ? -1 : 1) * Math.max(0.5, Math.abs(d)));
  g.globalAlpha = alfa * (1 - passo(v.desfez, 0.93, 1));
  aCabeca(g, t, p.leve);
  g.restore();
}

// ---------- as asas ----------
const DEDOS = [[-0.12, 1], [0.32, 1.12], [0.72, 1.02], [1.1, 0.82]] as const;
/** Uma asa em perspectiva: `perto` é a da frente. A batida encurta a altura dela, e na descida ela passa para baixo do corpo. */
function asaDoVoo(p: PalcoDoAto, v: Voo, i: number, k: number, alfa: number, perto: boolean) {
  if (v.asa <= 0.01) return;
  const { g } = p, d = DORSO[i]!, up = { x: NX[i]! * d, y: NY[i]! * d }, atras = { x: NY[i]!, y: -NX[i]! };
  const alto = (perto ? 1 : 0.86) * (0.22 + 0.78 * v.bate) * v.asa, longo = 330 * k * (0.35 + 0.65 * v.asa) * (perto ? 1 : 0.9);
  const raiz = { x: X[i]! + up.x * W[i]! * (perto ? 0.35 : 0.7) + (perto ? 0 : -atras.x * 16 * k), y: Y[i]! + up.y * W[i]! * (perto ? 0.35 : 0.7) + (perto ? 0 : -atras.y * 16 * k) };
  /** Lugar a `a` radianos do alto, para trás, e a `l` da origem. */
  const pt = (x: number, y: number, a: number, l: number) => {
    const b = Math.sin(a) * l, c = Math.cos(a) * l * alto;
    return { x: x + atras.x * b + up.x * c, y: y + atras.y * b + up.y * c };
  };
  const pulso = pt(raiz.x, raiz.y, -0.42, longo * 0.62), atraso = 0.14 * (1 - v.bate);
  const pontas = DEDOS.map(([a, l], j) => pt(pulso.x, pulso.y, lerpar(1.7, a + 0.35 + atraso * j, v.asa), longo * l));
  const f = Math.max(0, i - 9), fim = { x: X[f]! + NX[f]! * W[f]! * d * 0.8, y: Y[f]! + NY[f]! * W[f]! * d * 0.8 };
  g.globalAlpha = alfa * (perto ? 0.94 : 0.85);
  g.beginPath();
  g.moveTo(raiz.x, raiz.y);
  g.lineTo(pulso.x, pulso.y);
  g.lineTo(pontas[0]!.x, pontas[0]!.y);
  for (let j = 1; j <= pontas.length; j++) {
    const a = pontas[j - 1]!, b = pontas[j] ?? fim;
    g.quadraticCurveTo(lerpar((a.x + b.x) / 2, pulso.x, 0.3), lerpar((a.y + b.y) / 2, pulso.y, 0.3), b.x, b.y);
  }
  g.closePath();
  g.fillStyle = perto ? '#fbe3a6' : '#e2ab58';
  g.fill();
  g.strokeStyle = TINTA;
  g.lineWidth = Math.max(0.7, 2 * k);
  g.stroke();
  // As dobras da pele, entre os dedos.
  g.lineWidth = Math.max(0.5, 1 * k);
  g.globalAlpha = 0.5 * alfa;
  g.beginPath();
  for (let j = 1; j <= pontas.length; j++) {
    const a = pontas[j - 1]!, b = pontas[j] ?? fim;
    for (const u of [0.25, 0.5, 0.75]) {
      const m = 0.32 * Math.sin(Math.PI * u), x = lerpar(a.x, b.x, u), y = lerpar(a.y, b.y, u);
      g.moveTo(lerpar(pulso.x, x, 0.42), lerpar(pulso.y, y, 0.42));
      g.lineTo(lerpar(x, pulso.x, m + 0.04), lerpar(y, pulso.y, m + 0.04));
    }
  }
  g.stroke();
  g.globalAlpha = alfa;
  g.fillStyle = TINTA;
  // Cada osso é um arco: grosso na junta, fino na ponta.
  const osso = (a: Ponto, z: Ponto, barriga: number, grosso: number, perfil: (u: number) => number) => {
    const m = { x: (a.x + z.x) / 2 - atras.x * barriga * k, y: (a.y + z.y) / 2 - atras.y * barriga * k };
    risco(g, Array.from({ length: 11 }, (_, j) => cubica(a, m, m, z, j / 10)), grosso * k, perfil);
  };
  for (const q of pontas) osso(pulso, q, 10, 8, (u) => 1 - 0.85 * u);
  osso(raiz, pulso, 26, 24, (u) => 1 - 0.62 * Math.sin(Math.PI * u * 0.62));
}

// ---------- a folha de ouro ----------
const [DURA, GIRA, BALANCA, ESPALHA, PESO, PORTE] = [mesa(3.1), mesa(5.5), mesa(2.7), mesa(1.9), mesa(6.6), mesa(8.2)];
/** As folhas no ar neste quadro: cor, x, y, altura, largura e giro. */
const folhas = new Float32Array(DURA.length * 6);
/** Ouro que cai: folhas e gotas que se soltam do corpo, pairam, giram e mostram a face e a quina. */
export function folhasDeOuro(g: CanvasRenderingContext2D, t: number, quantas: number, nascer: (j: number, s: { x: number; y: number }) => number, { cai, chao, vida, tamanho, alfa }: { cai: number; /** Onde elas acabam de sumir, em px: abaixo dali há texto. */ chao: number; vida: number; tamanho: number; alfa: number }) {
  if (alfa <= 0.004) return;
  const s = { x: 0, y: 0 };
  let fim = 0;
  for (let j = 0; j < quantas; j++) {
    const a = t - nascer(j, s), dura = vida * (0.6 + 0.6 * DURA[j]!);
    if (!(a > 0 && a < dura)) continue;
    const face = Math.cos(a * (1.6 + 2.4 * GIRA[j]!) + j), vem = Math.min(1, a / 0.25) * prender((dura - a) / 0.9), solta = tamanho * Math.min(1, a);
    const y = s.y + cai * (a - 0.5 * (1 - Math.exp(-a * 2))) * (0.6 + 0.7 * PESO[j]!), r = tamanho * (0.5 + 0.9 * PORTE[j]!) * vem * prender((chao - y) / 70);
    if (r <= 0) continue;
    // A face que se vê manda na cor: clara de frente, cobre de quina.
    folhas[fim] = face > 0.35 ? 0 : face > -0.45 ? 1 : 2;
    folhas[fim + 1] = s.x + Math.sin(a * (0.9 + BALANCA[j]!) + j * 1.3) * solta * 4.5 + (ESPALHA[j]! - 0.5) * solta * 10;
    folhas[fim + 2] = y;
    folhas[fim + 3] = r;
    folhas[fim + 4] = r * Math.max(0.16, Math.abs(face)) * 0.93;
    folhas[fim + 5] = Math.sin(a * 1.4 + j) * 0.9;
    fim += 6;
  }
  g.globalAlpha = alfa;
  for (const [cor, qual] of [['#fff1bf', 0], ['#eeb549', 1], ['#b9742a', 2]] as const) {
    g.beginPath();
    for (let i = 0; i < fim; i += 6) {
      if (folhas[i] !== qual) continue;
      const x = folhas[i + 1]!, y = folhas[i + 2]!, r = folhas[i + 3]!, w = folhas[i + 4]!, c = Math.cos(folhas[i + 5]!), e = Math.sin(folhas[i + 5]!), m = -r * 0.1;
      g.moveTo(x + e * r, y - c * r);
      g.quadraticCurveTo(x + c * w - e * m, y + e * w + c * m, x - e * r, y + c * r);
      g.quadraticCurveTo(x - c * w - e * m, y - e * w + c * m, x + e * r, y - c * r);
    }
    g.fillStyle = cor;
    g.fill();
  }
}
