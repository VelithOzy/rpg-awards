/**
 * A carta vencedora como imagem de 1080x1920, para guardar e mandar no grupo.
 * Desenha com as mesmas molduras, tintas e letras da carta na tela (ver src/carta/carta.css:
 * lá 1cqw é um centésimo da largura, aqui também).
 */
import aura from '@/carta/arte/aura.svg?url';
import grao from '@/carta/arte/grao.webp?url';
import olhoMetal from '@/carta/arte/olho-metal.webp?url';
import olhoTinta from '@/carta/arte/olho-tinta.webp?url';
import topoMetal from '@/carta/arte/topo-metal.webp?url';
import topoTinta from '@/carta/arte/topo-tinta.webp?url';
import trilhoMetal from '@/carta/arte/trilho-metal.webp?url';
import trilhoTinta from '@/carta/arte/trilho-tinta.webp?url';
import { arteDe } from '@/dados/arte';
import { enderecoDa, temCores } from '@/nucleo/midias';
import type { Arcano, Indicado } from '@/nucleo/tipos';
import { grupos } from '@/salas/cerimonia/letra';

export const [LARGURA, ALTURA] = [1080, 1920];
const TITULO = '"Grenze Gotisch Variable", serif';
const TEXTO = '"Alegreya Variable", Georgia, serif';
type Pincel = CanvasRenderingContext2D;

function tela(w: number, h: number): [HTMLCanvasElement, Pincel] {
  const c = document.createElement('canvas');
  [c.width, c.height] = [Math.round(w), Math.round(h)];
  return [c, c.getContext('2d')!];
}
async function abrir(src: string): Promise<HTMLImageElement> {
  const i = new Image();
  i.src = src;
  await i.decode();
  return i;
}
/** Os desenhos não trazem medida própria, e sem ela o Firefox não os pinta num canvas. */
async function abrirDesenho(url: string, w: number, h: number): Promise<HTMLImageElement> {
  const svg = await (await fetch(url)).text();
  return abrir(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.replace('<svg ', `<svg width="${Math.round(w)}" height="${Math.round(h)}" preserveAspectRatio="none" `))}`);
}
async function mascara(url: string, w: number, h: number, pintar: string | CanvasGradient | ((p: Pincel) => void)): Promise<HTMLCanvasElement> {
  const [c, p] = tela(w, h);
  p.imageSmoothingQuality = 'high';
  p.drawImage(await (/\.svg$|^data:image\/svg/.test(url) ? abrirDesenho(url, w, h) : abrir(url)), 0, 0, w, h);
  p.globalCompositeOperation = 'source-in';
  if (typeof pintar === 'function') pintar(p);
  else {
    p.fillStyle = pintar;
    p.fillRect(0, 0, w, h);
  }
  return c;
}

/** Quebra em linhas e acha o maior corpo que cabe. `px(corpo)` monta a fonte. */
function compor(p: Pincel, texto: string, fonte: (corpo: number) => string, largura: number, linhas: number, max: number, min = 20) {
  const pedacos = grupos(texto).map((g) => g.join(' '));
  const quebrar = (corpo: number) => {
    p.font = fonte(corpo);
    const r = [''];
    for (const x of pedacos) {
      const junto = r.at(-1) ? `${r.at(-1)} ${x}` : x;
      if (r.at(-1) && p.measureText(junto).width > largura) r.push(x);
      else r[r.length - 1] = junto;
    }
    return { r, cabe: r.length <= linhas && r.every((l) => p.measureText(l).width <= largura) };
  };
  let corpo = max;
  let q = quebrar(corpo);
  while (!q.cabe && corpo > min) q = quebrar((corpo *= 0.96));
  // Linhas equilibradas: estreita a coluna enquanto o número de linhas não muda.
  const n = q.r.length;
  if (n > 1) for (let l = largura; l > largura * 0.5; l -= largura * 0.03) {
    const antes = largura;
    largura = l;
    const outra = quebrar(corpo);
    if (outra.r.length > n || !outra.cabe) {
      largura = antes;
      break;
    }
    q = outra;
  }
  p.font = fonte(corpo);
  return { linhas: q.r, corpo };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const misturar = (a: string, b: string, k: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i]! - v) * k)).join()})`;
};
/** Na horizontal: placa e olho são pintados à parte e a luz tem de emendar. */
function ouro(p: Pincel, x0: number, x1: number) {
  const g = p.createLinearGradient(x0, 0, x1, 0);
  for (const [k, c] of [[0, '#b87619'], [0.18, '#f3c04a'], [0.36, '#ffe9a8'], [0.56, '#f0b532'], [0.76, '#ffdf8c'], [1, '#c4821f']] as const) g.addColorStop(k, c);
  return g;
}

/** Foto enviada, impressa em duas tintas. Conta feita pixel a pixel: `ctx.filter` não existe no Safari. */
function duotom(foto: HTMLImageElement, w: number, h: number, papel: string, tinta: string) {
  const [c, p] = tela(w, h);
  cobrir(p, foto, w, h, 0.5, 0.22);
  const d = p.getImageData(0, 0, c.width, c.height);
  const [a, b] = [rgb(papel), rgb(tinta)];
  for (let i = 0; i < d.data.length; i += 4) {
    const cinza = (0.2126 * d.data[i]! + 0.7152 * d.data[i + 1]! + 0.0722 * d.data[i + 2]!) / 255;
    const k = Math.min(1, Math.max(0, (cinza - 0.5) * 1.12 + 0.5) * 1.08);
    for (let j = 0; j < 3; j++) d.data[i + j] = Math.max(a[j]! * k, b[j]!);
  }
  p.putImageData(d, 0, 0);
  return c;
}
function cobrir(p: Pincel, i: HTMLImageElement, w: number, h: number, fx: number, fy: number) {
  const e = Math.max(w / i.naturalWidth, h / i.naturalHeight);
  const [iw, ih] = [i.naturalWidth * e, i.naturalHeight * e];
  p.drawImage(i, (w - iw) * fx, (h - ih) * fy, iw, ih);
}

async function desenharCarta(arcano: Arcano, indicado: Indicado, foto: string | null, w: number): Promise<HTMLCanvasElement> {
  const h = (w * 12) / 7;
  const u = w / 100;
  const { papel, tinta } = arcano.tintas;
  const [c, p] = tela(w, h);
  p.beginPath();
  p.roundRect(0, 0, w, h, w * 0.046);
  p.clip();
  p.fillStyle = papel;
  p.fillRect(0, 0, w, h);

  if (foto) {
    const img = await abrir(enderecoDa(foto));
    if (temCores(foto)) {
      const [janela, q] = tela(w, h * 0.78);
      cobrir(q, img, w, h * 0.78, 0.5, 0.22);
      p.drawImage(janela, 0, 0);
    } else p.drawImage(duotom(img, w, h * 0.78, papel, tinta), 0, 0);
  } else {
    const arte = arteDe(arcano.id);
    if (arte) {
      const maior = arte.larguras.at(-1)!;
      const img = await abrir(`${import.meta.env.BASE_URL}arte/${arcano.id}-${maior}.webp`);
      const { x, y } = arte.foco ?? { x: 0.5, y: 0.3 };
      const origem = (foco: number, alvo: number) => Math.max(0, Math.min(1, (1.7 * foco - alvo) / 0.7));
      const [ox, oy] = [origem(x, 0.5) * w, origem(y, 0.33) * h];
      p.save();
      p.translate(ox, oy);
      p.scale(1.7, 1.7);
      p.translate(-ox, -oy);
      cobrir(p, img, w, h, 0.5, 0.5);
      p.restore();
    }
  }

  // A placa do nome, de baixo para cima.
  const fonteNome = (corpo: number) => `460 ${corpo}px ${TITULO}`;
  const nome = compor(p, indicado.nome, fonteNome, 80 * u, 4, (foto ? 13.5 : 20) * u, 6 * u);
  const fonteLegenda = (corpo: number) => `500 ${corpo}px ${TEXTO}`;
  const legenda = indicado.origem ? compor(p, indicado.origem, fonteLegenda, 78 * u, 2, 6 * u, 4 * u) : null;
  const altoNome = nome.linhas.length * nome.corpo * 0.98;
  const altoLegenda = legenda ? legenda.linhas.length * legenda.corpo * 1.18 + 3.4 * u : 0;
  const placa = Math.max((foto ? 34 : 72) * u, altoNome + altoLegenda + 11.5 * u + 6 * u);
  p.fillStyle = ouro(p, 0, w);
  p.fillRect(0, h - placa, w, placa + 1);
  const topoOlho = h - placa + 1.2 * u - 24.58 * u;
  p.drawImage(await mascara(olhoTinta, w, 24.58 * u, (q) => { q.fillStyle = ouro(q, 0, w); q.fillRect(0, 0, w, 24.58 * u); }), 0, topoOlho);
  p.drawImage(await mascara(olhoMetal, w, 24.58 * u, tinta), 0, topoOlho);

  p.globalAlpha = 0.86;
  p.drawImage(await mascara(trilhoTinta, w, h, tinta), 0, 0);
  p.globalAlpha = 1;
  p.drawImage(await mascara(topoTinta, w, 40 * u, tinta), 0, 0);
  const metal = (alto: number) => (q: Pincel) => { q.fillStyle = ouro(q, 0, w); q.fillRect(0, 0, w, alto); };
  p.drawImage(await mascara(trilhoMetal, w, h, metal(h)), 0, 0);
  p.drawImage(await mascara(topoMetal, w, 40 * u, metal(40 * u)), 0, 0);

  p.textAlign = 'center';
  p.textBaseline = 'alphabetic';
  p.fillStyle = misturar(tinta, '#000000', 0.12);
  let y = h - 10.5 * u - (placa - 11.5 * u - altoNome - altoLegenda) / 2 - altoLegenda - altoNome;
  p.font = fonteNome(nome.corpo);
  for (const l of nome.linhas) {
    p.fillText(l, w / 2, y + nome.corpo * 0.78);
    y += nome.corpo * 0.98;
  }
  if (legenda) {
    y += 3.4 * u;
    p.font = fonteLegenda(legenda.corpo);
    for (const l of legenda.linhas) {
      p.fillText(l, w / 2, y + legenda.corpo * 0.88);
      y += legenda.corpo * 1.18;
    }
  }

  const romano = arcano.romano.length;
  const corpoRomano = (romano <= 2 ? 10 : romano >= 5 ? 6.4 : 8) * u;
  p.fillStyle = misturar(papel, '#fff8ea', 0.55);
  p.font = `700 ${corpoRomano}px ${TEXTO}`;
  p.fillText(arcano.romano, w / 2, 20.857 * u + corpoRomano * 0.31);

  p.strokeStyle = ouro(p, 0, w);
  p.lineWidth = 3 * u;
  p.beginPath();
  p.roundRect(0, 0, w, h, w * 0.046);
  p.stroke();
  return c;
}

export interface Premio { arcano: Arcano; vencedores: Indicado[]; fotos: Record<string, string> }

export async function desenharPremio({ arcano, vencedores, fotos }: Premio, evento: string): Promise<Blob> {
  await Promise.all([document.fonts.load(`460 80px ${TITULO}`, 'Á'), document.fonts.load(`700 40px ${TEXTO}`, 'Á'), document.fonts.load(`500 40px ${TEXTO}`, 'Á'), document.fonts.load(`italic 400 40px ${TEXTO}`, 'Á')]);
  const [c, p] = tela(LARGURA, ALTURA);
  const ceu = p.createLinearGradient(0, 0, 0, ALTURA);
  for (const [k, cor] of [[0, '#a9cfdf'], [0.42, '#d6e8ea'], [0.72, '#f7f1df'], [1, '#f5d9a4']] as const) ceu.addColorStop(k, cor);
  p.fillStyle = ceu;
  p.fillRect(0, 0, LARGURA, ALTURA);

  const n = vencedores.length;
  const w = n === 1 ? 640 : n === 2 ? 452 : Math.floor(930 / n) - 16;
  const h = (w * 12) / 7;
  const meio = 975;
  const raios = n === 1 ? 1660 : 1500;
  p.globalAlpha = 0.6;
  p.drawImage(await mascara(aura, raios, raios, (q) => {
    const g = q.createRadialGradient(raios / 2, raios / 2, raios * 0.2, raios / 2, raios / 2, raios / 2);
    g.addColorStop(0, '#d98a1f');
    g.addColorStop(0.6, '#eeb04a');
    g.addColorStop(1, 'rgb(238 176 74 / 0)');
    q.fillStyle = g;
    q.fillRect(0, 0, raios, raios);
  }), (LARGURA - raios) / 2, meio - raios / 2);
  p.globalAlpha = 1;

  p.textAlign = 'center';
  p.fillStyle = '#7a4d12';
  p.font = `460 46px ${TITULO}`;
  p.fillText(evento, LARGURA / 2, 142);
  const titulo = compor(p, arcano.titulo, (s) => `460 ${s}px ${TITULO}`, 900, 2, 128, 54);
  const altoTitulo = titulo.linhas.length * titulo.corpo * 0.92;
  const topoCarta = meio - h / 2;
  let y = 172 + (topoCarta - 40 - 172 - altoTitulo) / 2;
  p.fillStyle = '#18283a';
  for (const l of titulo.linhas) {
    p.fillText(l, LARGURA / 2, y + titulo.corpo * 0.76);
    y += titulo.corpo * 0.92;
  }

  for (const [i, v] of vencedores.entries()) {
    const carta = await desenharCarta(arcano, v, fotos[v.id] ?? null, w);
    const x = LARGURA / 2 + (i - (n - 1) / 2) * (w + 36) - w / 2;
    p.save();
    p.shadowColor = 'rgb(24 40 58 / 0.5)';
    p.shadowBlur = 60;
    p.shadowOffsetY = 26;
    p.drawImage(carta, x, topoCarta);
    p.restore();
  }

  const base = meio + h / 2;
  const frase = n > 1 ? 'Empate: as cartas levam juntas.' : vencedores[0]!.detalhe;
  if (frase) {
    const t = compor(p, n > 2 ? 'Empate: todas estas cartas levam.' : frase, (s) => `italic 400 ${s}px ${TEXTO}`, 860, 4, 50, 34);
    const alto = t.linhas.length * t.corpo * 1.24;
    let q = base + (ALTURA - 70 - base - alto) / 2;
    p.fillStyle = '#18283a';
    for (const l of t.linhas) {
      p.fillText(l, LARGURA / 2, q + t.corpo * 0.86);
      q += t.corpo * 1.24;
    }
  }

  // Filete duplo com cantos recortados, como nas chapas da interface.
  p.strokeStyle = '#96661a';
  for (const [m, r, lw] of [[34, 44, 4], [48, 44, 1.5]] as const) {
    p.lineWidth = lw;
    p.beginPath();
    p.moveTo(m + r, m);
    p.lineTo(LARGURA - m - r, m);
    p.arc(LARGURA - m, m, r, Math.PI, Math.PI / 2, true);
    p.lineTo(LARGURA - m, ALTURA - m - r);
    p.arc(LARGURA - m, ALTURA - m, r, -Math.PI / 2, Math.PI, true);
    p.lineTo(m + r, ALTURA - m);
    p.arc(m, ALTURA - m, r, 0, -Math.PI / 2, true);
    p.lineTo(m, m + r);
    p.arc(m, m, r, Math.PI / 2, 0, true);
    p.closePath();
    p.stroke();
  }
  p.globalAlpha = 0.5;
  p.fillStyle = p.createPattern(await abrir(grao), 'repeat')!;
  p.fillRect(0, 0, LARGURA, ALTURA);
  p.globalAlpha = 1;
  return new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('Não consegui montar a imagem.'))), 'image/png'));
}
