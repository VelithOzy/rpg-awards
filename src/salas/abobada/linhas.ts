import { type QuadroCeu, paraTela } from '@/ceu/contrato';
import { aoLongo, comprimento, type Ponto, type Trecho } from './desenho';

interface Cores { luz: string; metal: string }
interface Fio extends Trecho {
  chave: string;
  l: number;
  /** 0 a 1: quanto da linha já foi traçado. */
  p: number;
  /** De que ponta o traço nasce: da estrela que já estava acesa. */
  inverso: boolean;
}

/** Unidades de mundo por segundo enquanto a linha se desenha. */
const TRACO = 210;

/**
 * As linhas do dragão, em canvas do tamanho da tela: um SVG ampliado pela câmera
 * borra ou custa um redesenho inteiro por quadro.
 */
export function criarLinhas(tela: HTMLCanvasElement) {
  const g = tela.getContext('2d')!;
  let fios: Fio[] = [];
  let acesas: ReadonlySet<string> = new Set();
  let cores: Cores = { luz: '#fff', metal: '#fff' };
  let corLidaEm = -1e9;
  let sujo = true;
  let clarao = 0;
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

  return {
    definirTrechos(trechos: Trecho[]) {
      const antes = new Map(fios.map((f) => [f.chave, f]));
      fios = trechos.map((t) => {
        const chave = `${t.de}|${t.ate}`;
        return { ...t, chave, l: comprimento(t.pontos), p: antes.get(chave)?.p ?? 0, inverso: false };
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
    desenhar(q: QuadroCeu, { surgir, vagar, k }: { surgir: number; vagar: boolean; k: number }) {
      ajustar(q.viewport.largura, q.viewport.altura);
      let crescendo = false;
      for (const f of fios) {
        if (aceso(f) && f.p < 1) {
          f.p = Math.min(1, f.p + (q.dt * TRACO) / Math.max(60, f.l));
          crescendo = true;
        }
      }
      if (clarao > 0) clarao = Math.max(0, clarao - q.dt / 2.6);
      if (q.agora - corLidaEm > 400) {
        // As cores são registradas e passam aos poucos quando a hora muda.
        const c = getComputedStyle(document.documentElement);
        const novas = { luz: c.getPropertyValue('--luz').trim(), metal: c.getPropertyValue('--metal').trim() };
        if (novas.luz !== cores.luz || novas.metal !== cores.metal) sujo = true;
        cores = novas;
        corLidaEm = q.agora;
      }
      if (!q.mudou && !crescendo && !clarao && !sujo && !(vagar && acesas.size > 1) && surgir >= 1) return;
      sujo = surgir < 1;

      const { dpr } = conta;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, conta.largura, conta.altura);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      const px = (p: Ponto) => paraTela(q.camera, q.viewport, p);
      const vao = (17 * k) / q.escala;

      fios.forEach((f, i) => {
        const vez = Math.max(0, Math.min(1, surgir * (fios.length + 7) - i) / 1);
        if (vez <= 0 || f.l < vao * 2.2) return;
        const [ini, fim] = [vao, f.l - vao];

        if (f.p < 1) {
          // Apagada: pontilhado de carta celeste.
          const n = Math.max(2, Math.floor(((fim - ini) * q.escala) / 9));
          g.fillStyle = cores.metal;
          g.globalAlpha = 0.78 * vez;
          for (let j = 0; j <= n * vez; j++) {
            const p = px(aoLongo(f.pontos, ini + ((fim - ini) * j) / n));
            g.beginPath();
            g.arc(p.x, p.y, j % 4 ? 0.95 : 1.6, 0, 7);
            g.fill();
          }
        }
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
      g.globalAlpha = 1;
    },
  };
}
