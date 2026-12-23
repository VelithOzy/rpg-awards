/** Da gravura escaneada às duas tintas da carta. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

/** As tintas vêm de src/dados/arcanos.ts, para existir um lugar só onde mudar a cor. */
export async function lerTintas(raiz) {
  const texto = await readFile(join(raiz, 'src/dados/arcanos.ts'), 'utf8');
  const tintas = {};
  for (const [, id, papel, tinta] of texto.matchAll(/^\s*\['(\w+)',.*'(#[\da-f]{6})', '(#[\da-f]{6})', '#[\da-f]{6}'\],\s*$/gim)) tintas[id] = { papel, tinta };
  return tintas;
}

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gama = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
function paraOklab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function deOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((v) => Math.round(255 * Math.max(0, Math.min(1, gama(Math.max(0, v))))));
}
/** 256 degraus da tinta ao papel, misturados em OKLab: meio-tom limpo, sem passar por cinza sujo. */
export function rampa({ papel, tinta }) {
  const a = paraOklab(tinta), b = paraOklab(papel);
  return Array.from({ length: 256 }, (_, i) => deOklab(a.map((v, k) => v + (b[k] - v) * (i / 255))));
}

/**
 * Recorta em 7:12, em cinza, na maior largura. Fora da borda, espelha.
 * `chapa` são os limites [topo, base] da área impressa, quando a página tem margem.
 * `ceu` troca o espelho de cima por outra faixa da própria gravura, a partir dessa altura.
 */
export async function recortar(arquivo, { recorte: [x, y, l], chapa = [0, 1], ceu }) {
  const { width: W, height: H } = await sharp(arquivo, { limitInputPixels: false }).metadata();
  const larg = Math.round(l * W), alt = Math.round((larg * 12) / 7), esq = Math.round(x * W), topo = Math.round(y * H);
  const de = Math.max(Math.round(chapa[0] * H), topo), ate = Math.min(Math.round(chapa[1] * H), topo + alt);
  if (esq < 0 || esq + larg > W) throw new Error(`recorte sai pelos lados: ${arquivo}`);
  let img = sharp(arquivo, { limitInputPixels: false }).flatten({ background: '#fff' }).extract({ left: esq, top: de, width: larg, height: ate - de }).greyscale();
  if (ate - de < alt) img = sharp(await img.png().toBuffer()).extend({ top: de - topo, bottom: topo + alt - ate, extendWith: 'mirror' });
  let cinza = await img.png().toBuffer();
  if (ceu && de > topo) {
    const emenda = Math.round(alt * 0.05), faixa = de - topo + emenda;
    const nuvens = await sharp(arquivo, { limitInputPixels: false }).flatten({ background: '#fff' }).extract({ left: esq, top: Math.round(ceu * H), width: larg, height: faixa }).greyscale().png().toBuffer();
    const some = Buffer.from(`<svg width="${larg}" height="${faixa}"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="${1 - emenda / faixa}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
    const faixaMole = await sharp(nuvens).ensureAlpha().composite([{ input: some, blend: 'dest-in' }]).png().toBuffer();
    cinza = await sharp(cinza).composite([{ input: faixaMole, left: 0, top: 0 }]).greyscale().png().toBuffer();
  }
  return { cinza, larg };
}

const CURVA = 0.75;

/** Níveis por percentil, meio-tom e contraste local, na largura final. Devolve 1 canal cru. */
export async function tonalizar({ cinza, larg }, [preto, branco, meio, local], largura) {
  const altura = Math.round((largura * 12) / 7);
  let img = sharp(cinza).resize(largura, altura, { kernel: 'lanczos3', fit: 'fill' });
  // Realce proporcional à redução: a hachura perde contraste quando encolhe.
  if (larg > largura) img = img.sharpen({ sigma: 0.6, m1: 0.6, m2: 1.6 });
  const m = await img.greyscale().extractChannel(0).raw().toBuffer();
  const base = await sharp(cinza).resize(120, 206, { fit: 'fill' }).greyscale().extractChannel(0).raw().toBuffer();
  // Medidos em cada largura: encolher mistura traço e papel, e o preto da versão grande deixaria a pequena desbotada.
  const h = new Uint32Array(256);
  for (const v of m) h[v]++;
  const percentil = (p) => { let s = 0; for (let i = 0; i < 256; i++) { s += h[i]; if (s >= (m.length * p) / 100) return i; } return 255; };
  const a = percentil(preto), b = percentil(branco);
  const borrado = local ? await sharp(base, { raw: { width: 120, height: 206, channels: 1 } }).blur(9).resize(largura, altura, { fit: 'fill', kernel: 'cubic' }).extractChannel(0).raw().toBuffer() : null;
  const media = base.reduce((s, v) => s + v, 0) / base.length;
  for (let i = 0; i < m.length; i++) {
    let v = m[i];
    // Puxa a média de cada região para a média geral: separa a figura do fundo sem clarear a hachura.
    if (borrado) v += (media - borrado[i]) * local;
    v = Math.max(0, Math.min(1, (v - a) / (b - a)));
    v **= 1 / meio;
    // Curva em S: afasta traço e papel, como tinta de verdade, e deixa o meio-tom por conta da hachura.
    m[i] = Math.round(255 * (v + CURVA * (v * v * (3 - 2 * v) - v)));
  }
  return { m, altura };
}

export function tingir(m, cores) {
  const rgb = Buffer.alloc(m.length * 3);
  for (let i = 0; i < m.length; i++) { const c = cores[m[i]]; rgb[i * 3] = c[0]; rgb[i * 3 + 1] = c[1]; rgb[i * 3 + 2] = c[2]; }
  return rgb;
}
