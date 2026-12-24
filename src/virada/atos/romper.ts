import { POLO } from '@/ceu/contrato';
import { acaso, aoLargar, type CriarAto, golpe, lerpar, type PalcoDoAto, passo, prender } from '../ato';
import { telaDoAto } from '../enquadre';
import { marcasDe } from '../roteiro';
import { brilho, corpoDoDragao, entalhe, esconderAtrasDoCorpo, faiscas, prepararGravura, raioNoMapa, risco, rosa } from './comum';
import { APAGADA_MENOR, CORPO, ensaiar, ESTRELA_NO_CORPO, fachosDoCorpo, fagulhas, fogoNoCorpo, lugarDoMundo, mapaApagado, mundoNaJanela } from './corpo';
import { gravarTira, riscarACrista, serraEm } from './serra';

const VOLTA = Math.PI * 2;
/** O vale entre os montes, onde o sol da aurora espera. */
const VALE = { x: 0.505, y: 0.845 };
const OURO = '#ffcf72', CLARO = '#fff3cf', CINZA = '#7f9a90', BRASA = '#ff7a30', BREU = '#04100f';

/** As asas saem do alto da primeira volta, no eixo da tela, como numa serpente alada de brasão. Em unidades de mundo. */
const OMBRO = { x: 806, y: 352 };
/** O braço sobe para fora até o pulso, o ponto mais alto; dele descem os dedos em leque. Ângulos a partir do alto. */
const BRACO = { aberto: 0.94, fechado: 0.16, longo: 262 };
const DEDOS = [
  { aberto: 0.6, longo: 345 }, { aberto: 0.99, longo: 560 }, { aberto: 1.36, longo: 630 }, { aberto: 1.76, longo: 530 }, { aberto: 2.2, longo: 365 },
] as const;
const FECHADO = 2.86;
/** Fios de luz por asa. */
const FIOS = 96;

let cortina: HTMLCanvasElement | null = null;
/** Um fio da cortina: nasce ouro junto ao osso, passa pelo rosa e morre no verde frio da aurora. */
function fioDeAurora() {
  if (cortina) return cortina;
  cortina = document.createElement('canvas');
  cortina.width = 256;
  cortina.height = 32;
  const g = cortina.getContext('2d')!;
  const d = g.createLinearGradient(0, 0, 256, 0);
  for (const [em, cor] of [[0, 'rgb(255 222 150 / 0)'], [0.16, 'rgb(255 218 140 / 0.42)'], [0.4, 'rgb(255 168 92 / 0.4)'], [0.68, 'rgb(216 116 98 / 0.3)'], [0.88, 'rgb(104 156 160 / 0.24)'], [1, 'rgb(70 140 160 / 0)']] as const) d.addColorStop(em, cor);
  g.fillStyle = d;
  // Em cunha, para o leque ter a mesma densidade no pulso e na barra; mais aceso no meio, como dobra de pano.
  for (let k = 8; k > 0; k--) {
    g.globalAlpha = 0.34;
    g.beginPath();
    g.moveTo(0, 16);
    g.lineTo(256, 16 - 2 * k);
    g.lineTo(256, 16 + 2 * k);
    g.fill();
  }
  return cortina;
}

const IRIS = 640;
let iris: HTMLCanvasElement | null = null;
aoLargar(() => (iris = cortina = null));
/** A íris gravada: fibras a buril, do sangue da borda ao ouro junto da fenda. */
function gravarIris() {
  if (iris) return iris;
  iris = document.createElement('canvas');
  iris.width = iris.height = IRIS;
  const g = iris.getContext('2d')!, R = IRIS / 2;
  g.translate(R, R);
  const d = g.createRadialGradient(0, 0, R * 0.1, 0, 0, R);
  for (const [em, cor] of [[0, '#ffe08a'], [0.28, '#f79a35'], [0.6, '#b8401a'], [0.86, '#5a1410'], [0.97, '#1c0708'], [1, '#0a0405']] as const) d.addColorStop(em, cor);
  g.fillStyle = d;
  g.beginPath();
  g.arc(0, 0, R - 1, 0, VOLTA);
  g.fill();
  // Fibras: claras de dentro para fora, escuras de fora para dentro, cada uma com a sua ondulação.
  const N = 230;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * VOLTA + (acaso(i) - 0.5) * 0.02, claro = i % 2 === 0;
    const r0 = R * (claro ? 0.16 + 0.12 * acaso(i + 50) : 0.42 + 0.2 * acaso(i + 90)), r1 = R * (claro ? 0.5 + 0.34 * acaso(i + 70) : 0.95);
    const pontos = Array.from({ length: 9 }, (_, j) => {
      const u = j / 8, r = r0 + (r1 - r0) * u, b = a + Math.sin(u * 5 + i * 2.4) * 0.012 * (1 + u);
      return { x: Math.cos(b) * r, y: Math.sin(b) * r };
    });
    g.fillStyle = claro ? (i % 6 ? '#ffc25a' : '#fff0b8') : '#2a0808';
    g.globalAlpha = claro ? 0.5 + 0.4 * acaso(i + 20) : 0.55;
    entalhe(g, pontos, claro ? 3.4 : 4.6);
  }
  g.globalAlpha = 0.5;
  g.strokeStyle = '#ffd98a';
  {
    // A coroa em volta da pupila, recortada como renda.
    const r = 0.5;
    g.lineWidth = 1.6;
    g.beginPath();
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * VOLTA, k = R * (r + 0.012 * Math.sin(a * 23) + 0.008 * Math.sin(a * 11 + 1));
      g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
    }
    g.stroke();
  }
  return iris;
}

/** A pele em volta do olho, de meia largura `W` e meia altura `H`: fiadas de escamas, cada vez maiores e mais apagadas para fora. */
function escamas(g: CanvasRenderingContext2D, cx: number, cy: number, W: number, H: number, fiadas: number, forca: number) {
  const borda = (u: number, cima: boolean, longe: number) => {
    const v = 1 - u, w = W * (1 + longe * 0.5), h = H + W * (0.02 + longe * 0.62);
    const [h0, h1] = cima ? [-1.2, -1.42] : [1.3, 1.16], [x0, x1] = cima ? [-0.52, 0.3] : [-0.42, 0.42];
    return { x: cx + w * (-(v ** 3) + 3 * v * v * u * x0 + 3 * v * u * u * x1 + u ** 3), y: cy + h * (3 * v * v * u * h0 + 3 * v * u * u * h1) + W * (0.1 * v ** 3 - 0.06 * u ** 3) };
  };
  g.lineJoin = 'round';
  const em = (f: number) => 0.03 + 0.045 * f + 0.0105 * f * f;
  for (let f = fiadas - 1; f >= 0; f--) {
    const n = 30 - f * 2, [a0, a1] = [em(f), em(f + 1)];
    g.beginPath();
    for (const cima of [true, false]) {
      for (let i = f % 2 ? 0.5 : 0; i < n; i++) {
        const [u0, u1] = [i / n, Math.min(1, (i + 1) / n)], m = (u0 + u1) / 2;
        const a = borda(u0, cima, a0), b0 = borda(lerpar(u0, m, 0.1), cima, a1 * 1.04), b1 = borda(lerpar(u1, m, 0.1), cima, a1 * 1.04), c = borda(u1, cima, a0);
        const ponta = borda(m, cima, a1 * 1.12);
        g.moveTo(a.x, a.y);
        g.quadraticCurveTo(b0.x, b0.y, ponta.x, ponta.y);
        g.quadraticCurveTo(b1.x, b1.y, c.x, c.y);
        // A quilha da escama.
        const q0 = borda(m, cima, lerpar(a0, a1, 0.35)), q1 = borda(m, cima, lerpar(a0, a1, 0.95));
        g.moveTo(q0.x, q0.y);
        g.lineTo(q1.x, q1.y);
      }
    }
    g.strokeStyle = f < 2 ? OURO : '#b98a4a';
    g.lineWidth = Math.max(0.7, W * (0.0042 - f * 0.0003));
    g.globalAlpha = forca * [0.85, 0.66, 0.5, 0.36, 0.22, 0.12][f]!;
    g.stroke();
  }
}

/** Aurora: uma fenda de luz racha a serra, o fogo corre a espinha do dragão da cauda à cabeça, e o olho se abre para quem assiste. */
export const romper: CriarAto = (r) => {
  prepararGravura();
  const P = r.preludio, b = r.batida;
  const fogo = marcasDe(r, 'fogo')[0]!, motivo = marcasDe(r, 'motivo').map((m) => m.em);
  const [de, ate] = [fogo.em, fogo.ate!], olho = marcasDe(r, 'olho')[0]!.em;
  /** Um tempo depois do olho, as asas batem e a aurora vem. */
  const bate = olho + b;
  /** O fogo anda devagar enquanto a música anda em colcheias e corre quando ela dobra. */
  const andou = (t: number) => {
    const x = prender((t - de) / (ate - de));
    return 0.42 * x + 0.58 * x * x;
  };
  /** Quando o fogo chega à fração `s` do corpo. */
  const quando = (s: number) => de + (ate - de) * ((-0.42 + Math.sqrt(0.1764 + 2.32 * s)) / 1.16);
  const chegadas = ESTRELA_NO_CORPO.map(quando);
  const calor = (t: number) => {
    const fica = 1 - passo(t, olho + 0.1, r.titulo - 0.1), aviva = 0.75 * golpe(t, olho, 0.08, 0.35) + 0.35 * golpe(t, bate, 0.06, 0.25);
    return (s: number) => {
      const idade = t - quando(s);
      if (idade < 0) return 0;
      return fica * (prender(idade / 0.1) * (1.15 * 2 ** (-idade / 0.7) + 0.2) + aviva);
    };
  };

  /** Abertura (0 recolhida, 1 aberta) e batida (positivo ergue) das asas. */
  const asaEm = (t: number) => {
    const nasce = quando(0.37);
    const abre = 0.34 * passo(t, nasce, nasce + 1.4) + 0.66 * passo(t, olho - 0.75, olho + 0.35);
    const ergue = 0.2 * passo(t, olho - 0.2, bate - 0.18) - 0.5 * passo(t, bate - 0.18, bate + 0.2) + 0.3 * passo(t, bate + 0.2, bate + 1.5);
    return { abre, ergue: ergue + 0.02 * Math.sin(t * 1.3), luz: passo(t, nasce, nasce + 0.9) * (1 - passo(t, r.titulo + 0.8, r.texto + 1.2)), sopro: golpe(t, bate, 0.1, 0.45) };
  };

  function asa(p: PalcoDoAto, t: number, lado: 1 | -1) {
    const { abre, ergue, luz, sopro } = asaEm(t);
    if (luz <= 0.004) return;
    const { g } = p, o = lugarDoMundo(p);
    const pt = (a: number, l: number, x0: number, y0: number) => ({ x: x0 + Math.sin(a) * l * lado * o.k, y: y0 - Math.cos(a) * l * o.k });
    const raiz = { x: o.x + (OMBRO.x + lado * 10) * o.k, y: o.y + (OMBRO.y + 12) * o.k };
    // Num celular em pé sobra céu em cima: a asa cresce para lá.
    const maior = p.largura < p.altura ? 1.08 : 1;
    const braco = lerpar(BRACO.fechado, BRACO.aberto, abre) - ergue;
    const pulso = pt(braco, BRACO.longo * maior * (0.55 + 0.45 * abre), raiz.x, raiz.y);
    const dedo = (i: number) => {
      // Os dedos de fora abrem primeiro e obedecem à batida com atraso, como pena no ar.
      const d = DEDOS[i]!, k = prender(abre * 1.25 - i * 0.06);
      return { a: lerpar(FECHADO, d.aberto, k * k * (3 - 2 * k)) - ergue * (1.25 - i * 0.12), l: d.longo * maior * (0.42 + 0.58 * k) };
    };
    const dedos = DEDOS.map((_, i) => dedo(i));

    // ---------- a cortina ----------
    g.globalCompositeOperation = 'lighter';
    const fio = fioDeAurora(), { dpr } = telaDoAto(), n = p.leve ? FIOS / 2 : FIOS;
    for (let i = 0; i <= n; i++) {
      // Do primeiro dedo ao último, e dali de volta ao corpo.
      const u = (i / n) * (dedos.length - 0.001), k = Math.floor(u), f = u - k;
      const d0 = dedos[k]!, d1 = dedos[k + 1] ?? { a: braco + Math.PI, l: Math.hypot(pulso.x - raiz.x, pulso.y - raiz.y) / o.k };
      const a = lerpar(d0.a, d1.a, f), l = lerpar(d0.l, d1.l, f) * (1 - 0.15 * Math.sin(Math.PI * f));
      const dobra = 0.5 + 0.5 * Math.sin(i * 0.55 * (FIOS / n) + t * 1.7 + 1.4 * Math.sin(i * 0.17 * (FIOS / n) - t * 0.9));
      const treme = 0.9 + 0.1 * Math.sin(t * 2.6 + i * 1.9);
      const grosso = Math.max(3, l * o.k * Math.abs(d1.a - d0.a) * (dedos.length / n) * 2.6);
      // Quase duzentos por quadro: a matriz posta de uma vez custa um quarto de guardar, mover, girar e devolver.
      const giro = lado > 0 ? a - Math.PI / 2 : -a - Math.PI / 2, c = Math.cos(giro) * dpr, s = Math.sin(giro) * dpr;
      g.setTransform(c, s, -s, c, pulso.x * dpr, pulso.y * dpr);
      g.globalAlpha = Math.min(1, luz * treme * (0.26 + 0.62 * dobra ** 2 + 0.4 * sopro));
      g.drawImage(fio, 0, -grosso / 2, l * o.k * (0.97 + 0.05 * dobra), grosso);
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // ---------- os ossos ----------
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = CLARO;
    g.globalAlpha = 0.92 * luz;
    const arco = (x0: number, y0: number, x1: number, y1: number, barriga: number) => Array.from({ length: 13 }, (_, j) => {
      const u = j / 12, m = Math.sin(Math.PI * u) * barriga;
      return { x: lerpar(x0, x1, u) + (y1 - y0) * m * lado, y: lerpar(y0, y1, u) - (x1 - x0) * m * lado };
    });
    const grossura = Math.max(1.6, 9 * o.k);
    risco(g, arco(raiz.x, raiz.y, pulso.x, pulso.y, 0.09), grossura * 2.6, (u) => Math.min(1, 0.25 + u * 6) * (1 - 0.62 * u ** 0.7));
    const pontas = dedos.map((d) => pt(d.a, d.l, pulso.x, pulso.y));
    pontas.forEach((q, i) => risco(g, arco(pulso.x, pulso.y, q.x, q.y, 0.07 - i * 0.022), grossura * (1 - i * 0.1), (u) => (1 - u) ** 0.7));
    // A garra do pulso.
    const garra = pt(braco - 0.5, 44, pulso.x, pulso.y);
    risco(g, arco(pulso.x, pulso.y, garra.x, garra.y, 0.25), grossura, (u) => 1 - u);
    // A barra da pele, em festões entre uma ponta e outra.
    g.strokeStyle = OURO;
    g.lineWidth = Math.max(0.7, 1.6 * o.k);
    g.globalAlpha = 0.6 * luz;
    g.beginPath();
    pontas.forEach((q, i) => {
      if (!i) return g.moveTo(q.x, q.y);
      const a = pontas[i - 1]!, m = { x: (a.x + q.x) / 2, y: (a.y + q.y) / 2 };
      g.quadraticCurveTo(lerpar(m.x, pulso.x, 0.24), lerpar(m.y, pulso.y, 0.24), q.x, q.y);
    });
    const fim = pontas.at(-1)!;
    g.quadraticCurveTo(lerpar((fim.x + raiz.x) / 2, pulso.x, 0.2), lerpar((fim.y + raiz.y) / 2, pulso.y, 0.2), raiz.x + lado * 60 * o.k, raiz.y + 30 * o.k);
    g.stroke();
  }

  /** O olho imenso no meio do céu. `abre` 0 a 1; `volta` 0 a 1 o leva para a cabeça do dragão. */
  function olhar(p: PalcoDoAto, t: number) {
    if (t < olho - 0.42) return;
    const { g } = p, destino = p.estrela(22);
    const abre = golpe(t, olho, 0.16, 1e6) * (1 + 0.05 * Math.sin((t - olho) * 9) * 2 ** (-(t - olho) / 0.2));
    const volta = passo(t, bate - 0.1, r.titulo - 0.12), some = 1 - passo(t, r.titulo + 2.2, r.fim - 2);
    if (some <= 0) return;
    const grande = Math.min(p.largura * 0.42, p.altura * 0.52), pequeno = Math.max(9, 30 * p.escala);
    const cx = lerpar(p.largura * POLO.x, destino.x, volta), cy = lerpar(p.altura * POLO.y, destino.y, volta);
    const W = grande * (pequeno / grande) ** volta, H = W * 0.53 * abre;
    // Antes de abrir, só a fenda acesa entre as pálpebras.
    const fenda = passo(t, olho - 0.42, olho - 0.04) * (1 - volta);
    const palpebra = () => {
      const w = W, h = H + W * 0.02 * fenda;
      g.moveTo(cx - w, cy + W * 0.1);
      g.bezierCurveTo(cx - w * 0.52, cy - h * 1.2, cx + w * 0.3, cy - h * 1.42, cx + w, cy - W * 0.06);
      g.bezierCurveTo(cx + w * 0.42, cy + h * 1.16, cx - w * 0.42, cy + h * 1.3, cx - w, cy + W * 0.1);
    };
    // Escuro antes da luz: por um tempo só existe o olho.
    const breu = passo(t, olho - 0.42, olho - 0.02) * (1 - passo(t, bate - 0.12, bate + 0.5));
    if (breu > 0) {
      g.globalAlpha = 0.95 * breu;
      g.fillStyle = BREU;
      g.fillRect(0, 0, p.largura, p.altura);
      g.globalCompositeOperation = 'lighter';
      g.save();
      g.translate(cx, cy);
      g.scale(1, 0.62);
      brilho(g, 0, 0, W * 2.3, BRASA, breu * (0.16 * fenda + 0.34 * golpe(t, olho, 0.08, 0.9)));
      g.restore();
      g.globalCompositeOperation = 'source-over';
    }
    g.save();
    g.globalAlpha = some * Math.max(breu, abre);
    g.beginPath();
    palpebra();
    g.fillStyle = '#140506';
    g.fill();
    g.clip();
    const R = W * 0.6;
    // A pupila se fecha com a própria luz; e o olhar procura quem está ali, uma vez.
    const mira = W * 0.045 * (passo(t, olho + 0.34, olho + 0.42) - passo(t, olho + 0.62, olho + 0.72));
    if (abre > 0) {
      g.drawImage(gravarIris(), cx - R + mira, cy - R, R * 2, R * 2);
      const pup = R * lerpar(0.42, 0.13, passo(t, olho + 0.1, olho + 0.5)), alto = R * 0.96;
      g.beginPath();
      g.moveTo(cx + mira, cy - alto);
      g.bezierCurveTo(cx + mira + pup * 1.1, cy - alto * 0.3, cx + mira + pup * 1.1, cy + alto * 0.3, cx + mira, cy + alto);
      g.bezierCurveTo(cx + mira - pup * 1.1, cy + alto * 0.3, cx + mira - pup * 1.1, cy - alto * 0.3, cx + mira, cy - alto);
      g.fillStyle = '#050203';
      g.fill();
      g.strokeStyle = CLARO;
      g.lineWidth = Math.max(0.8, W * 0.006);
      g.globalAlpha = 0.85 * some;
      g.stroke();
      // Sombra da pálpebra de cima e o vidro molhado.
      g.globalAlpha = 0.75 * some;
      g.beginPath();
      g.rect(cx - W * 1.2, cy - W * 1.4, W * 2.4, W * 2.8);
      g.moveTo(cx - W, cy + W * 0.1 + H * 0.22);
      g.bezierCurveTo(cx - W * 0.52, cy - H * 0.92, cx + W * 0.3, cy - H * 1.12, cx + W, cy - W * 0.06 + H * 0.22);
      g.lineTo(cx + W, cy + H * 2);
      g.lineTo(cx - W, cy + H * 2);
      g.fillStyle = '#0a0304';
      g.fill('evenodd');
      brilho(g, cx - R * 0.34 + mira * 0.4, cy - R * 0.36, R * 0.2, '#fffbe8', 0.95 * some);
    }
    g.restore();
    // A pele em volta: fiadas de escamas que crescem para longe do olho, cada uma com o seu risco de sombra.
    const pele = (1 - passo(volta, 0, 0.75)) * Math.max(fenda * 0.5, prender(abre));
    if (pele > 0.01) {
      const fiadas = p.leve ? 3 : 6;
      // Aberto o olho, a pele é sempre a mesma, só muda de tamanho: grava-se uma vez. Trezentas curvas por quadro eram o instante mais pesado do ato.
      if (Math.abs(abre - 1) < 0.06) {
        const { tela, l, a } = gravarTira(`pele ${fiadas}`, p, [-1.4 * grande, -1.12 * grande, 2.8 * grande, 2.24 * grande], (c) => escamas(c, 0, 0, grande, grande * 0.53, fiadas, 1));
        const k = W / grande, estica = k * (0.53 * abre + 0.02) / 0.55;
        g.globalAlpha = some * pele;
        g.drawImage(tela, cx - 1.4 * W, cy - 1.12 * grande * estica, l * k, a * estica);
      } else escamas(g, cx, cy, W, H, fiadas, some * pele);
    }
    g.strokeStyle = abre ? OURO : BRASA;
    g.lineWidth = Math.max(0.9, W * 0.012);
    g.globalAlpha = some * Math.max(fenda, abre);
    g.beginPath();
    palpebra();
    g.stroke();
    if (volta > 0.5) {
      g.globalCompositeOperation = 'lighter';
      brilho(g, cx, cy, W * 4, OURO, 0.5 * some * (volta - 0.5));
      g.globalCompositeOperation = 'source-over';
    }
  }

  /** A fenda de luz que corre a crista a partir do vale, e as rachaduras que descem dela. */
  function fenda(p: PalcoDoAto, t: number) {
    const forca = golpe(t, 0, 0.03, 0.9) * 0.75 + 0.42 * passo(t, 0, 0.6) * (1 - passo(t, bate, r.titulo + 0.6));
    // Antes do zero, uma brasa espera atrás do vale.
    const espera = passo(t, -P * 0.45, -0.7) * (t < 0 ? 1 - passo(t, -0.55, -0.12) * 0.85 : 0);
    const { g } = p, x0 = VALE.x * p.largura, y0 = serraEm(p, x0);
    g.globalCompositeOperation = 'lighter';
    if (espera > 0) {
      const respira = 0.8 + 0.2 * Math.cos((t / b) * VOLTA);
      g.save();
      g.translate(x0, y0);
      g.scale(1, 0.32);
      brilho(g, 0, 0, p.altura * 0.22, BRASA, 0.42 * espera * respira);
      g.restore();
    }
    if (forca > 0.004) {
      const corre = 1 - (1 - prender(t / 0.55)) ** 3, meia = p.largura * 0.56 * corre;
      g.save();
      g.translate(x0, y0);
      g.scale(1, 0.24);
      brilho(g, 0, 0, p.altura * (0.35 + 0.35 * corre), OURO, 0.75 * forca);
      g.restore();
      for (const [l, alfa] of [[13, 0.1], [5, 0.24], [1.7, 0.95]] as const) {
        g.globalAlpha = Math.min(1, alfa * forca * 1.25);
        riscarACrista(g, p, OURO, l, x0 - meia, x0 + meia);
      }
    }
    // Rachaduras: a luz desce pela pedra em ziguezague e esfria.
    const racha = golpe(t, 0.02, 0.05, 0.75);
    if (racha > 0.02) {
      g.fillStyle = OURO;
      for (let i = 0; i < 9; i++) {
        const s = (i % 2 ? 1 : -1) * (0.02 + 0.075 * i * (0.8 + 0.4 * acaso(i + 2))), x = x0 + s * p.altura * 1.1;
        if (x < 0 || x > p.largura) continue;
        const cresce = prender((t - 0.03 * i) / 0.4), n = 7, passoY = p.altura * 0.016 * (0.6 + acaso(i + 31));
        const pontos = [];
        for (let j = 0; j <= n * cresce; j++) pontos.push({ x: x + (acaso(i * 9 + j) - 0.5) * p.altura * 0.022 * (j ? 1 : 0) + s * j * 4, y: serraEm(p, x) + j * passoY });
        g.globalAlpha = Math.min(1, racha * (0.9 - i * 0.06));
        risco(g, pontos, 3.4, (u) => 1 - u);
      }
    }
    g.globalCompositeOperation = 'source-over';
  }

  return {
    virar: { modo: 'sobe', ms: 2600, x: 0.5, y: 0.85 },

    reger(t) {
      if (t < 0) {
        const k = passo(t, -P, -0.55), ar = passo(t, -0.55, 0);
        return { sombra: 0.94 * passo(t, -P, -P * 0.35), rastro: 0.85 * k ** 1.5 * (1 - 0.5 * ar), volta: -0.75 * k * k, desce: 0.55 * passo(t, -P, -P * 0.2) };
      }
      const amanhece = passo(t, bate - 0.05, bate + 0.55), x = andou(t);
      const some = 1 - passo(t, r.texto, r.fim - 1);
      const ondas = [];
      if (t < 2.4) ondas.push({ x: VALE.x, y: VALE.y, raio: 0.75 * t ** 0.8, forca: 0.55 * 2 ** (-t / 0.8) });
      // O ar entorta em volta do fogo.
      if (t > de && t < olho) {
        const i = Math.round(x * (CORPO.x.length - 1)), q = mundoNaJanela(CORPO.x[i]!, CORPO.y[i]!);
        ondas.push({ x: q.x, y: q.y, raio: 0.045 + 0.012 * Math.sin(t * 7), forca: 0.4 * passo(t, de, de + 0.4) });
      }
      if (t >= olho && t < olho + 2.4) ondas.push({ x: POLO.x, y: POLO.y, raio: 0.12 + 0.85 * (t - olho) ** 0.85, forca: 0.8 * 2 ** (-(t - olho) / 0.5) });
      if (t >= bate && t < bate + 3) ondas.push({ x: 0.5, y: 0.4, raio: 0.1 + 0.8 * (t - bate) ** 0.8, forca: 2 ** (-(t - bate) / 0.8) });
      return {
        sombra: (1 - 0.1 * x) * (1 - amanhece),
        // O sol da aurora espera bem fundo: sem ele, a manhã é só a fenda.
        desce: 0.5 * (1 - passo(t, bate - 0.1, r.titulo + 0.2)),
        rastro: 0.5 * golpe(t, bate, 0.25, 0.7),
        astrolabio: passo(t, de, olho) * 0.3 * some,
        anel: -0.12 * passo(t, 0, r.fim),
        // A luz sai do vale; por um tempo, enquanto só ele existe, sai do olho. A troca acontece no escuro.
        luzEm: t >= olho && t < bate ? POLO : VALE,
        feixes: 0.22 * golpe(t, 0, 0.1, 1.2) + 0.95 * golpe(t, bate, 0.18, 1.6) * some + 0.3 * golpe(t, olho, 0.1, 0.4),
        clarao: 0.42 * golpe(t, 0, 0.04, 0.28) + 0.5 * golpe(t, olho, 0.05, 0.2) + 0.62 * golpe(t, bate, 0.07, 0.3) + 0.22 * golpe(t, motivo[0]!, 0.06, 0.4),
        ondas: ondas.slice(-3),
      };
    },

    desenhar: ensaiar([0.3, ate - 0.3, olho + 0.2, bate + 0.4], (t, p) => {
      const { g } = p;
      const x = andou(t), acaba = 1 - passo(t, r.texto + 0.4, r.fim - 1.6);
      // ---------- as asas, por trás do corpo ----------
      asa(p, t, -1);
      asa(p, t, 1);
      // Antes do olho a cabeça ainda é cinza, e uma asa cortada por ela não se entenderia.
      if (t >= olho && t < r.texto + 1.2) esconderAtrasDoCorpo(p);

      fenda(p, t);

      // ---------- o corpo: cinza até o fogo passar, ouro depois ----------
      g.globalCompositeOperation = 'source-over';
      const respiro = 0.5 + 0.5 * Math.sin((t / (b * 4)) * VOLTA);
      const cinza = (t < 0 ? passo(t, -P, -P * 0.6) : 1) * (0.2 + 0.08 * respiro) * (1 - x);
      if (t < ate) corpoDoDragao(p, CINZA, cinza, [], 1);
      if (t > de && acaba > 0) {
        const feito = t >= ate;
        g.globalCompositeOperation = 'lighter';
        corpoDoDragao(p, OURO, 0.92 * acaba, feito ? [] : fachosDoCorpo(0, x), feito ? 1 : 0);
        if (!feito || t < bate + 0.8) corpoDoDragao(p, CLARO, 0.7 * (feito ? 0.8 * golpe(t, olho, 0.05, 0.4) : 1), fachosDoCorpo(Math.max(0, x - 0.16), x, (s) => 1 - (x - s) / 0.16));
        g.globalCompositeOperation = 'source-over';
      }

      // ---------- o fogo ----------
      if (t > de && t < r.titulo) {
        fogoNoCorpo(p, t, calor(t));
        const o = lugarDoMundo(p);
        // A cabeça do fogo.
        if (t < ate) {
          const i = Math.round(x * (CORPO.x.length - 1)), q = { x: o.x + CORPO.x[i]! * o.k, y: o.y + CORPO.y[i]! * o.k };
          g.globalCompositeOperation = 'lighter';
          brilho(g, q.x, q.y, 300 * o.k, BRASA, 0.5);
          brilho(g, q.x, q.y, 70 * o.k, CLARO, 0.7);
          g.globalCompositeOperation = 'source-over';
        }
      }
      if (t > de && t < r.titulo + 2) {
        const o = lugarDoMundo(p);
        g.globalCompositeOperation = 'lighter';
        fagulhas(g, t, p.leve ? 90 : 240, (j, s) => {
          const u = (j + acaso(j)) / (p.leve ? 90 : 240), i = Math.round(u * (CORPO.x.length - 1));
          s.x = o.x + (CORPO.x[i]! + (acaso(j + 4) - 0.5) * CORPO.w[i]! * 2) * o.k;
          s.y = o.y + (CORPO.y[i]! - 20) * o.k;
          return j % 5 ? quando(u) + acaso(j + 9) * 0.9 : olho + acaso(j + 2) * 0.35;
        }, { sobe: 210 * o.k + 30, vida: 1.7, cor: [CLARO, BRASA] });
        g.globalCompositeOperation = 'source-over';
      }

      // ---------- as estrelas ----------
      // No fim sobra a marca de metal do mapa.
      const vira = passo(t, r.fim - 3.5, r.fim - 0.4);
      mapaApagado(p, vira);
      for (let n = 0; n < 23; n++) {
        if (!p.lugares.has(n)) continue;
        const q = p.estrela(n), raio = raioNoMapa(n, p.escala), idade = t - chegadas[n]!;
        if (idade < 0) {
          rosa(g, q.x, q.y, raio * 0.8, CINZA, BREU, (t < 0 ? passo(t, -P, -P * 0.7) : 1) * 0.5);
          continue;
        }
        const pula = 1.5 * 2 ** (-idade / 0.22) * prender(idade / 0.06), onda = golpe(t, bate + Math.abs(n - 9) * 0.02, 0.06, 0.3);
        g.globalCompositeOperation = 'lighter';
        brilho(g, q.x, q.y, raio * (3 + 2 * pula), OURO, (0.45 + 0.5 * prender(pula) + 0.3 * onda) * (1 - 0.75 * passo(t, r.titulo, r.fim - 0.5)));
        g.globalCompositeOperation = 'source-over';
        rosa(g, q.x, q.y, raio * lerpar(1.25 + pula + 0.35 * onda, APAGADA_MENOR, vira), CLARO, OURO, 1 - vira, (1 - prender(idade / 0.5)) ** 2 * 1.6);
        g.fillStyle = CLARO;
        g.globalAlpha = 0.9;
        faiscas(g, q.x, q.y, raio * 1.6, prender(idade / 0.6));
      }

      olhar(p, t);
    }),
  };
};
