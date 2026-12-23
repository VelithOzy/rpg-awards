/** Foto de qualquer tamanho vira uma imagem 7:12 que cabe no banco. Tudo no navegador do mestre. */
import { LIMITES } from '@/nucleo/api';

export const PROPORCAO = 7 / 12;
/** Centro em fração da imagem; zoom 1 é o menor que cobre a carta inteira. */
export interface Corte { x: number; y: number; zoom: number }
export const ZOOM_MAXIMO = 4;

export async function abrirImagem(arquivo: Blob): Promise<ImageBitmap> {
  if (arquivo.type && !arquivo.type.startsWith('image/')) throw new Error('Esse arquivo não é uma imagem. Use JPG, PNG ou WebP.');
  try {
    return await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('O navegador não conseguiu abrir essa imagem. Salve como JPG ou PNG e tente de novo.');
  }
}

/** Retângulo da imagem original que vai para a carta, já preso às bordas. */
export function recorte(largura: number, altura: number, c: Corte) {
  const cobre = largura / altura > PROPORCAO ? { w: altura * PROPORCAO, h: altura } : { w: largura, h: largura / PROPORCAO };
  const w = cobre.w / c.zoom, h = cobre.h / c.zoom;
  const preso = (v: number, metade: number) => Math.min(1 - metade, Math.max(metade, v));
  const x = preso(c.x, w / largura / 2), y = preso(c.y, h / altura / 2);
  return { sx: x * largura - w / 2, sy: y * altura - h / 2, w, h, corte: { x, y, zoom: c.zoom } };
}

/**
 * Tom de gravura: cinza com claros e escuros esticados. As duas tintas quem põe é a Carta
 * (papel no claro, tinta no escuro); gravar a cor aqui a aplicaria duas vezes.
 */
export function prepararTons(px: Uint8ClampedArray) {
  const lum = new Uint8Array(px.length / 4);
  const conta = new Uint32Array(256);
  for (let i = 0; i < lum.length; i++) conta[(lum[i] = Math.round(0.2126 * px[i * 4]! + 0.7152 * px[i * 4 + 1]! + 0.0722 * px[i * 4 + 2]!))]!++;
  const corte = lum.length * 0.012;
  let de = 0, ate = 255;
  for (let s = 0; de < 254 && (s += conta[de]!) < corte; ) de++;
  for (let s = 0; ate > de + 1 && (s += conta[ate]!) < corte; ) ate--;
  for (let i = 0; i < lum.length; i++) {
    const t = Math.min(1, Math.max(0, (lum[i]! - de) / (ate - de)));
    // Curva em S leve: meio-tom de foto fica barrento em duas tintas.
    const v = 255 * (t * 0.45 + t * t * (3 - 2 * t) * 0.55);
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v;
  }
}

function desenhar(img: ImageBitmap, c: Corte, largura: number, gravura: boolean): HTMLCanvasElement {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = Math.round(largura / PROPORCAO);
  const ctx = tela.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  // PNG transparente sobre papel, não sobre preto.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, tela.width, tela.height);
  const { sx, sy, w, h } = recorte(img.width, img.height, c);
  ctx.drawImage(img, sx, sy, w, h, 0, 0, tela.width, tela.height);
  if (gravura) {
    const d = ctx.getImageData(0, 0, tela.width, tela.height);
    prepararTons(d.data);
    ctx.putImageData(d, 0, 0);
  }
  return tela;
}

/** A maior versão que cabe no limite: primeiro cede qualidade, depois tamanho. */
export function exportar(img: ImageBitmap, c: Corte, gravura: boolean, limite: number = LIMITES.midiaBytes): string {
  for (const largura of [560, 480, 400, 320, 240]) {
    const tela = desenhar(img, c, largura, gravura);
    for (const q of [0.88, 0.8, 0.7, 0.58]) {
      let url = tela.toDataURL('image/webp', q);
      // Safari não escreve WebP e devolve PNG.
      if (!url.startsWith('data:image/webp')) url = tela.toDataURL('image/jpeg', q);
      if (url.length <= limite) return url;
    }
  }
  throw new Error('Essa imagem não coube nem reduzida. Tente outra.');
}
