import { type QuadroCeu, paraTela } from '@/ceu/contrato';
import type { CoresDaHora } from './cores';
import { cruzou, desvio, modosDaCorda, normalEm, resto, type Toque, TREMOR } from './cordas';
import { aoLongo, comprimento, type Ponto, type Trecho } from './desenho';
import type { criarLuzes } from './luzes';

interface Fio extends Trecho {
  chave: string;
  l: number;
  /** 0 a 1: quanto da linha já foi traçado. */
  p: number;
  /** De que ponta o traço nasce: da estrela que já estava acesa. */
  inverso: boolean;
  tremor: Tremor | null;
}
interface Tremor extends Toque {
  /** Em ms, no relógio dos quadros. Pode ser daqui a pouco. */
  em: number;
  /** 0 a 1. */
  forca: number;
}

/** Unidades de mundo por segundo enquanto a linha se desenha. */
const TRACO = 210;
/** Pedaço da corda, em px de tela, junto à estrela: a rosa cobre, e a corda não chega lá. */
const VAO = 17;
/** Barriga da corda em px, do toque mais leve ao mais forte, e nunca mais que esta parte do comprimento. */
const BARRIGA = [9, 34] as const;
const BARRIGA_MAXIMA = 0.2;
/** O rastro que o olho guarda da corda: [quanto antes, em s, e com que alfa]. */
const FANTASMAS = [[0.011, 0.42], [0.022, 0.3], [0.034, 0.2], [0.048, 0.12]] as const;
/** Quem chega bem perto lê o que o gravador escreveu miúdo sob a primeira volta do dragão. */
const LETRA_MIUDA = { x: 878, y: 446, corpo: 5.4, giro: 0.16, de: 2.6, ate: 2.9 };
/** Escrita sempre neste corpo e ampliada: um corpo novo a cada quadro do zoom fazia o navegador procurar a fonte de novo. */
const CORPO = 24;
/** Folga, em ms, para o quadro que chega um fio antes da hora. */
const FOLGA = 4;
/** O que não acompanha a câmera nem o dedo não precisa de mais de 60 quadros. */
const PASSO_VIVO = 1000 / 60;

export interface Pincelada {
  /** 0 a 1: o desenho aparecendo na chegada. */
  surgir: number;
  /** Os brilhos passeiam, os halos respiram. */
  vagar: boolean;
  /** Pede menos movimento. */
  quieto: boolean;
  /** Ninguém vê: só pinta se a câmera andar. */
  coberto: boolean;
  fantasmas: boolean;
  k: number;
  cores: CoresDaHora;
  /** De quanto em quanto, em ms, se repinta o que só respira. */
  passo: number;
  /** Teto de pontos por px. */
  dprMaximo: number;
}

/**
 * As linhas do dragão e as luzes das estrelas, em canvas do tamanho da tela: um SVG ampliado pela câmera
 * borra ou custa um redesenho inteiro por quadro. Parado, repinta devagar; só a câmera e o gesto pedem todos os quadros.
 */
export function criarLinhas(tela: HTMLCanvasElement, luzes: ReturnType<typeof criarLuzes>) {
  const g = tela.getContext('2d')!;
  let fios: Fio[] = [];
  let acesas: ReadonlySet<string> = new Set();
  let cores: CoresDaHora;
  let inscricao: readonly string[] = [];
  let pintadoEm = -1e9;
  /** As linhas quietas de uma vez só, e o pontilhado das apagadas. Valem enquanto a câmera não anda. */
  let cheias = new Path2D();
  let pontilhado = new Path2D();
  let sujo = true;
  let clarao = 0;
  let k0 = 1;
  /** A que o canvas já tem. Dizer a fonte de novo obriga o navegador a pôr o estilo da página em dia. */
  let fonte = '';
  let conta: { largura: number; altura: number; dpr: number } = { largura: 0, altura: 0, dpr: 1 };

  const aceso = (f: Fio) => acesas.has(f.de) && acesas.has(f.ate);

  function ajustar(largura: number, altura: number, dprMaximo: number) {
    const dpr = Math.min(dprMaximo, window.devicePixelRatio || 1);
    if (conta.largura === largura && conta.altura === altura && conta.dpr === dpr) return;
    conta = { largura, altura, dpr };
    tela.width = Math.round(largura * dpr);
    tela.height = Math.round(altura * dpr);
    fonte = '';
    sujo = true;
  }

  /** A corda em movimento: o fio de agora, o borrão dos instantes anteriores e a faísca onde o dedo passou. */
  function dedilhada(f: Fio, { em, d, sentido, forca }: Tremor, viva: number, q: QuadroCeu, k: number, vao: number, mexe: boolean, fantasmas: boolean) {
    const t = (q.agora - em) / 1000;
    const px = (p: Ponto) => paraTela(q.camera, q.viewport, p);
    const l = f.l - 2 * vao;
    const lpx = l * q.escala;
    const barriga = Math.min(lpx * BARRIGA_MAXIMA, (BARRIGA[0] + (BARRIGA[1] - BARRIGA[0]) * forca) * k) * sentido;
    // Curta treme mais depressa, como tem de ser; mais que isto o olho já não acompanha.
    const hz = Math.min(11, Math.max(5.5, 1500 / lpx));
    const n = Math.min(44, Math.max(12, Math.round(lpx / 6)));
    const base = Array.from({ length: n + 1 }, (_, j) => {
      const { p, nx, ny } = normalEm(f.pontos, vao + (l * j) / n);
      return { ...px(p), nx, ny, u: j / n };
    });
    const fio = (quando: number, largura: number, alfa: number) => {
      const modos = mexe && quando >= 0 ? modosDaCorda(quando, (d - vao) / l, hz) : null;
      g.beginPath();
      for (const b of base) {
        const y = modos ? desvio(b.u, modos) * barriga : 0;
        g.lineTo(b.x + b.nx * y, b.y + b.ny * y);
      }
      g.lineWidth = largura;
      g.globalAlpha = alfa;
      g.stroke();
    };
    // Apagada, a corda só existe enquanto soa.
    const chao = f.p >= 1 ? 1 : 0;
    g.strokeStyle = cores.luz;
    fio(t, 8 * k, 0.13 * chao + 0.26 * viva);
    if (mexe && fantasmas) for (const [antes, alfa] of FANTASMAS) fio(t - antes, 1.5, alfa * Math.min(1, viva * 2.4));
    fio(t, 1.5 + 1.1 * viva, Math.min(1, 0.82 * chao + 1.7 * viva));
    const brasa = Math.exp(-t * 5.5) * forca;
    if (brasa < 0.02) return;
    const c = px(aoLongo(f.pontos, d));
    g.fillStyle = cores.luz;
    for (const [r, alfa] of [[15, 0.12], [8, 0.3], [2.6, 1]] as const) {
      g.globalAlpha = alfa * Math.min(1, brasa * 1.6);
      g.beginPath();
      g.arc(c.x, c.y, r * k * (0.6 + 0.6 * brasa), 0, 7);
      g.fill();
    }
  }

  function escrever(q: QuadroCeu) {
    const { x, y, corpo, giro, de, ate } = LETRA_MIUDA;
    const nitidez = Math.min(1, (q.camera.zoom - de) / (ate - de));
    if (nitidez <= 0 || !inscricao.length) return;
    const p = paraTela(q.camera, q.viewport, { x, y });
    const longe = 60 * corpo * q.escala;
    if (p.x < -longe || p.y < -longe || p.x > q.viewport.largura + longe || p.y > q.viewport.altura + longe) return;
    const escala = (corpo * q.escala) / CORPO;
    if (fonte !== cores.letra) g.font = `italic 500 ${CORPO}px ${(fonte = cores.letra)}`;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(giro);
    g.scale(escala, escala);
    g.textAlign = 'center';
    g.fillStyle = cores.metal;
    g.globalAlpha = 0.9 * nitidez;
    inscricao.forEach((linha, i) => g.fillText(linha, 0, i * CORPO * 1.35));
    g.restore();
  }

  return {
    definirTrechos(trechos: Trecho[]) {
      const antes = new Map(fios.map((f) => [f.chave, f]));
      fios = trechos.map((t) => {
        const chave = `${t.de}|${t.ate}`;
        const velho = antes.get(chave);
        return { ...t, chave, l: comprimento(t.pontos), p: velho?.p ?? 0, inverso: false, tremor: velho?.tremor ?? null };
      });
      sujo = true;
    },
    acender(novas: ReadonlySet<string>) {
      for (const f of fios) if (!aceso(f) && novas.has(f.de) && novas.has(f.ate)) f.inverso = acesas.has(f.ate);
      acesas = new Set(novas);
      for (const f of fios) if (!aceso(f)) f.p = 0;
      sujo = true;
    },
    /** Todas as linhas ardem por um instante. */
    clarear: () => void (clarao = 1),
    inscrever(linhas: readonly string[]) {
      inscricao = linhas;
      sujo = true;
    },
    get quantas() {
      return fios.length;
    },
    /** As cordas que o gesto cruzou entre dois pontos do mundo, com o comprimento de cada uma. */
    cruzadas(a: Ponto, b: Ponto, escala: number) {
      const vao = (VAO * k0) / escala;
      return fios.flatMap((f, i) => {
        const toque = cruzou(f.pontos, a, b, vao);
        return toque ? [{ i, l: f.l, toque }] : [];
      });
    },
    /** Faz a corda vibrar a partir de `em` (ms). Sem `toque`, pinçada no meio. */
    vibrar(i: number, forca: number, em: number, toque?: Toque) {
      const f = fios[i];
      if (f) f.tremor = { d: f.l / 2, sentido: i % 2 ? 1 : -1, ...toque, em, forca };
    },
    desenhar(q: QuadroCeu, { surgir, vagar, quieto, coberto, fantasmas, k, cores: novas, passo, dprMaximo }: Pincelada) {
      k0 = k;
      ajustar(q.viewport.largura, q.viewport.altura, dprMaximo);
      let crescendo = false;
      let tremendo = false;
      for (const f of fios) {
        if (f.tremor) {
          if (q.agora - f.tremor.em > TREMOR * 1000) {
            f.tremor = null;
            sujo = true;
          } else if (q.agora >= f.tremor.em) tremendo = true;
        }
        if (aceso(f) && f.p < 1) {
          f.p = Math.min(1, f.p + (q.dt * TRACO) / Math.max(60, f.l));
          crescendo = true;
        }
      }
      if (clarao > 0) clarao = Math.max(0, clarao - q.dt / 2.6);
      if (novas !== cores) sujo = true;
      cores = novas;
      if (surgir < 1 || crescendo || tremendo) sujo = true;
      if (!q.mudou) {
        const desde = q.agora - pintadoEm + FOLGA;
        const vivo = sujo || clarao > 0 || luzes.passando(q.agora);
        const respira = vagar && !coberto && (acesas.size > 1 || luzes.respira);
        if (vivo ? desde < PASSO_VIVO : !respira || desde < passo) return;
      }
      const refazer = q.mudou || sujo;
      sujo = false;
      pintadoEm = q.agora;

      const { dpr, largura, altura } = conta;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, largura, altura);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const px = (p: Ponto) => paraTela(q.camera, q.viewport, p);
      const vao = (VAO * k) / q.escala;
      /** O pedaço da linha entre `a` e `b`, como caminho. */
      const riscar = (onde: Path2D, f: Fio, a: number, b: number) => {
        const p0 = px(aoLongo(f.pontos, a));
        onde.moveTo(p0.x, p0.y);
        let d = 0;
        for (let j = 1; j < f.pontos.length - 1; j++) {
          d += Math.hypot(f.pontos[j]!.x - f.pontos[j - 1]!.x, f.pontos[j]!.y - f.pontos[j - 1]!.y);
          if (d > a && d < b) {
            const p = px(f.pontos[j]!);
            onde.lineTo(p.x, p.y);
          }
        }
        const p1 = px(aoLongo(f.pontos, b));
        onde.lineTo(p1.x, p1.y);
      };
      /** Apagada: pontilhado de carta celeste. */
      const pontilhar = (onde: Path2D, f: Fio, vez: number) => {
        const [ini, vai] = [vao, f.l - 2 * vao];
        const n = Math.max(2, Math.floor((vai * q.escala) / 9));
        for (let j = 0; j <= n * vez; j++) {
          const p = px(aoLongo(f.pontos, ini + (vai * j) / n));
          if (p.x < -2 || p.y < -2 || p.x > largura + 2 || p.y > altura + 2) continue;
          const r = j % 4 ? 0.95 : 1.6;
          onde.moveTo(p.x + r, p.y);
          onde.arc(p.x, p.y, r, 0, 7);
        }
      };
      const tracar = (caminho: Path2D, vez: number) => {
        g.strokeStyle = cores.luz;
        g.globalAlpha = 0.13 * vez + clarao * 0.3;
        g.lineWidth = 8 * k + clarao * 12;
        g.stroke(caminho);
        g.globalAlpha = Math.min(1, 0.82 * vez + clarao);
        g.lineWidth = 1.5 + clarao * 1.5;
        g.stroke(caminho);
      };
      const pontear = (caminho: Path2D, alfa: number) => {
        g.fillStyle = cores.metal;
        g.globalAlpha = 0.78 * alfa;
        g.fill(caminho);
      };
      /** A ponta do traço é uma brasa; depois, um brilho passeia pela linha de vez em quando. */
      const brasa = (f: Fio, onde: number, forca: number) => {
        const p = px(aoLongo(f.pontos, onde));
        if (p.x < -9 || p.y < -9 || p.x > largura + 9 || p.y > altura + 9) return;
        g.fillStyle = cores.luz;
        for (const [r, alfa] of [[7, 0.14], [4, 0.28], [1.9, 1]] as const) {
          g.globalAlpha = alfa * forca;
          g.beginPath();
          g.arc(p.x, p.y, r * k, 0, 7);
          g.fill();
        }
      };

      if (refazer) {
        cheias = new Path2D();
        pontilhado = new Path2D();
      }
      const soltas: (() => void)[] = [];
      fios.forEach((f, i) => {
        const vez = Math.max(0, Math.min(1, surgir * (fios.length + 7) - i));
        if (vez <= 0 || f.l < vao * 2.2) return;
        const [ini, fim] = [vao, f.l - vao];
        const tremor = f.tremor && q.agora >= f.tremor.em ? f.tremor : null;
        const viva = tremor ? resto((q.agora - tremor.em) / 1000) * tremor.forca : 0;
        const quieta = vez === 1 && !tremor;
        if (f.p < 1) {
          if (!quieta) {
            const pontos = new Path2D();
            pontilhar(pontos, f, vez);
            pontear(pontos, vez * (1 - 0.7 * viva));
          } else if (refazer) pontilhar(pontilhado, f, 1);
        }
        if (tremor && (f.p <= 0 || f.p >= 1)) return void soltas.push(() => dedilhada(f, tremor, viva, q, k, vao, !quieto, fantasmas));
        if (f.p <= 0) return;
        if (f.p < 1 || !quieta) {
          const e = 1 - (1 - f.p) ** 2;
          const [a, b] = f.inverso ? [fim - (fim - ini) * e, fim] : [ini, ini + (fim - ini) * e];
          const caminho = new Path2D();
          riscar(caminho, f, a, b);
          tracar(caminho, vez);
          if (f.p < 1) return brasa(f, f.inverso ? a : b, vez);
        } else if (refazer) riscar(cheias, f, ini, fim);
        if (!vagar) return;
        const volta = ((q.agora / 1000) * 0.17 + i * 0.39) % 1;
        soltas.push(() => brasa(f, ini + (fim - ini) * volta, Math.sin(volta * Math.PI) * 0.75 * vez));
      });
      pontear(pontilhado, 1);
      tracar(cheias, 1);
      for (const pintar of soltas) pintar();
      luzes.pintar(g, q, cores, k, dpr, quieto, vagar);
      escrever(q);
      g.globalAlpha = 1;
    },
  };
}
