import { medidas } from '@/ceu/contrato';
import { sorteio } from '@/ceu/gl';
import { aoLargar, type PalcoDoAto } from '../ato';
import { enquadrar, telaDoAto } from '../enquadre';

/**
 * A crista da serra de trás, a mesma que o céu desenha (`serraLonge` em src/ceu/sombras.ts): a luz que nasce atrás dela,
 * o sol que sai e quem está de pé no alto precisam saber onde ela passa, ponto a ponto.
 */

/** Linhas do ruído do céu que a crista lê; o resto da placa não interessa. */
const LINHAS_LIDAS = 39;
let placa: Uint8Array | null = null;
function ruido(x: number, y: number): number {
  if (!placa) {
    const s = sorteio(22);
    placa = new Uint8Array(256 * LINHAS_LIDAS);
    // A placa do céu tem quatro canais; aqui só o vermelho.
    for (let i = 0; i < placa.length; i++) {
      placa[i] = s() * 256;
      s(); s(); s();
    }
  }
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [u, v] = [x - i, y - j];
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  const em = (a: number, b: number) => placa![((j + b) & 255) * 256 + ((i + a) & 255)]!;
  return ((em(0, 0) * (1 - u) + em(1, 0) * u) * (1 - v) + (em(0, 1) * (1 - u) + em(1, 1) * u) * v) / 255;
}
function altura(x: number): number {
  const n = 1 - Math.abs(2 * ruido(x * 2.3 + 3.2, 8.5) - 1), m = 1 - Math.abs(2 * ruido(x * 6.1 + 1.7, 21.5) - 1);
  return 0.012 + 0.082 * n * n + 0.034 * m * m * (0.35 + n) + 0.01 * ruido(x * 19, 33.5) + 0.004 * ruido(x * 61, 37.5);
}

/** Um ponto da crista a cada tantos px. */
const PASSO = 3;
let feita = { largura: 0, altura: 0, y: new Float32Array(0), alto: 0 };
/** Alturas da crista em px, a partir do horizonte, de PASSO em PASSO. */
function crista(largura: number, alturaDaTela: number): Float32Array {
  if (feita.largura === largura && feita.altura === alturaDaTela) return feita.y;
  const cam = (enquadrar(largura, alturaDaTela).ceu.camera.x - 800) / 1000;
  const y = new Float32Array(Math.ceil(largura / PASSO) + 1);
  for (let i = 0; i < y.length; i++) y[i] = altura((i * PASSO - largura / 2) / alturaDaTela + 0.8 + cam * 0.07) * alturaDaTela;
  feita = { largura, altura: alturaDaTela, y, alto: Math.max(...y) };
  return y;
}
type Tela = Pick<PalcoDoAto, 'largura' | 'altura'>;
/** Onde a crista passa em `x`, em px. */
export function serraEm(p: Tela, x: number): number {
  const y = crista(p.largura, p.altura), i = Math.min(y.length - 1.001, Math.max(0, x / PASSO)), k = Math.floor(i);
  return medidas.horizonte * p.altura - (y[k]! + (y[k + 1]! - y[k]!) * (i - k));
}
/** O ponto mais alto entre dois `x`. */
export function picoEntre(p: Tela, a: number, b: number) {
  let x = a;
  for (let i = a; i <= b; i += PASSO) if (serraEm(p, i) < serraEm(p, x)) x = i;
  return { x, y: serraEm(p, x) };
}
/** Traça a crista entre dois `x`, como `lineTo`. */
export function tracarSerra(g: CanvasRenderingContext2D, p: Tela, a = 0, b = p.largura, sobe = 0) {
  const y = crista(p.largura, p.altura), chao = medidas.horizonte * p.altura - sobe;
  g.lineTo(a, serraEm(p, a) - sobe);
  for (let i = Math.floor(a / PASSO) + 1; i * PASSO < b && i < y.length; i++) g.lineTo(i * PASSO, chao - y[i]!);
  g.lineTo(b, serraEm(p, b) - sobe);
}

// ---------- a serra já recortada ----------
/** Um pedaço de tela pronto e onde ele vai, em px do CSS. */
interface Tira { tela: HTMLCanvasElement; x: number; y: number; l: number; a: number }
const tiras = new Map<string, Tira>();
let dasTiras = '', camada: HTMLCanvasElement | null = null;
/** Grava uma tira do que não muda durante o ato. Outra janela ou outra nitidez, outras tiras. */
export function gravarTira(nome: string, p: Tela, [x, y, l, a]: readonly [number, number, number, number], desenhar: (g: CanvasRenderingContext2D) => void): Tira {
  const { dpr } = telaDoAto(), de = `${p.largura} ${p.altura} ${medidas.horizonte} ${dpr}`;
  if (de !== dasTiras) tiras.clear();
  dasTiras = de;
  let t = tiras.get(nome);
  if (t) return t;
  const tela = document.createElement('canvas');
  [tela.width, tela.height] = [Math.ceil(l * dpr), Math.ceil(a * dpr)];
  const g = tela.getContext('2d')!;
  g.scale(dpr, dpr);
  g.translate(-x, -y);
  desenhar(g);
  t = { tela, x, y, l: tela.width / dpr, a: tela.height / dpr };
  tiras.set(nome, t);
  return t;
}
aoLargar(() => {
  tiras.clear();
  camada = null;
});
/** Do ponto mais alto da crista até o horizonte. Dali para baixo é tudo terra. */
function faixa(p: Tela, folga: number): [number, number, number, number] {
  crista(p.largura, p.altura);
  const chao = medidas.horizonte * p.altura, topo = Math.floor(chao - feita.alto) - folga;
  return [0, topo, p.largura, Math.ceil(chao) - topo + folga];
}
const terra = (p: Tela, cor: string) => gravarTira(`terra ${cor}`, p, faixa(p, 0), (g) => {
  g.fillStyle = cor;
  g.beginPath();
  g.moveTo(0, p.altura);
  tracarSerra(g, p);
  g.lineTo(p.largura, p.altura);
  g.fill();
});
/** A terra inteira de uma cor só, com a transparência de quem chama. */
export function cobrirATerra(g: CanvasRenderingContext2D, p: Tela, cor: string) {
  const { tela, x, y, l, a } = terra(p, cor);
  g.drawImage(tela, x, y, l, a);
  g.fillStyle = cor;
  g.fillRect(0, y + a, p.largura, p.altura - y - a);
}
/** Risca a crista entre dois `x`, com a transparência de quem chama. Quatrocentos pontos por traço, a cada quadro, a placa integrada não aguenta. */
export function riscarACrista(g: CanvasRenderingContext2D, p: Tela, cor: string, grosso: number, de = 0, ate = p.largura) {
  const [i, f] = [Math.max(0, de), Math.min(p.largura, ate)];
  if (f - i < 1) return;
  const { tela, y, a } = gravarTira(`crista ${cor} ${grosso}`, p, faixa(p, Math.ceil(grosso)), (c) => {
    c.strokeStyle = cor;
    c.lineWidth = grosso;
    c.lineJoin = 'round';
    c.beginPath();
    tracarSerra(c, p);
    c.stroke();
  }), { dpr } = telaDoAto();
  g.drawImage(tela, i * dpr, 0, (f - i) * dpr, tela.height, i, y, f - i, a);
}

/**
 * Desenha por trás da serra: numa camada à parte, de que se apaga a terra. O recorte por caminho diria o mesmo, mas a placa integrada
 * o refaz ponto a ponto no processador, para a tela inteira, em cada quadro. `caixa` é onde o desenho cabe; `frente`, o que o cobre, se não for a serra.
 */
export function atrasDaSerra(p: PalcoDoAto, caixa: { x: number; y: number; raio: number }, desenhar: (g: CanvasRenderingContext2D) => void, frente = terra(p, '#000')) {
  const { dpr } = telaDoAto(), fim = frente.y + frente.a;
  const x0 = Math.max(0, Math.floor(caixa.x - caixa.raio)), y0 = Math.max(0, Math.floor(caixa.y - caixa.raio));
  // Para baixo, nunca além da serra: o último pixel, coberto pela metade, deixaria um fio de luz no chão.
  const l = Math.ceil((Math.min(p.largura, caixa.x + caixa.raio) - x0) * dpr), a = Math.floor((Math.min(fim, caixa.y + caixa.raio) - y0) * dpr);
  if (l <= 0 || a <= 0) return;
  camada ??= document.createElement('canvas');
  // Só cresce: mudar de tamanho a cada quadro custaria uma camada nova por quadro.
  if (camada.width < l) camada.width = l;
  if (camada.height < a) camada.height = a;
  const c = camada.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, l + 1, a + 1);
  c.setTransform(dpr, 0, 0, dpr, -x0 * dpr, -y0 * dpr);
  c.save();
  desenhar(c);
  c.restore();
  c.globalCompositeOperation = 'destination-out';
  c.globalAlpha = 1;
  c.drawImage(frente.tela, frente.x, frente.y, frente.l, frente.a);
  p.g.globalAlpha = 1;
  p.g.globalCompositeOperation = 'source-over';
  p.g.drawImage(camada, 0, 0, l, a, x0, y0, l / dpr, a / dpr);
}
