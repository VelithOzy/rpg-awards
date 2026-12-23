/** Foto de qualquer tamanho vira a imagem que aparece na janela da carta e cabe no banco. Tudo no navegador do mestre. */
import { LIMITES } from '@/nucleo/api';
import { MARCA_DE_CORES } from '@/nucleo/midias';

/** Parte da altura da carta que a imagem ocupa (ver carta.css). */
export const JANELA = 0.78;
/** A janela da imagem, numa carta de 7:12. */
export const PROPORCAO = 7 / (12 * JANELA);
/**
 * Quanto a imagem pode descer além do próprio topo, em fração da janela. Em retrato a cabeça costuma
 * encostar na borda de cima, que é onde a carta tem o medalhão; o vão se preenche com o reflexo dela.
 */
export const FOLGA = 0.3;
/** Centro em fração da imagem; zoom 1 é o menor que cobre a janela inteira. */
export interface Corte { x: number; y: number; zoom: number }
export const ZOOM_MAXIMO = 4;

/** Foto de celular passa de 4000 px; arrastar isso engasga, e a carta mostra 800. */
const LADO_MAXIMO = 2400;

export async function abrirImagem(arquivo: Blob): Promise<ImageBitmap> {
  if (arquivo.type && !arquivo.type.startsWith('image/')) throw new Error('Esse arquivo não é uma imagem. Use JPG, PNG ou WebP.');
  let img: ImageBitmap;
  try {
    img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('O navegador não conseguiu abrir essa imagem. Salve como JPG ou PNG e tente de novo.');
  }
  const k = LADO_MAXIMO / Math.max(img.width, img.height);
  if (k >= 1) return img;
  const tela = document.createElement('canvas');
  tela.width = Math.round(img.width * k);
  tela.height = Math.round(img.height * k);
  const ctx = tela.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, tela.width, tela.height);
  img.close();
  return createImageBitmap(tela);
}

/** Retângulo da imagem original que vai para a carta, já preso às bordas. */
export function recorte(largura: number, altura: number, c: Corte) {
  const cobre = largura / altura > PROPORCAO ? { w: altura * PROPORCAO, h: altura } : { w: largura, h: largura / PROPORCAO };
  const w = cobre.w / c.zoom, h = cobre.h / c.zoom;
  const preso = (v: number, meio: number, folga = 0) => Math.min(1 - meio, Math.max(meio * (1 - 2 * folga), v));
  const x = preso(c.x, w / largura / 2), y = preso(c.y, h / altura / 2, FOLGA);
  return { sx: x * largura - w / 2, sy: y * altura - h / 2, w, h, corte: { x, y, zoom: c.zoom } };
}

/** Aproxima sem tirar do lugar o ponto sob o dedo. `px` e `py` vão de 0 a 1 na janela. */
export function aproximar(largura: number, altura: number, c: Corte, fator: number, px = 0.5, py = 0.5): Corte {
  const antes = recorte(largura, altura, c);
  const zoom = Math.min(ZOOM_MAXIMO, Math.max(1, c.zoom * fator));
  const k = c.zoom / zoom;
  const x = (antes.sx + antes.w * px - antes.w * k * (px - 0.5)) / largura;
  const y = (antes.sy + antes.h * py - antes.h * k * (py - 0.5)) / altura;
  return recorte(largura, altura, { x, y, zoom }).corte;
}

/** Leva a imagem junto com o dedo. `dx` e `dy` em fração da janela. */
export function deslocar(largura: number, altura: number, c: Corte, dx: number, dy: number): Corte {
  const { w, h } = recorte(largura, altura, c);
  return recorte(largura, altura, { ...c, x: c.x - (dx * w) / largura, y: c.y - (dy * h) / altura }).corte;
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

/** Pinta o recorte na tela inteira. Serve para o quadro vivo do editor e para a versão que vai ao banco. */
export function pintar(tela: HTMLCanvasElement, img: ImageBitmap, c: Corte, cores: boolean) {
  const ctx = tela.getContext('2d', { willReadFrequently: !cores })!;
  ctx.imageSmoothingQuality = 'high';
  // PNG transparente sobre papel, não sobre preto.
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, tela.width, tela.height);
  const { sx, sy, w, h } = recorte(img.width, img.height, c);
  const vao = Math.max(0, -sy), k = tela.height / h;
  ctx.drawImage(img, sx, sy + vao, w, h - vao, 0, vao * k, tela.width, tela.height - vao * k);
  if (vao) {
    ctx.save();
    ctx.scale(1, -1);
    // Um pixel a mais, senão a emenda aparece como um fio.
    ctx.drawImage(img, sx, 0, w, vao, 0, -vao * k - 1, tela.width, vao * k + 1);
    ctx.restore();
  }
  if (cores) return;
  const d = ctx.getImageData(0, 0, tela.width, tela.height);
  prepararTons(d.data);
  ctx.putImageData(d, 0, 0);
}

/** A maior versão que cabe no limite: primeiro cede um pouco de qualidade, depois tamanho. */
function comprimir(img: ImageBitmap, c: Corte, cores: boolean, larguras: number[], qualidades: number[], limite: number): string {
  const marca = cores ? MARCA_DE_CORES : '';
  for (const largura of larguras) {
    const tela = document.createElement('canvas');
    tela.width = largura;
    tela.height = Math.round(largura / PROPORCAO);
    pintar(tela, img, c, cores);
    for (const q of qualidades) {
      let url = tela.toDataURL('image/webp', q);
      // Safari não escreve WebP e devolve PNG.
      if (!url.startsWith('data:image/webp')) url = tela.toDataURL('image/jpeg', q);
      if (url.length + marca.length <= limite) return url + marca;
    }
  }
  throw new Error('Essa imagem não coube nem reduzida. Tente outra.');
}

/** `cheia` serve à carta grande numa tela densa; `leve` aparece antes e basta às miniaturas. */
export const exportar = (img: ImageBitmap, c: Corte, cores: boolean) => ({
  cheia: comprimir(img, c, cores, [800, 680, 560, 440, 320], [0.84, 0.76, 0.68], LIMITES.midiaBytes),
  leve: comprimir(img, c, cores, [240, 200, 160], [0.7, 0.55], 24_000),
});

/** O original que permite refazer o recorte depois. Fica só no navegador do mestre. */
export interface Original { arquivo: Blob; corte: Corte; cores: boolean }
export function guardarOriginal(img: ImageBitmap): Promise<Blob | null> {
  const tela = document.createElement('canvas');
  tela.width = img.width;
  tela.height = img.height;
  tela.getContext('2d')!.drawImage(img, 0, 0);
  return new Promise((ok) => tela.toBlob(ok, 'image/webp', 0.9));
}
