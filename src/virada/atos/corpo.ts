import { ESTRELAS } from '@/dados/constelacao';
import { acaso, aoLargar, type Ato, mesa, type PalcoDoAto, prender } from '../ato';
import { telaDoAto } from '../enquadre';
import { brilho, estrelaNaJanela, estrelaPronta, linhasDoDragao, pontilhado, raioNoMapa } from './comum';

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
  // (ax, ay) é o eixo da língua, para cima dela; (-ay, ax) o lado. Por extenso: são mais de mil por quadro.
  const w1 = w * 1.15, w2 = dobra - w * 0.62, w3 = dobra + w * 0.3, w4 = w * 1.05, h1 = h * 0.26, h2 = h * 0.5, h3 = h * 0.58, h4 = h * 0.3;
  const x0 = x + ay * w, y0 = y - ax * w, xp = x - ay * cai + ax * h, yp = y + ax * cai + ay * h;
  g.moveTo(x0, y0);
  g.bezierCurveTo(x + ay * w1 + ax * h1, y - ax * w1 + ay * h1, x - ay * w2 + ax * h2, y + ax * w2 + ay * h2, xp, yp);
  g.bezierCurveTo(x - ay * w3 + ax * h3, y + ax * w3 + ay * h3, x - ay * w4 + ax * h4, y + ax * w4 + ay * h4, x - ay * w, y + ax * w);
  g.quadraticCurveTo(x - ax * w * 0.9, y - ay * w * 0.9, x0, y0);
}
const CAMADAS = [['fora', 1, 0.7], ['meio', 0.72, 0.85], ['miolo', 0.42, 0.95]] as const;

/** Um pé de fogo: onde nasce a língua, o tamanho dela em px e o calor de 0 a 1. Devolve falso quando ali não arde. */
type PeDeFogo = (i: number, s: { x: number; y: number; h: number; ax: number; ay: number }) => boolean;
const pe = { x: 0, y: 0, h: 0, ax: 0, ay: -1 };
/** Os sorteios de cada língua e a forma dela neste quadro, para as três camadas usarem a mesma conta. */
const [RITMO, FASE, LARGO] = [mesa(0.37), mesa(9.1), mesa(4.4)];
const CAMPOS = 8, formas = new Float32Array(RITMO.length * CAMPOS);
let fornalha: HTMLCanvasElement | null = null, acesa = 0;
/** Quanto uma imagem do fogo dura num aparelho que sofre, em segundos, e quantos pontos ela tem para cada ponto da tela. */
const DURA_A_CHAMA = 0.03, RALA = 0.6;
/**
 * Labaredas gravadas: cada língua nasce, lambe o ar e se solta, com o próprio compasso. As de mesma cor se somam numa
 * mancha só, como num bloco de madeira, e por isso o fogo tem desenho em vez de névoa.
 */
export function labaredas(p: PalcoDoAto, t: number, quantas: number, onde: PeDeFogo, cores: CoresDoFogo = FOGO, alfa = 1) {
  if (!p.leve) return lamber(p.g, t, quantas, onde, cores, alfa);
  // Centenas de línguas em curva são o que há de mais caro para a placa integrada. Numa camada mais rala, refeita quadro sim,
  // quadro não, a chama continua viva e custa um quarto.
  const k = telaDoAto().dpr * RALA, l = Math.ceil(p.largura * k), a = Math.ceil(p.altura * k);
  fornalha ??= document.createElement('canvas');
  const outra = fornalha.width !== l || fornalha.height !== a;
  if (outra) [fornalha.width, fornalha.height] = [l, a];
  if (outra || t < acesa || t - acesa >= DURA_A_CHAMA) {
    acesa = t;
    const c = fornalha.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, l, a);
    c.setTransform(k, 0, 0, k, 0, 0);
    lamber(c, t, quantas, onde, cores, 1);
  }
  p.g.globalAlpha = alfa;
  p.g.drawImage(fornalha, 0, 0, l / k, a / k);
}
aoLargar(() => (fornalha = null));
function lamber(g: CanvasRenderingContext2D, t: number, quantas: number, onde: PeDeFogo, cores: CoresDoFogo, alfa: number) {
  let fim = 0;
  for (let i = 0; i < quantas; i++) {
    pe.ax = 0;
    pe.ay = -1;
    if (!onde(i, pe) || pe.h < 1.5) continue;
    const ritmo = 0.42 + 0.4 * RITMO[i]!, fase = t / ritmo + FASE[i]! * 7, n = Math.floor(fase), u = fase - n;
    const sorte = acaso(i * 3.1 + n * 1.73), lado = acaso(i * 1.9 + n * 2.31) * 2 - 1;
    const corpo = Math.sin(Math.PI * u ** 0.62), alta = pe.h * (0.4 + 0.95 * sorte * sorte) * corpo;
    if (alta < 1) continue;
    const solta = pe.h * 0.9 * Math.max(0, u - 0.5) ** 1.8, pende = pe.h * (0.26 * lado * u + 0.12 * Math.sin(t * 5.3 + i * 1.7));
    formas[fim] = pe.x + pe.ax * solta;
    formas[fim + 1] = pe.y + pe.ay * solta;
    formas[fim + 2] = pe.h * (0.085 + 0.07 * LARGO[i]!) * (1 - 0.7 * u * u) * Math.min(1, corpo * 1.6);
    formas[fim + 3] = alta;
    formas[fim + 4] = pende;
    formas[fim + 5] = -pende * 0.7 - pe.h * 0.07 * Math.sin(t * 4.1 + i * 2.9);
    formas[fim + 6] = pe.ax;
    formas[fim + 7] = pe.ay;
    fim += CAMPOS;
  }
  const f = formas;
  for (const [cor, escala, a] of CAMADAS) {
    g.beginPath();
    for (let k = 0; k < fim; k += CAMPOS) {
      if (f[k + 3]! * escala < 1) continue;
      lingua(g, f[k]!, f[k + 1]!, f[k + 2]! * (0.3 + 0.7 * escala), f[k + 3]! * escala, f[k + 4]! * escala, f[k + 5]! * escala, f[k + 6]!, f[k + 7]!);
    }
    g.fillStyle = cores[cor];
    g.globalAlpha = a * alfa;
    g.fill();
  }
}

/** Quantas línguas cabem no corpo inteiro. */
const LINGUAS = 440;
const [ESPALHA, RAREIA, BORDA, DESVIO] = [mesa(0.9), mesa(3.7), mesa(5.7), mesa(2.2)];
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
  labaredas(p, t, n, (i, s) => {
    const u = (i + ESPALHA[i]!) / n, c = calor(u);
    // O fogo morre rareando, não encolhendo: língua pequena vira gota.
    if (c < 0.04 || RAREIA[i]! > c * 1.7) return false;
    const j = Math.min(PONTOS, Math.round(u * PONTOS)), lado = BORDA[i]! * 1.7 - 1;
    // Nasce do lombo, um pouco espalhado; quase sempre da borda de cima.
    s.x = o.x + (CORPO.x[j]! + (DESVIO[i]! - 0.5) * CORPO.w[j]!) * o.k;
    s.y = o.y + (CORPO.y[j]! - lado * CORPO.w[j]! * 0.8) * o.k;
    s.h = (44 + CORPO.w[j]! * 2.3) * o.k * c ** 0.5;
    return true;
  }, cores, alfa);
}

const [DURA, VELOZ, TREME, LONGE, VENTO] = [mesa(3.3), mesa(6.1), mesa(7.7), mesa(8.8), mesa(1.4)];
let nascidas = new Float32Array(0);
/**
 * Fagulhas: cada uma nasce num lugar e num instante, sobe com o ar quente, bamboleia e esfria. `nascer` escreve o
 * lugar e devolve o instante, ou infinito para as que não existem.
 */
export function fagulhas(
  g: CanvasRenderingContext2D, t: number, quantas: number, nascer: (j: number, s: { x: number; y: number }) => number,
  { sobe, vida, cor, alfa = 1, fino = 1.3 }: { sobe: number; vida: number; cor: readonly [string, string]; alfa?: number; fino?: number },
) {
  const s = { x: 0, y: 0 };
  const quando = nascidas.length < quantas * 4 ? (nascidas = new Float32Array(quantas * 4)) : nascidas;
  // Uma volta só decide quem está no ar; as outras duas só riscam.
  let vivas = 0;
  for (let j = 0; j < quantas; j++) {
    const a = t - nascer(j, s);
    if (!(a > 0 && a < vida * (0.45 + 0.8 * DURA[j]!))) continue;
    quando[vivas] = j;
    quando[vivas + 1] = a;
    quando[vivas + 2] = s.x;
    quando[vivas + 3] = s.y;
    vivas += 4;
  }
  g.lineCap = 'square';
  for (const quente of [0, 1]) {
    g.strokeStyle = cor[quente ? 0 : 1];
    g.lineWidth = quente ? fino * 1.25 : fino;
    g.globalAlpha = alfa * (quente ? 1 : 0.62);
    for (let i = 0; i < vivas; i += 4) {
      const j = quando[i]!, a = quando[i + 1]!;
      if ((a / (vida * (0.45 + 0.8 * DURA[j]!)) < 0.4 ? 0 : 1) === quente) continue;
      const v = sobe * (0.45 + VELOZ[j]!), f = 2.2 + 4 * TREME[j]!, l = sobe * 0.16 * (LONGE[j]! + 0.3), deriva = sobe * 0.3 * (VENTO[j]! - 0.5), x = quando[i + 2]!, y = quando[i + 3]!;
      const b = Math.max(0, a - 0.03);
      // Uma linha por vez: a placa integrada sofre com cem num caminho só, e nem sente cem caminhos de uma.
      g.beginPath();
      g.moveTo(x + deriva * b + Math.sin(b * f + j) * l * Math.min(1, b * 1.4), y - v * (b - 0.16 * b * b));
      g.lineTo(x + deriva * a + Math.sin(a * f + j) * l * Math.min(1, a * 1.4), y - v * (a - 0.16 * a * a) - 0.4);
      g.stroke();
    }
  }
  g.lineCap = 'round';
}

/** A estrela apagada do mapa (src/salas/abobada/Estrela.tsx): só o contorno em metal e o ponto no meio. Em raios. */
const APAGADA = new Path2D(`M${Array.from({ length: 16 }, (_, i) => {
  const r = i % 2 ? 0.21 : i % 4 ? 0.5 : 0.94, a = (i * Math.PI) / 8;
  return `${r * Math.sin(a)} ${-r * Math.cos(a)}`;
}).join('L')}Z`);
/** Apagada, a rosa ocupa só esta parte do lugar da estrela (`.abobada-rosa` em abobada.css). */
export const APAGADA_MENOR = 0.74;
const PONTOS_DO_MAPA = [[1.6, 9.5], [3.2, 38]] as const;
/** O dragão como o mapa o deixa nestas fases: estrelas em contorno e linhas em pontos, um maior a cada quatro. */
export function mapaApagado(p: PalcoDoAto, estrelas: number, linhas = estrelas) {
  const { g, cores } = p;
  g.strokeStyle = g.fillStyle = cores.metal;
  if (linhas > 0.004) {
    g.globalAlpha = linhas;
    linhasDoDragao(p, () => 1, (a, b) => pontilhado(g, a, b, PONTOS_DO_MAPA));
  }
  if (estrelas <= 0.004) return;
  g.globalAlpha = estrelas;
  for (const n of p.lugares) {
    const q = p.estrela(n), raio = raioNoMapa(n, p.escala) * APAGADA_MENOR;
    g.drawImage(estrelaPronta(`apagada${cores.fundo}${cores.metal}`, raio * telaDoAto().dpr, (c) => {
      c.lineJoin = 'round';
      c.lineWidth = 0.06;
      c.fillStyle = cores.fundo;
      c.globalAlpha = 0.72;
      c.fill(APAGADA);
      c.fillStyle = c.strokeStyle = cores.metal;
      c.globalAlpha = 1;
      c.stroke(APAGADA);
      c.beginPath();
      c.arc(0, 0, 0.08, 0, Math.PI * 2);
      c.fill();
    }), q.x - raio, q.y - raio, raio * 2, raio * 2);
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
