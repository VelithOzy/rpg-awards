import { ESTRELAS } from '@/dados/constelacao';
import { acaso, type Ato, type PalcoDoAto, prender } from '../ato';
import { brilho, estrelaNaJanela, linhasDoDragao, raioNoMapa } from './comum';

/**
 * O corpo do dragão, e não a linha das estrelas: o eixo da gravura, traçado à mão da ponta da cauda ao olho, em
 * coordenadas de mundo. É por ele que o fogo corre e é dele que o dragão se desenrola quando voa.
 * Cada ponto: x, y, meia largura.
 */
const EIXO: readonly (readonly [number, number, number])[] = [
  [208, 931, 2], [170, 929, 6], [125, 905, 10], [95, 865, 12], [83, 820, 13], [88, 775, 15], [108, 725, 17], [122, 680, 18], [133, 635, 20],
  [158, 595, 24], [200, 568, 25], [250, 567, 25], [300, 578, 24], [345, 570, 27], [368, 530, 28], [378, 485, 28], [403, 447, 29], [445, 428, 30],
  [495, 437, 30], [545, 460, 32], [600, 478, 36], [655, 470, 37], [735, 495, 30], [800, 480, 28], [820, 435, 24], [780, 415, 26], [715, 425, 38],
  [712, 375, 38], [760, 345, 34], [820, 350, 34], [880, 372, 36], [940, 394, 38], [1000, 402, 38], [1060, 404, 38], [1120, 422, 38], [1158, 465, 34],
  [1140, 530, 28], [1090, 562, 20], [1030, 562, 24], [970, 560, 28], [922, 535, 32], [918, 495, 32], [960, 470, 34], [1020, 474, 38], [1090, 500, 44],
  [1160, 540, 48], [1235, 560, 48], [1310, 550, 46], [1370, 515, 40], [1430, 520, 36], [1485, 480, 36], [1508, 420, 34], [1478, 368, 34], [1425, 372, 32],
  [1378, 415, 30], [1382, 350, 30], [1396, 285, 30], [1385, 225, 32], [1362, 160, 34], [1310, 115, 34], [1250, 120, 34], [1248, 185, 46], [1205, 205, 50],
  [1150, 165, 46], [1110, 114, 30],
];

/** O eixo amaciado e repartido em passos iguais. */
const PONTOS = 320;
export const CORPO = (() => {
  const fino: [number, number, number][] = [];
  const em = (i: number) => EIXO[Math.min(EIXO.length - 1, Math.max(0, i))]!;
  for (let i = 0; i < EIXO.length - 1; i++) {
    for (let j = 0; j < 12; j++) {
      const u = j / 12, [a, b, c, d] = [em(i - 1), em(i), em(i + 1), em(i + 2)];
      const curva = (k: 0 | 1 | 2) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3);
      fino.push([curva(0), curva(1), curva(2)]);
    }
  }
  fino.push([...EIXO.at(-1)!]);
  const x = new Float32Array(PONTOS + 1), y = new Float32Array(PONTOS + 1), w = new Float32Array(PONTOS + 1);
  const soma = [0];
  for (let i = 1; i < fino.length; i++) soma.push(soma[i - 1]! + Math.hypot(fino[i]![0] - fino[i - 1]![0], fino[i]![1] - fino[i - 1]![1]));
  const comprimento = soma.at(-1)!;
  for (let i = 0, j = 1; i <= PONTOS; i++) {
    const alvo = (i / PONTOS) * comprimento;
    while (j < fino.length - 1 && soma[j]! < alvo) j++;
    const u = prender((alvo - soma[j - 1]!) / (soma[j]! - soma[j - 1]! || 1)), [a, b] = [fino[j - 1]!, fino[j]!];
    x[i] = a[0] + (b[0] - a[0]) * u;
    y[i] = a[1] + (b[1] - a[1]) * u;
    w[i] = a[2] + (b[2] - a[2]) * u;
  }
  return { x, y, w, comprimento };
})();
/** Em que fração do corpo está cada estrela, da cauda (0) ao olho (1), sem nunca voltar atrás. */
export const ESTRELA_NO_CORPO: readonly number[] = (() => {
  let de = 0;
  return ESTRELAS.map((e, n) => {
    if (n === ESTRELAS.length - 1) return 1;
    let melhor = de, perto = Infinity;
    // Só olha um pouco adiante: as voltas do corpo passam duas vezes pelo mesmo lugar.
    for (let i = de; i <= Math.min(PONTOS, de + 42); i++) {
      const d = Math.hypot(CORPO.x[i]! - e.x, CORPO.y[i]! - e.y);
      if (d < perto) [perto, melhor] = [d, i];
    }
    de = melhor;
    return melhor / PONTOS;
  });
})();

/** De mundo para tela, sem criar objeto por ponto. */
export interface Lugar { x: number; y: number; k: number }
export function lugarDoMundo(p: Pick<PalcoDoAto, 'estrela' | 'escala'>): Lugar {
  const q = p.estrela(0), o = ESTRELAS[0]!;
  return { x: q.x - o.x * p.escala, y: q.y - o.y * p.escala, k: p.escala };
}

/** De mundo para fração da janela, que é o que `reger` pede: ele não recebe o palco. */
export function mundoNaJanela(x: number, y: number) {
  const [a, b] = [estrelaNaJanela(0), estrelaNaJanela(22)], [m, n] = [ESTRELAS[0]!, ESTRELAS[22]!];
  return { x: a.x + ((x - m.x) * (b.x - a.x)) / (n.x - m.x), y: a.y + ((y - m.y) * (b.y - a.y)) / (n.y - m.y) };
}

/** Fachos para `corpoDoDragao` revelar a gravura de `de` a `ate` (frações do corpo). `forca` por ponto. */
export function fachosDoCorpo(de: number, ate: number, forca: (s: number) => number = () => 1) {
  const saida: { x: number; y: number; forca: number; raio: number }[] = [];
  for (let i = 0; i <= PONTOS; i += 9) {
    const s = i / PONTOS;
    if (s < de || s > ate) continue;
    const f = forca(s);
    if (f > 0.01) saida.push({ x: CORPO.x[i]!, y: CORPO.y[i]!, forca: f, raio: 78 + CORPO.w[i]! * 0.9 });
  }
  return saida;
}

// ---------- fogo ----------
interface CoresDoFogo { fora: string; meio: string; miolo: string; brasa: string }
export const FOGO: CoresDoFogo = { fora: '#d6401c', meio: '#ff8f2e', miolo: '#ffe7a6', brasa: '#ff6a2a' };

/** Uma língua no caminho aberto: dois lados em S que se encontram na ponta. `w` meia largura da base, `h` altura, `cai` para onde a ponta pende. */
function lingua(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cai: number, dobra: number, ax: number, ay: number) {
  // (ax, ay) é o eixo da língua, para cima dela; (px, py) o lado.
  const px = -ay, py = ax;
  const X = (l: number, a: number) => x + px * l + ax * a, Y = (l: number, a: number) => y + py * l + ay * a;
  g.moveTo(X(-w, 0), Y(-w, 0));
  g.bezierCurveTo(X(-w * 1.15, h * 0.26), Y(-w * 1.15, h * 0.26), X(dobra - w * 0.62, h * 0.5), Y(dobra - w * 0.62, h * 0.5), X(cai, h), Y(cai, h));
  g.bezierCurveTo(X(dobra + w * 0.3, h * 0.58), Y(dobra + w * 0.3, h * 0.58), X(w * 1.05, h * 0.3), Y(w * 1.05, h * 0.3), X(w, 0), Y(w, 0));
  g.quadraticCurveTo(X(0, -w * 0.9), Y(0, -w * 0.9), X(-w, 0), Y(-w, 0));
}
const CAMADAS = [['fora', 1, 0.7], ['meio', 0.72, 0.85], ['miolo', 0.42, 0.95]] as const;

/** Um pé de fogo: onde nasce a língua, o tamanho dela em px e o calor de 0 a 1. Devolve falso quando ali não arde. */
type PeDeFogo = (i: number, s: { x: number; y: number; h: number; ax: number; ay: number }) => boolean;
const pe = { x: 0, y: 0, h: 0, ax: 0, ay: -1 };
/**
 * Labaredas gravadas: cada língua nasce, lambe o ar e se solta, com o próprio compasso. As de mesma cor se somam numa
 * mancha só, como num bloco de madeira, e por isso o fogo tem desenho em vez de névoa.
 */
export function labaredas(g: CanvasRenderingContext2D, t: number, quantas: number, onde: PeDeFogo, cores: CoresDoFogo = FOGO, alfa = 1) {
  for (const [cor, escala, a] of CAMADAS) {
    g.beginPath();
    for (let i = 0; i < quantas; i++) {
      pe.ax = 0;
      pe.ay = -1;
      if (!onde(i, pe) || pe.h < 1.5) continue;
      const ritmo = 0.42 + 0.4 * acaso(i + 0.37), fase = t / ritmo + acaso(i + 9.1) * 7, n = Math.floor(fase), u = fase - n;
      const sorte = acaso(i * 3.1 + n * 1.73), lado = acaso(i * 1.9 + n * 2.31) * 2 - 1;
      const corpo = Math.sin(Math.PI * u ** 0.62);
      const h = pe.h * (0.4 + 0.95 * sorte * sorte) * corpo * escala, w = pe.h * (0.085 + 0.07 * acaso(i + 4.4)) * (1 - 0.7 * u * u) * Math.min(1, corpo * 1.6) * (0.3 + 0.7 * escala);
      if (h < 1) continue;
      const solta = pe.h * 0.9 * Math.max(0, u - 0.5) ** 1.8;
      const pende = pe.h * (0.26 * lado * u + 0.12 * Math.sin(t * 5.3 + i * 1.7)) * escala, dobra = -pende * 0.7 - pe.h * 0.07 * Math.sin(t * 4.1 + i * 2.9) * escala;
      lingua(g, pe.x + pe.ax * solta, pe.y + pe.ay * solta, w, h, pende, dobra, pe.ax, pe.ay);
    }
    g.fillStyle = cores[cor];
    g.globalAlpha = a * alfa;
    g.fill();
  }
}

/** Quantas línguas cabem no corpo inteiro. */
const LINGUAS = 440;
/** O fogo no corpo do dragão. `calor(s)` diz o quanto arde em cada fração do corpo, de 0 a pouco mais de 1. */
export function fogoNoCorpo(p: PalcoDoAto, t: number, calor: (s: number) => number, cores: CoresDoFogo = FOGO, alfa = 1) {
  const { g } = p, o = lugarDoMundo(p);
  const n = p.leve ? LINGUAS / 2 : LINGUAS;
  // O clarão que o fogo faz em volta, antes do desenho dele.
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i <= PONTOS; i += 10) {
    const c = calor(i / PONTOS);
    if (c > 0.02) brilho(g, o.x + CORPO.x[i]! * o.k, o.y + (CORPO.y[i]! - 14) * o.k, (95 + 70 * c) * o.k, cores.brasa, 0.3 * c * alfa);
  }
  g.globalCompositeOperation = 'source-over';
  labaredas(g, t, n, (i, s) => {
    const u = (i + acaso(i + 0.9)) / n, c = calor(u);
    // O fogo morre rareando, não encolhendo: língua pequena vira gota.
    if (c < 0.04 || acaso(i + 3.7) > c * 1.7) return false;
    const j = Math.min(PONTOS, Math.round(u * PONTOS)), lado = acaso(i + 5.7) * 1.7 - 1;
    // Nasce do lombo, um pouco espalhado; quase sempre da borda de cima.
    s.x = o.x + (CORPO.x[j]! + (acaso(i + 2.2) - 0.5) * CORPO.w[j]!) * o.k;
    s.y = o.y + (CORPO.y[j]! - lado * CORPO.w[j]! * 0.8) * o.k;
    s.h = (44 + CORPO.w[j]! * 2.3) * o.k * c ** 0.5;
    return true;
  }, cores, alfa);
}

/**
 * Fagulhas: cada uma nasce num lugar e num instante, sobe com o ar quente, bamboleia e esfria. `nascer` escreve o
 * lugar e devolve o instante, ou infinito para as que não existem.
 */
export function fagulhas(
  g: CanvasRenderingContext2D, t: number, quantas: number, nascer: (j: number, s: { x: number; y: number }) => number,
  { sobe, vida, cor, alfa = 1, fino = 1.3 }: { sobe: number; vida: number; cor: readonly [string, string]; alfa?: number; fino?: number },
) {
  const s = { x: 0, y: 0 };
  g.lineCap = 'round';
  for (const quente of [0, 1]) {
    g.beginPath();
    for (let j = 0; j < quantas; j++) {
      const em = nascer(j, s), dura = vida * (0.45 + 0.8 * acaso(j + 3.3)), a = t - em;
      if (!(a > 0 && a < dura) || (a / dura < 0.4 ? 0 : 1) === quente) continue;
      const v = sobe * (0.45 + acaso(j + 6.1)), f = 2.2 + 4 * acaso(j + 7.7), l = sobe * 0.16 * (acaso(j + 8.8) + 0.3), deriva = sobe * 0.3 * (acaso(j + 1.4) - 0.5);
      const em1 = (q: number) => s.x + deriva * q + Math.sin(q * f + j) * l * Math.min(1, q * 1.4), em2 = (q: number) => s.y - v * (q - 0.16 * q * q);
      const b = Math.max(0, a - 0.03);
      g.moveTo(em1(b), em2(b));
      g.lineTo(em1(a), em2(a) - 0.4);
    }
    g.strokeStyle = cor[quente ? 0 : 1];
    g.lineWidth = quente ? fino * 1.25 : fino;
    g.globalAlpha = alfa * (quente ? 1 : 0.62);
    g.stroke();
  }
}

/** A estrela apagada do mapa (src/salas/abobada/Estrela.tsx): só o contorno em metal e o ponto no meio. Em raios. */
const APAGADA = new Path2D(`M${Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 ? 0.21 : i % 4 ? 0.5 : 0.94, a = (i * Math.PI) / 8;
  return `${r * Math.sin(a)} ${-r * Math.cos(a)}`;
}).join('L')}Z`);
/** Apagada, a rosa ocupa só esta parte do lugar da estrela (`.abobada-rosa` em abobada.css). */
export const APAGADA_MENOR = 0.74;
/** O dragão como o mapa o deixa nestas fases: estrelas em contorno e linhas em pontos, um maior a cada quatro. */
export function mapaApagado(p: PalcoDoAto, estrelas: number, linhas = estrelas) {
  const { g, cores } = p;
  g.strokeStyle = g.fillStyle = cores.metal;
  if (linhas > 0.004) {
    g.lineCap = 'round';
    g.globalAlpha = linhas;
    linhasDoDragao(p, () => 1, (a, b) => {
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      for (const [grosso, cada] of [[1.6, 9.5], [3.2, 38]] as const) {
        g.lineWidth = grosso;
        g.setLineDash([0.1, cada - 0.1]);
        g.stroke();
      }
    });
    g.setLineDash([]);
  }
  if (estrelas <= 0.004) return;
  g.lineJoin = 'round';
  g.lineWidth = 0.06;
  for (const n of p.lugares) {
    const q = p.estrela(n), raio = raioNoMapa(n, p.escala) * APAGADA_MENOR;
    g.save();
    g.translate(q.x, q.y);
    g.scale(raio, raio);
    g.fillStyle = cores.fundo;
    g.globalAlpha = estrelas * 0.72;
    g.fill(APAGADA);
    g.fillStyle = cores.metal;
    g.globalAlpha = estrelas;
    g.stroke(APAGADA);
    g.beginPath();
    g.arc(0, 0, 0.08, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}

/** De quantos em quantos quadros se ensaia, e quantos se espera antes, para a gravura chegar. */
const FOLGA_DO_ENSAIO = 8, ESPERA_DO_ENSAIO = 24;
/**
 * Ensaia os instantes pesados no começo do prelúdio e apaga antes de alguém ver. A primeira vez de cada pincel, cor e
 * imagem custa à placa de vídeo um engasgo de mais de cem milissegundos: melhor aqui que no meio do golpe.
 */
export function ensaiar(instantes: readonly number[], desenhar: Ato['desenhar']): Ato['desenhar'] {
  let quadro = 0;
  return (t, p) => {
    const vez = (quadro++ - ESPERA_DO_ENSAIO) / FOLGA_DO_ENSAIO;
    if (t < -1 && vez in instantes) {
      const { g, largura, altura } = p;
      g.save();
      desenhar(instantes[vez]!, p);
      g.restore();
      // Em duas metades: apagada de uma vez só, a tela nem chegaria a ser pintada.
      g.clearRect(0, 0, largura, altura / 2);
      g.clearRect(0, altura / 2, largura, altura / 2);
    }
    desenhar(t, p);
  };
}
