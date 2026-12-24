import metalUrl from '@/carta/arte/verso-metal.svg';
import versoUrl from '@/carta/arte/verso.svg';
import { ESTRELAS, GRAVURA_DRAGAO, LINHAS } from '@/dados/constelacao';
import { escalaDe, paraTela, type Ponto } from '@/ceu/projecao';
import { aoLargar, lerpar, type PalcoDoAto } from '../ato';
import { enquadrar, telaDoAto } from '../enquadre';

/** Brilhos prontos por cor: desenhar uma imagem custa muito menos que um degradê por quadro. */
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(cor: string): HTMLCanvasElement {
  let s = sprites.get(cor);
  if (s) return s;
  s = document.createElement('canvas');
  s.width = s.height = 128;
  const g = s.getContext('2d')!;
  const d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  d.addColorStop(0, cor);
  d.addColorStop(0.16, `color-mix(in oklab, ${cor} 62%, transparent)`);
  d.addColorStop(0.42, `color-mix(in oklab, ${cor} 17%, transparent)`);
  d.addColorStop(1, 'transparent');
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
  if (sprites.size > 40) sprites.clear();
  sprites.set(cor, s);
  return s;
}
/** Halo macio. Use com `globalCompositeOperation = 'lighter'` de noite. */
export function brilho(g: CanvasRenderingContext2D, x: number, y: number, raio: number, cor: string, alfa = 1) {
  if (alfa <= 0.003 || raio <= 0) return;
  g.globalAlpha = Math.min(1, alfa);
  g.drawImage(sprite(cor), x - raio, y - raio, raio * 2, raio * 2);
}

/** A rosa de oito pontas do mapa (src/salas/abobada/Estrela.tsx), para a estrela da virada ser a mesma que fica depois. */
const PONTAS = [0, 90, 180, 270].map((a) => ({ a, r: 0.94 })).concat([45, 135, 225, 315].map((a) => ({ a, r: 0.5 })));
const pt = (r: number, a: number): [number, number] => [r * Math.sin((a * Math.PI) / 180), -r * Math.cos((a * Math.PI) / 180)];
/** As facetas de cada lado das pontas: a clara e a escura. */
const FACETAS = ([1, -1] as const).map((lado) => PONTAS.map((p) => [pt(p.r, p.a), pt(0.21, p.a + 22.5 * lado)] as const));
function talharRosa(g: CanvasRenderingContext2D, clara: string, escura: string, alfa: number) {
  for (const [i, facetas] of FACETAS.entries()) {
    g.globalAlpha = Math.min(1, i ? alfa * 0.75 : alfa);
    g.fillStyle = i ? escura : clara;
    g.beginPath();
    for (const [a, b] of facetas) {
      g.moveTo(0, 0);
      g.lineTo(a[0], a[1]);
      g.lineTo(b[0], b[1]);
      g.closePath();
    }
    g.fill();
  }
}
/**
 * Rosas prontas por par de cores e por tamanho. Uma ponta é um polígono côncavo: vinte e três delas por quadro, refeitas a cada
 * quadro, custavam à placa integrada mais que todo o resto do ato. O sprite nunca encolhe mais que um terço, e fica nítido.
 */
const rosas = new Map<string, HTMLCanvasElement>();
const MAIOR_ROSA = 144;
/** A estrela de `raio` pontos de tela, gravada uma vez no tamanho logo acima. `desenhar` trabalha em raios. */
export function estrelaPronta(nome: string, raio: number, desenhar: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let lado = 8;
  while (lado < raio) lado = Math.ceil(lado * 1.5);
  const chave = `${lado}${nome}`;
  let s = rosas.get(chave);
  if (s) return s;
  s = document.createElement('canvas');
  s.width = s.height = lado * 2;
  const g = s.getContext('2d')!;
  g.translate(lado, lado);
  g.scale(lado, lado);
  desenhar(g);
  // As cores da hora passam em oito degraus: sem teto, cada virada deixaria dezenas para trás.
  if (rosas.size > 60) rosas.clear();
  rosas.set(chave, s);
  return s;
}
export function rosa(g: CanvasRenderingContext2D, x: number, y: number, raio: number, clara: string, escura: string, alfa = 1, giro = 0) {
  if (alfa <= 0.003 || raio <= 0) return;
  const naTela = raio * telaDoAto().dpr;
  g.save();
  g.translate(x, y);
  if (giro) g.rotate(giro);
  // Raio menor que um px é arte sendo gravada noutra escala.
  if (naTela > MAIOR_ROSA || raio < 1) {
    g.scale(raio, raio);
    talharRosa(g, clara, escura, alfa);
  } else {
    g.globalAlpha = Math.min(1, alfa);
    g.drawImage(estrelaPronta(clara + escura, naTela, (c) => talharRosa(c, clara, escura, 1)), -raio, -raio, raio * 2, raio * 2);
  }
  g.restore();
}
/** O raio com que o mapa desenha a estrela `n`, em px (ver `raioDe` e `--k` em src/salas/abobada/Mapa.tsx). */
export const raioNoMapa = (n: number, escala: number) =>
  (13 + ESTRELAS[n]!.brilho * 9) * Math.min(1.75, Math.max(0.74, Math.sqrt(escala / 0.8)));

/** Comprimento acumulado da espinha do dragão, em unidades de mundo, da cauda (0) ao olho. */
export const ESPINHA: readonly number[] = ESTRELAS.reduce<number[]>((s, e, i) => {
  const a = ESTRELAS[i - 1];
  s.push(a ? s[i - 1]! + Math.hypot(e.x - a.x, e.y - a.y) : 0);
  return s;
}, []);
/** Pontos na tela da espinha entre duas frações do comprimento, prontos para `moveTo` e `lineTo`. */
export function trechoDaEspinha(estrela: (n: number) => Ponto, de: number, ate: number): Ponto[] {
  const total = ESPINHA.at(-1)!, [a, b] = [de * total, ate * total];
  const saida: Ponto[] = [];
  for (let i = 1; i < ESPINHA.length; i++) {
    const [ini, fim] = [ESPINHA[i - 1]!, ESPINHA[i]!];
    if (fim <= a || ini >= b) continue;
    const [p, q] = [estrela(i - 1), estrela(i)];
    const em = (d: number) => ({ x: p.x + ((q.x - p.x) * (d - ini)) / (fim - ini), y: p.y + ((q.y - p.y) * (d - ini)) / (fim - ini) });
    if (!saida.length) saida.push(em(Math.max(a, ini)));
    saida.push(em(Math.min(b, fim)));
  }
  return saida;
}

// ---------- buril ----------
/** Engrossa no meio e morre nas pontas, como o buril entra e sai do cobre. */
const BURIL = (u: number) => Math.sin(Math.PI * u);
/** Cabeça grossa, cauda que some: o rastro de quem passou. O fim da lista é a cabeça. */
export const CAUDA = (u: number) => u * u;
/** Largura, em px, de que passa um traço a ser recortado inteiro: emendado, ele mostraria os degraus. Um traço ralo esconde melhor. */
const LARGO = 5, LARGO_E_RALO = 18, RALO = 0.35;
/** Em quantos pedaços se parte um traço de poucos pontos: é o que dá a espessura viva. Um traço curto, num a cada tantos px. */
const PEDACOS = 8, CURTO = 5;
/**
 * Um traço de espessura viva pelos pontos dados. Usa `fillStyle` e `globalAlpha` de quem chama, e mexe em `strokeStyle`, `lineWidth` e `lineCap`.
 * Vai em pedacinhos retos, cada um da sua largura: linha reta a placa integrada desenha de graça, e um polígono côncavo ela recorta no processador, um por um.
 */
export function risco(g: CanvasRenderingContext2D, pontos: readonly Ponto[], grosso: number, perfil: (u: number) => number = BURIL) {
  const n = pontos.length - 1;
  if (n < 1) return;
  if (grosso > (g.globalAlpha > RALO ? LARGO : LARGO_E_RALO)) return entalhe(g, pontos, grosso, perfil);
  g.strokeStyle = g.fillStyle;
  g.lineCap = 'butt';
  let a = pontos[0]!;
  const longo = Math.hypot(pontos[1]!.x - a.x, pontos[1]!.y - a.y) * n;
  const partes = Math.max(1, Math.ceil(Math.min(PEDACOS, longo / CURTO) / n)), cheio = g.globalAlpha > 0.97 && g.globalCompositeOperation === 'source-over';
  let x0 = a.x, y0 = a.y, de = perfil(0);
  for (let i = 0; i < n; i++) {
    const b = pontos[i + 1]!, ate = perfil((i + 1) / n), l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    for (let j = 1; j <= partes; j++) {
      const x = a.x + ((b.x - a.x) * j) / partes, y = a.y + ((b.y - a.y) * j) / partes, w = grosso * lerpar(de, ate, (j - 0.5) / partes);
      if (w > 0.04) {
        // Opaco, um pedaço entra um pouco no outro e a emenda some; de outro jeito, a sobra apareceria como conta de colar.
        const sobra = cheio ? Math.min(w * 0.3, l) / l : 0, dx = (b.x - a.x) * sobra, dy = (b.y - a.y) * sobra;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(x0 - dx, y0 - dy);
        g.lineTo(x + dx, y + dy);
        g.stroke();
      }
      x0 = x;
      y0 = y;
    }
    a = b;
    de = ate;
  }
}
/** O mesmo traço num recorte só, sem emenda: para o que é largo e para as artes gravadas uma vez. */
export function entalhe(g: CanvasRenderingContext2D, pontos: readonly Ponto[], grosso: number, perfil: (u: number) => number = BURIL) {
  const n = pontos.length - 1;
  if (n < 1) return;
  g.beginPath();
  for (const lado of [1, -1]) {
    for (let j = 0; j <= n; j++) {
      const i = lado > 0 ? j : n - j;
      const a = pontos[Math.max(0, i - 1)]!, b = pontos[Math.min(n, i + 1)]!, c = pontos[i]!;
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      const meia = (grosso / 2) * perfil(i / n) * lado;
      g.lineTo(c.x - (dy / l) * meia, c.y + (dx / l) * meia);
    }
  }
  g.fill();
}
/** Ponto de uma cúbica de Bézier. */
export function cubica(a: Ponto, b: Ponto, c: Ponto, d: Ponto, u: number): Ponto {
  const v = 1 - u, [k0, k1, k2, k3] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
  return { x: a.x * k0 + b.x * k1 + c.x * k2 + d.x * k3, y: a.y * k0 + b.y * k1 + c.y * k2 + d.y * k3 };
}
/** Riscos curtos em volta de um golpe de luz, como a gravura marca um brilho. `k` vai de 0 a 1. */
export function faiscas(g: CanvasRenderingContext2D, x: number, y: number, raio: number, k: number, quantas = 8, giro = 0) {
  if (k <= 0 || k >= 1) return;
  const sai = 1 - (1 - k) ** 3, resto = (1 - k) ** 1.5;
  g.strokeStyle = g.fillStyle;
  g.lineCap = 'butt';
  for (let i = 0; i < quantas; i++) {
    const a = giro + (i / quantas) * Math.PI * 2, longo = i % 2 ? 0.6 : 1, c = Math.cos(a), s = Math.sin(a);
    const r0 = raio * (0.5 + sai * longo), l = raio * 0.75 * longo * resto;
    // Um losango comprido, em quatro pedaços retos.
    for (const [de, ate, w] of LOSANGO) {
      g.lineWidth = raio * 0.09 * resto * w;
      g.beginPath();
      g.moveTo(x + c * (r0 + l * de), y + s * (r0 + l * de));
      g.lineTo(x + c * (r0 + l * ate), y + s * (r0 + l * ate));
      g.stroke();
    }
  }
}
const LOSANGO = [[0, 0.16, 0.27], [0.16, 0.44, 0.84], [0.44, 0.7, 0.61], [0.7, 0.96, 0.24]] as const;

/** Uma linha de pontos redondos, um a cada `cada` px. Deitada no eixo e com traço de comprimento zero, a placa a desenha de uma vez; de outro jeito, ponto por ponto. */
export function pontilhado(g: CanvasRenderingContext2D, a: Ponto, b: Ponto, pontos: readonly (readonly [grosso: number, cada: number])[]) {
  g.save();
  g.translate(a.x, a.y);
  g.rotate(Math.atan2(b.y - a.y, b.x - a.x));
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(Math.hypot(b.x - a.x, b.y - a.y), 0);
  for (const [grosso, cada] of pontos) {
    g.lineWidth = grosso;
    g.setLineDash([0, cada]);
    g.stroke();
  }
  g.restore();
}

// ---------- o dragão ----------
const doCeu = () => {
  const { largura, altura } = telaDoAto();
  return enquadrar(largura, altura).ceu;
};
/** Onde a estrela `n` cai, em fração da janela: `reger` não recebe o palco, e o enquadre da virada é sempre o mesmo. */
export function estrelaNaJanela(n: number): Ponto {
  const { camera, margens } = doCeu(), { largura, altura } = telaDoAto();
  const q = paraTela(camera, { largura, altura, margens }, ESTRELAS[n]!);
  return { x: q.x / largura, y: q.y / altura };
}
/** O disco da lua da virada, em px. `raio` é o `luaRaio` da hora em src/ceu/paletas.ts. */
export function luaNaTela(largura: number, altura: number, raio: number) {
  const onde = doCeu().astroEm ?? { x: 0.5, y: 0.2 };
  return { x: onde.x * largura, y: onde.y * altura, raio: raio * 0.79 * Math.sqrt(largura / altura) * altura };
}

/** As linhas do dragão como o mapa as risca: não encostam na rosa. `quanto(i)` é o tanto já traçado de cada uma, da cauda para a cabeça. */
export function linhasDoDragao(
  p: Pick<PalcoDoAto, 'g' | 'estrela' | 'escala' | 'lugares'>, quanto: (i: number, a: number, b: number) => number,
  traco: (a: Ponto, b: Ponto, i: number, u: number) => void,
) {
  LINHAS.forEach(([a, b], i) => {
    const u = quanto(i, a, b);
    if (u <= 0) return;
    const [m, n] = [p.estrela(a), p.estrela(b)];
    const l = Math.hypot(n.x - m.x, n.y - m.y) || 1;
    const vao = 17 * Math.min(1.75, Math.max(0.74, Math.sqrt(p.escala / 0.8)));
    if (l < vao * 2.2) return;
    const [ini, fim] = [p.lugares.has(a) ? vao / l : 0, p.lugares.has(b) ? 1 - vao / l : 1];
    const k = ini + (fim - ini) * Math.min(1, u);
    traco({ x: m.x + (n.x - m.x) * ini, y: m.y + (n.y - m.y) * ini }, { x: m.x + (n.x - m.x) * k, y: m.y + (n.y - m.y) * k }, i, u);
  });
}

/** Alcance do facho de cada estrela sobre a gravura, em unidades de mundo (o mesmo do mapa). */
const ALCANCE = 215;
const gravuras = new Map<boolean, HTMLImageElement>();
const tintas = new Map<string, HTMLCanvasElement>();
let chapa: HTMLCanvasElement | null = null;
/** Quantos pontos de tela o corpo ocupa no enquadre da virada. Num celular em pé ele é menor que a gravura pequena, por mais densa que a tela seja. */
function larguraNaTela(): number {
  const { largura, altura, dpr } = telaDoAto(), { camera, margens } = enquadrar(largura, altura).ceu;
  return GRAVURA_DRAGAO!.largura * escalaDe({ largura, altura, margens }, camera.zoom) * dpr;
}
const cabeNaPequena = () => larguraNaTela() < 960;
/** Carrega a gravura do dragão e já a tinge nas cores que o ato vai usar: tingir na hora do golpe custaria um engasgo. Chame ao criar o ato. */
export function prepararGravura(...cores: string[]) {
  const def = GRAVURA_DRAGAO, pequena = !!def && cabeNaPequena();
  if (!def) return;
  let img = gravuras.get(pequena);
  if (!img) {
    img = new Image();
    img.src = pequena ? def.srcPequeno : def.src;
    gravuras.set(pequena, img);
  }
  img.decode().then(() => cores.forEach((cor) => gravuraTingida(cor, pequena)), () => console.warn('A gravura do dragão não carregou.'));
}
function gravuraTingida(cor: string, pequena: boolean): HTMLCanvasElement | null {
  const img = gravuras.get(pequena) ?? gravuras.values().next().value;
  if (!img?.complete || !img.naturalWidth) return null;
  const chave = `${cor}${img.naturalWidth}`;
  let c = tintas.get(chave);
  if (c) return c;
  c = document.createElement('canvas');
  [c.width, c.height] = [img.naturalWidth, img.naturalHeight];
  const g = c.getContext('2d')!;
  g.drawImage(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = cor;
  g.fillRect(0, 0, c.width, c.height);
  if (tintas.size > 6) tintas.clear();
  tintas.set(chave, c);
  return c;
}
/**
 * O corpo gravado do dragão, só onde há luz: `luzes` em coordenadas de mundo, com `forca` de 0 a 1; `inteira` mostra o resto.
 * `cor` fixa, por favor: cada cor nova é uma chapa nova.
 */
export function corpoDoDragao(p: PalcoDoAto, cor: string, alfa: number, luzes: readonly (Ponto & { forca: number; raio?: number })[], inteira = 0) {
  const def = GRAVURA_DRAGAO;
  if (!def || alfa <= 0.004 || (inteira <= 0.004 && !luzes.some((l) => l.forca > 0.004))) return;
  const tinta = gravuraTingida(cor, p.leve || cabeNaPequena());
  if (!tinta) return;
  // Inteiro e sem facho, é a própria chapa tingida: quatro passadas de tela a menos.
  if (inteira >= 1) {
    p.g.globalAlpha = Math.min(1, alfa);
    return noLugarDaGravura(p, tinta);
  }
  chapa ??= document.createElement('canvas');
  // Do tamanho em que vai aparecer: compor mais do que a tela mostra é trabalho jogado fora.
  const l = Math.min(tinta.width, Math.ceil(larguraNaTela())), a = Math.round((l * tinta.height) / tinta.width);
  if (chapa.width !== l || chapa.height !== a) [chapa.width, chapa.height] = [l, a];
  const c = chapa.getContext('2d')!, k = l / def.largura;
  c.globalCompositeOperation = 'source-over';
  c.globalAlpha = 1;
  c.clearRect(0, 0, l, a);
  for (const f of luzes) brilhoCheio(c, (f.x - def.x) * k, (f.y - def.y) * k, (f.raio ?? ALCANCE) * k, f.forca);
  if (inteira > 0) {
    c.globalAlpha = inteira;
    c.fillRect(0, 0, l, a);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-in';
  c.drawImage(tinta, 0, 0, l, a);
  p.g.globalAlpha = Math.min(1, alfa);
  noLugarDaGravura(p, chapa);
}
function noLugarDaGravura(p: PalcoDoAto, imagem: HTMLCanvasElement) {
  const def = GRAVURA_DRAGAO!, o = ESTRELAS[0]!, q = p.estrela(0);
  p.g.drawImage(imagem, q.x + (def.x - o.x) * p.escala, q.y + (def.y - o.y) * p.escala, def.largura * p.escala, def.altura * p.escala);
}
let vulto: HTMLCanvasElement | null = null;
/** A silhueta cheia do dragão: entre os riscos a gravura já traz um fundo ralo do corpo, e somado a si mesmo ele fecha. */
function gravarVulto() {
  const tinta = vulto ?? gravuraTingida('#000', true);
  if (vulto || !tinta) return vulto;
  vulto = document.createElement('canvas');
  [vulto.width, vulto.height] = [tinta.width, tinta.height];
  const g = vulto.getContext('2d')!;
  g.drawImage(tinta, 0, 0);
  for (let i = 0; i < 4; i++) g.drawImage(vulto, 0, 0);
  return vulto;
}
/** Apaga do ato o que já foi desenhado onde o corpo do dragão está: é assim que uma coisa passa por trás dele. */
export function esconderAtrasDoCorpo(p: PalcoDoAto) {
  const vulto = gravarVulto();
  if (!vulto) return;
  p.g.globalCompositeOperation = 'destination-out';
  p.g.globalAlpha = 1;
  noLugarDaGravura(p, vulto);
  p.g.globalCompositeOperation = 'source-over';
}
let facho: HTMLCanvasElement | null = null;
/** Facho de miolo cheio: revela sem lavar. */
function brilhoCheio(g: CanvasRenderingContext2D, x: number, y: number, raio: number, alfa: number) {
  if (alfa <= 0.004) return;
  if (!facho) {
    facho = document.createElement('canvas');
    facho.width = facho.height = 128;
    const f = facho.getContext('2d')!;
    const d = f.createRadialGradient(64, 64, 0, 64, 64, 64);
    d.addColorStop(0, '#000');
    d.addColorStop(0.42, 'rgb(0 0 0 / 0.8)');
    d.addColorStop(1, 'transparent');
    f.fillStyle = d;
    f.fillRect(0, 0, 128, 128);
  }
  g.globalAlpha = Math.min(1, alfa);
  g.drawImage(facho, x - raio, y - raio, raio * 2, raio * 2);
}

// ---------- as cartas ----------
/** Largura por altura do baralho do site. */
export const PROPORCAO = 7 / 12;
const LADO_DA_CARTA = 224;
let verso: HTMLCanvasElement | null = null;
/** Grava o verso do baralho num sprite: chame ao criar o ato. */
export function prepararCartas() {
  if (verso) return;
  const c = document.createElement('canvas'), [l, a] = [LADO_DA_CARTA, LADO_DA_CARTA / PROPORCAO];
  [c.width, c.height] = [l, a];
  const g = c.getContext('2d')!;
  g.beginPath();
  g.roundRect(0, 0, l, a, l * 0.055);
  g.clip();
  // Até a arte chegar, o vermelho e o filete já dizem que é uma carta.
  g.fillStyle = '#84203b';
  g.fillRect(0, 0, l, a);
  g.strokeStyle = '#eeb45c';
  g.lineWidth = 4;
  g.strokeRect(12, 12, l - 24, a - 24);
  verso = c;
  void Promise.all([versoUrl, metalUrl].map(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  })).then(([arte, metal]) => {
    g.drawImage(arte!, 0, 0, l, a);
    const ouro = document.createElement('canvas');
    [ouro.width, ouro.height] = [l, a];
    const o = ouro.getContext('2d')!;
    o.drawImage(metal!, 0, 0, l, a);
    o.globalCompositeOperation = 'source-in';
    const d = o.createLinearGradient(0, 0, l, a);
    for (const [i, c] of ['#b97836', '#ffe6b0', '#eeb45c', '#fff0c8', '#b97836'].entries()) d.addColorStop(i / 4, c);
    o.fillStyle = d;
    o.fillRect(0, 0, l, a);
    g.drawImage(ouro, 0, 0);
  }, () => console.warn('O verso da carta não carregou.'));
}
/** Uma carta do baralho, `alto` px de altura, girada em `giro`. `vira` em radianos: ela roda no próprio eixo, e os dois lados são verso, porque o que há na frente é segredo. */
export function carta(g: CanvasRenderingContext2D, x: number, y: number, alto: number, giro: number, vira = 0, alfa = 1) {
  if (alfa <= 0.004 || alto <= 0.5) return;
  if (!verso) return;
  const c = Math.max(0.03, Math.abs(Math.cos(vira))), l = alto * PROPORCAO * c;
  g.save();
  g.translate(x, y);
  g.rotate(giro);
  g.globalAlpha = alfa;
  g.drawImage(verso, -l / 2, -alto / 2, l, alto);
  // De lado, a carta pega a luz de raspão.
  if (vira) {
    g.globalAlpha = alfa * 0.5 * (1 - c);
    g.fillStyle = '#fff0cf';
    g.fillRect(-l / 2, -alto / 2, l, alto);
  }
  g.restore();
}

aoLargar(() => {
  for (const guarda of [sprites, rosas, gravuras, tintas]) guarda.clear();
  chapa = vulto = verso = null;
});

/** O dragão quieto, como o mapa o deixa: rosas e linhas. `golpe(n)`, de 0 a 1, faz a estrela responder a uma nota. */
export function dragaoDoMapa(p: PalcoDoAto, alfa: number, resposta: (n: number) => number = () => 0) {
  if (alfa <= 0.004) return;
  const { g, cores } = p;
  g.lineCap = 'round';
  g.strokeStyle = cores.luz;
  linhasDoDragao(p, () => 1, (a, b, i) => {
    const r = resposta(Math.min(22, i + 1));
    for (const [grosso, forca] of [[8, 0.12 + 0.13 * r], [1.5 + r, 0.72 + 0.28 * r]] as const) {
      g.lineWidth = grosso;
      g.globalAlpha = Math.min(1, forca * alfa);
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
  });
  for (const n of p.lugares) {
    const s = p.estrela(n), raio = raioNoMapa(n, p.escala), r = resposta(n);
    brilho(g, s.x, s.y, raio * (2.4 + 0.9 * r), cores.luz, (0.4 + 0.4 * r) * alfa);
    rosa(g, s.x, s.y, raio * (1 + 0.35 * r), cores.texto, cores.metal, alfa);
  }
}

/**
 * Passa uma vez, quase invisível, por cada tipo de pincel: a placa de vídeo prepara cada um na primeira vez que o vê, e isso
 * custa um engasgo de mais de cem milissegundos. Chame no primeiro instante do prelúdio, quando ninguém está olhando.
 */
export function aquecer(p: PalcoDoAto, corDaGravura: string) {
  gravarVulto();
  const { g } = p, x = p.largura / 2, y = p.altura * 0.95, linha = [{ x, y }, { x: x + 9, y: y + 4 }, { x: x + 18, y }];
  for (const modo of ['lighter', 'source-over'] as const) {
    g.globalCompositeOperation = modo;
    corpoDoDragao(p, corDaGravura, 0.006, [{ x: 800, y: 500, forca: 0.5 }], 0.01);
    brilho(g, x, y, 20, corDaGravura, 0.006);
    rosa(g, x, y, 12, corDaGravura, corDaGravura, 0.006);
    carta(g, x, y, 30, 0.4, 0.7, 0.006);
    g.globalAlpha = 0.006;
    g.fillStyle = g.strokeStyle = corDaGravura;
    risco(g, linha, 4);
    faiscas(g, x, y, 14, 0.3);
    g.lineCap = 'round';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(x, y, 12, 0, 5);
    g.lineTo(x + 30, y);
    g.stroke();
  }
}
