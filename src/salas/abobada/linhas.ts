import { type QuadroCeu, paraTela } from '@/ceu/contrato';
import { cruzou, desvio, modosDaCorda, normalEm, resto, type Toque, TREMOR } from './cordas';
import { aoLongo, comprimento, type Ponto, type Trecho } from './desenho';

interface Cores { luz: string; metal: string; letra: string }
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

/**
 * As linhas do dragão, em canvas do tamanho da tela: um SVG ampliado pela câmera
 * borra ou custa um redesenho inteiro por quadro.
 */
export function criarLinhas(tela: HTMLCanvasElement) {
  const g = tela.getContext('2d')!;
  let fios: Fio[] = [];
  let acesas: ReadonlySet<string> = new Set();
  let cores: Cores = { luz: '#fff', metal: '#fff', letra: 'serif' };
  let inscricao: readonly string[] = [];
  let corLidaEm = -1e9;
  let sujo = true;
  let clarao = 0;
  let k0 = 1;
  let conta: { largura: number; altura: number; dpr: number } = { largura: 0, altura: 0, dpr: 1 };

  const aceso = (f: Fio) => acesas.has(f.de) && acesas.has(f.ate);

  function ajustar(largura: number, altura: number) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (conta.largura === largura && conta.altura === altura && conta.dpr === dpr) return;
    conta = { largura, altura, dpr };
    tela.width = Math.round(largura * dpr);
    tela.height = Math.round(altura * dpr);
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
    g.save();
    g.translate(p.x, p.y);
    g.rotate(giro);
    g.font = `italic 500 ${(corpo * q.escala).toFixed(1)}px ${cores.letra}`;
    g.textAlign = 'center';
    g.fillStyle = cores.metal;
    g.globalAlpha = 0.9 * nitidez;
    inscricao.forEach((linha, i) => g.fillText(linha, 0, i * corpo * 1.35 * q.escala));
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
    desenhar(q: QuadroCeu, { surgir, vagar, fantasmas, k }: { surgir: number; vagar: boolean; fantasmas: boolean; k: number }) {
      k0 = k;
      ajustar(q.viewport.largura, q.viewport.altura);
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
      if (q.agora - corLidaEm > 400) {
        // As cores são registradas e passam aos poucos quando a hora muda.
        const c = getComputedStyle(document.documentElement);
        const novas = { luz: c.getPropertyValue('--luz').trim(), metal: c.getPropertyValue('--metal').trim(), letra: c.getPropertyValue('--fonte-texto').trim() };
        if (novas.luz !== cores.luz || novas.metal !== cores.metal) sujo = true;
        cores = novas;
        corLidaEm = q.agora;
      }
      if (!q.mudou && !crescendo && !tremendo && !clarao && !sujo && !(vagar && acesas.size > 1) && surgir >= 1) return;
      sujo = surgir < 1;

      const { dpr } = conta;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, conta.largura, conta.altura);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const px = (p: Ponto) => paraTela(q.camera, q.viewport, p);
      const vao = (VAO * k) / q.escala;

      fios.forEach((f, i) => {
        const vez = Math.max(0, Math.min(1, surgir * (fios.length + 7) - i) / 1);
        if (vez <= 0 || f.l < vao * 2.2) return;
        const [ini, fim] = [vao, f.l - vao];
        const tremor = f.tremor && q.agora >= f.tremor.em ? f.tremor : null;
        const viva = tremor ? resto((q.agora - tremor.em) / 1000) * tremor.forca : 0;

        if (f.p < 1) {
          // Apagada: pontilhado de carta celeste.
          const n = Math.max(2, Math.floor(((fim - ini) * q.escala) / 9));
          g.fillStyle = cores.metal;
          g.globalAlpha = 0.78 * vez * (1 - 0.7 * viva);
          for (let j = 0; j <= n * vez; j++) {
            const p = px(aoLongo(f.pontos, ini + ((fim - ini) * j) / n));
            g.beginPath();
            g.arc(p.x, p.y, j % 4 ? 0.95 : 1.6, 0, 7);
            g.fill();
          }
        }
        if (tremor && (f.p <= 0 || f.p >= 1)) return dedilhada(f, tremor, viva, q, k, vao, vagar, fantasmas);
        if (f.p > 0) {
          const e = 1 - (1 - f.p) ** 2;
          const [a, b] = f.inverso ? [fim - (fim - ini) * e, fim] : [ini, ini + (fim - ini) * e];
          const traçar = () => {
            g.beginPath();
            const p0 = px(aoLongo(f.pontos, a));
            g.moveTo(p0.x, p0.y);
            let d = 0;
            for (let j = 1; j < f.pontos.length - 1; j++) {
              d += Math.hypot(f.pontos[j]!.x - f.pontos[j - 1]!.x, f.pontos[j]!.y - f.pontos[j - 1]!.y);
              if (d > a && d < b) {
                const p = px(f.pontos[j]!);
                g.lineTo(p.x, p.y);
              }
            }
            const p1 = px(aoLongo(f.pontos, b));
            g.lineTo(p1.x, p1.y);
            g.stroke();
          };
          g.strokeStyle = cores.luz;
          g.globalAlpha = 0.13 * vez + clarao * 0.3;
          g.lineWidth = 8 * k + clarao * 12;
          traçar();
          g.globalAlpha = Math.min(1, 0.82 * vez + clarao);
          g.lineWidth = 1.5 + clarao * 1.5;
          traçar();
          // A ponta do traço é uma brasa; depois, um brilho passeia pela linha de vez em quando.
          const viaja = f.p < 1 ? (f.inverso ? a : b) : vagar ? ini + (fim - ini) * (((q.agora / 1000) * 0.17 + i * 0.39) % 1) : -1;
          if (viaja >= 0) {
            const p = px(aoLongo(f.pontos, viaja));
            const forca = f.p < 1 ? 1 : Math.sin((((q.agora / 1000) * 0.17 + i * 0.39) % 1) * Math.PI) * 0.75;
            g.fillStyle = cores.luz;
            for (const [r, al] of [[7, 0.14], [4, 0.28], [1.9, 1]] as const) {
              g.globalAlpha = al * forca * vez;
              g.beginPath();
              g.arc(p.x, p.y, r * k, 0, 7);
              g.fill();
            }
          }
        }
      });
      escrever(q);
      g.globalAlpha = 1;
    },
  };
}
