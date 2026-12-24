import { useEffect, useRef } from 'react';
import { ESTRELAS } from '@/dados/constelacao';
import type { Arcano, Indicacao } from '@/nucleo/tipos';
import { som } from '@/som';
import { useMovimentoReduzido } from '@/ui';
import type { Leitura } from './modelo';

/** `prontas`: o desenho final, sem viagem. */
export type Momento = 'soltas' | 'lendo' | 'juntas' | 'prontas';
interface Props {
  arcanos: Pick<Arcano, 'id' | 'lugar' | 'romano' | 'tintas'>[];
  indicacoes: Indicacao[];
  leitura: Leitura | null;
  momento: Momento;
  /** 0 a 1: quantas já foram lidas, em `lendo`. */
  progresso?: number;
  /** Todas chegaram ao lugar. */
  aoTerminar?: () => void;
}

interface Astro {
  arcano: number;
  /** Lugar solto, em fração da tela, e o ritmo da deriva. */
  sx: number; sy: number; fase: number; ritmo: number;
  tam: number; brilho: HTMLCanvasElement; grande: boolean;
  /** Desvio dentro da constelação, em raios. null: ficou a conferir. */
  dx: number; dy: number; solta: boolean;
  atraso: number; curva: number;
}

const PASSO = 0.105;
const VOO = 1.35;
const suave = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
/** Sorteio fixo por posição: a mesma leitura desenha o mesmo céu. */
const sorte = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** Núcleo nítido, halo da cor e, nas grandes, quatro pontas finas. */
function fazerBrilho(cor: string, pontas = false): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.085, '#fff');
  r.addColorStop(0.13, `color-mix(in srgb, ${cor} 80%, transparent)`);
  r.addColorStop(0.24, `color-mix(in srgb, ${cor} 26%, transparent)`);
  r.addColorStop(0.55, `color-mix(in srgb, ${cor} 7%, transparent)`);
  r.addColorStop(1, 'transparent');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  if (pontas) {
    g.fillStyle = `color-mix(in srgb, ${cor} 60%, white)`;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, d = i % 2 ? 5 : 46;
      g.lineTo(64 + Math.cos(a) * d, 64 + Math.sin(a) * d);
    }
    g.fill();
  }
  return c;
}

/** Cada indicação é uma estrela. Lidas, juntam-se em constelações sobre o corpo do dragão. */
export function Constelacoes({ arcanos, indicacoes, leitura, momento, progresso = 0, aoTerminar }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const reduzido = useMovimentoReduzido();
  const vivo = useRef({ momento, progresso, aoTerminar });
  vivo.current = { momento, progresso, aoTerminar };
  const inicio = useRef<number | null>(null);

  useEffect(() => {
    const el = tela.current!;
    const g = el.getContext('2d')!;
    // Categoria sem indicação não tem estrela, e a espinha passa direto por ela.
    const ordem = arcanos.filter((a) => indicacoes.some((i) => i.arcanoId === a.id)).sort((a, b) => a.lugar - b.lugar);
    const brilhos = ordem.map((a) => fazerBrilho(a.tintas.papel));
    const luz = getComputedStyle(el).getPropertyValue('--luz').trim() || '#ffe0b0';
    const grandes = ordem.map((a) => fazerBrilho(a.tintas.papel, true));
    const neutro = fazerBrilho(luz), neutroGrande = fazerBrilho(luz, true);
    const raioDoGrupo: number[] = [];

    const astros: Astro[] = [];
    const lacos: [number, number][] = [];
    ordem.forEach((a, k) => {
      const la = leitura?.arcanos[a.id];
      const grupos = la ? [...la.grupos.map((x) => x.membros), ...la.aConferir.map((m) => [m])] : indicacoes.filter((i) => i.arcanoId === a.id).map((i) => [i.id]);
      const soltas = la?.grupos.length ?? grupos.length;
      grupos.sort((x, y) => (la ? 0 : 1) * (y.length - x.length));
      grupos.forEach((membros, n) => {
        // Grupos em espiral de girassol: os maiores no meio, sem sobrepor.
        const ang = n * 2.399963 + k, longe = Math.sqrt((n + 0.35) / Math.max(1, grupos.length));
        const gx = Math.cos(ang) * longe, gy = Math.sin(ang) * longe;
        const r = membros.length > 1 ? 0.13 + membros.length * 0.022 : 0;
        const primeira = astros.length;
        membros.forEach((id, m) => {
          const s = [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 9973;
          const aa = ang + (m / membros.length) * Math.PI * 2 + sorte(s) * 0.7;
          astros.push({
            arcano: k, sx: sorte(s + 1), sy: sorte(s + 2), fase: sorte(s + 3) * 6.28, ritmo: 0.25 + sorte(s + 4) * 0.5,
            tam: 0.6 + sorte(s + 5) * 0.8 + (sorte(s + 8) > 0.8 ? 0.7 : 0) + (membros.length > 1 ? 0.3 : 0), brilho: (sorte(s + 8) > 0.8 ? grandes : brilhos)[k]!, grande: sorte(s + 8) > 0.8,
            dx: gx + Math.cos(aa) * r, dy: gy + Math.sin(aa) * r, solta: Boolean(la) && n >= soltas,
            atraso: k * PASSO + sorte(s + 6) * 0.3, curva: (sorte(s + 7) - 0.5) * 0.5,
          });
          if (m) lacos.push([astros.length - 2, astros.length - 1]);
        });
        if (membros.length > 2) lacos.push([astros.length - 1, primeira]);
      });
    });

    let W = 0, H = 0, raio = 30;
    let centros: { x: number; y: number }[] = [];
    const medir = () => {
      const caixa = el.getBoundingClientRect();
      const dpr = Math.min(2, devicePixelRatio || 1);
      W = caixa.width; H = caixa.height;
      el.width = Math.round(W * dpr); el.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const usadas = ordem.map((a) => ESTRELAS[a.lugar]!);
      const xs = usadas.map((e) => e.x), ys = usadas.map((e) => e.y);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const largo = W > 760;
      // O texto mora à esquerda no desktop e embaixo no celular; o dragão fica com o resto.
      const area = largo ? { x: W * 0.35, y: 56, w: W * 0.65 - 70, h: H - 112 } : { x: 30, y: 34, w: W - 60, h: H * 0.56 };
      centros = usadas.map((e) => ({ x: area.x + ((e.x - x0) / (x1 - x0 || 1)) * area.w, y: area.y + ((e.y - y0) / (y1 - y0 || 1)) * area.h }));
      const perto = centros.map((c, i) => Math.min(...centros.map((d, j) => (i === j ? 1e9 : Math.hypot(c.x - d.x, c.y - d.y)))));
      raio = Math.max(8, Math.min(48, [...perto].sort((a, b) => a - b)[Math.floor(perto.length / 4)]! * 0.5));
      centros.forEach((_, i) => (raioDoGrupo[i] = raio * Math.min(1, 0.45 + 0.55 * Math.sqrt(astros.filter((s) => s.arcano === i).length / 9))));
    };
    medir();

    const fim = ordem.length * PASSO + VOO + 0.6;
    // Uma indicação nova redesenha tudo; quem já tinha chegado não chega de novo.
    const jaFoi = inicio.current !== null;
    let tocadas = jaFoi ? ordem.length : 0, acabou = false, quadro = 0;
    const pos: { x: number; y: number; p: number }[] = astros.map(() => ({ x: 0, y: 0, p: 0 }));

    const pintar = (agora: number) => {
      const t = agora / 1000;
      const { momento: m, progresso: lido } = vivo.current;
      if (m === 'juntas' && inicio.current === null) inicio.current = t;
      if (m !== 'juntas') inicio.current = null;
      const passou = m === 'prontas' ? 99 : inicio.current === null ? -1 : reduzido ? 99 : t - inicio.current;
      g.clearRect(0, 0, W, H);

      // A espinha do dragão aparece por onde as estrelas já chegaram.
      if (passou > 0) {
        g.lineWidth = 1;
        for (let k = 1; k < centros.length; k++) {
          const a = suave((passou - k * PASSO - VOO * 0.8) / 0.7);
          if (!a) continue;
          const [de, para] = [centros[k - 1]!, centros[k]!];
          const d = Math.hypot(para.x - de.x, para.y - de.y) || 1, folga = Math.min(raio * 1.15, d / 2.4);
          const [ux, uy] = [(para.x - de.x) / d, (para.y - de.y) / d];
          const [ax, ay] = [de.x + ux * folga, de.y + uy * folga], resto = (d - folga * 2) * a;
          g.strokeStyle = 'rgb(255 255 255 / 0.28)';
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + ux * resto, ay + uy * resto); g.stroke();
        }
      }
      const lidas = lido * astros.length;
      astros.forEach((s, i) => {
        const c = centros[s.arcano]!, rg = raioDoGrupo[s.arcano]!;
        const deriva = reduzido ? 0 : 1;
        const lx = 14 + s.sx * (W - 28) + Math.sin(t * s.ritmo * 0.6 + s.fase) * 9 * deriva;
        const ly = 14 + s.sy * (H - 28) + Math.cos(t * s.ritmo * 0.5 + s.fase) * 7 * deriva;
        const p = passou < 0 ? 0 : suave((passou - s.atraso) / VOO);
        const tx = c.x + s.dx * rg, ty = c.y + s.dy * rg;
        const arco = Math.sin(p * Math.PI) * s.curva;
        pos[i] = { x: lx + (tx - lx) * p - (ty - ly) * arco, y: ly + (ty - ly) * p + (tx - lx) * arco, p };
      });
      // Os laços entre quem fala da mesma coisa.
      for (const [a, b] of lacos) {
        const p = Math.min(pos[a]!.p, pos[b]!.p);
        if (p < 0.96) continue;
        const s = astros[a]!;
        g.strokeStyle = ordem[s.arcano]!.tintas.papel;
        g.globalAlpha = 0.95 * Math.min(1, passou - s.atraso - VOO + 0.2);
        g.lineWidth = 1.6;
        if (g.globalAlpha <= 0) continue;
        g.beginPath(); g.moveTo(pos[a]!.x, pos[a]!.y); g.lineTo(pos[b]!.x, pos[b]!.y); g.stroke();
      }
      g.globalCompositeOperation = 'lighter';
      astros.forEach((s, i) => {
        const { x, y, p } = pos[i]!;
        const lida = m === 'lendo' ? Math.max(0, Math.min(1, lidas - i)) : 1;
        const pisca = reduzido ? 1 : 0.86 + 0.14 * Math.sin(t * (1.2 + s.ritmo) + s.fase);
        const tam = s.tam * (13 + 4 * Math.sin(p * Math.PI)) * (m === 'lendo' ? 0.75 + 0.55 * lida : 1) * Math.min(1, 0.6 + raio / 60);
        const forca = pisca * (m === 'lendo' ? 0.4 + 0.6 * lida : 1) * (s.solta && p === 1 ? 0.45 : 1);
        if (p < 1 && !(m === 'lendo' && lida)) { g.globalAlpha = forca * (1 - p); g.drawImage(s.grande ? neutroGrande : neutro, x - tam, y - tam, tam * 2, tam * 2); }
        if (p > 0 || (m === 'lendo' && lida)) { g.globalAlpha = forca * (p || lida); g.drawImage(s.brilho, x - tam, y - tam, tam * 2, tam * 2); }
      });
      g.globalCompositeOperation = 'source-over';
      if (passou > 0 && W > 520) {
        g.font = '700 14px Alegreya, Georgia, serif';
        g.textAlign = 'center';
        centros.forEach((c, k) => {
          const a = suave((passou - k * PASSO - VOO) / 0.6);
          if (!a) return;
          g.globalAlpha = 0.8 * a;
          g.fillStyle = '#fff';
          g.fillText(ordem[k]!.romano, c.x, c.y + raioDoGrupo[k]! + 20);
        });
      }
      g.globalAlpha = 1;
      if (m === 'juntas' && passou > 0 && !reduzido) while (tocadas < ordem.length && passou > tocadas * PASSO + VOO * 0.9) som.tocar('acender', { frase: { i: tocadas++, n: ordem.length, semente: 'constelacoes', passo: PASSO }, volume: 0.7, lado: tocadas / ordem.length - 0.5 });
      if (m === 'juntas' && passou > fim && !acabou) {
        acabou = true;
        vivo.current.aoTerminar?.();
      }
      quadro = requestAnimationFrame(pintar);
    };
    quadro = requestAnimationFrame(pintar);
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => { cancelAnimationFrame(quadro); o.disconnect(); };
  }, [arcanos, indicacoes, leitura, reduzido]);

  return <canvas ref={tela} className="constelacoes" aria-hidden="true" />;
}
