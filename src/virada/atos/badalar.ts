import { anelDoZodiaco, POLO } from '@/ceu/contrato';
import type { Ponto } from '@/ceu/projecao';
import { ESTRELAS } from '@/dados/constelacao';
import { acaso, type CriarAto, golpe, lerpar, type PalcoDoAto, passo, prender } from '../ato';
import { marcasDe } from '../roteiro';
import {
  aquecer, brilho, carta, corpoDoDragao, cubica, dragaoDoMapa, faiscas, linhasDoDragao, prepararCartas, prepararGravura, PROPORCAO, raioNoMapa, risco, rosa,
} from './comum';

const VOLTA = Math.PI * 2;
const CARTAS = 23, ULTIMA = CARTAS - 1;
const PRATA = '#d6e4ff', CLARA = '#ffffff', OURO = '#ffe2a8', GELO = '#8fb4ff';
/** Um minuto por segundo de contagem. */
const MINUTO = VOLTA / 60;
/** Quanto o ponteiro leva para dar um passo, em segundos. */
const PASSO = 0.16;

/** Meia-noite: o céu é um relógio. A cada badalada uma casa do zodíaco se acende e duas cartas vão para as estrelas. */
export const badalar: CriarAto = (r) => {
  prepararCartas();
  prepararGravura(PRATA);
  const sino = marcasDe(r, 'sino').map((m) => m.em);
  const motivo = marcasDe(r, 'motivo').map((m) => m.em);
  const doze = sino.at(-1)!;
  const P = r.preludio;
  /** A carta sai na badalada e chega com a seguinte. */
  const sai = (n: number) => sino[n >> 1]! + (n % 2) * 0.07;
  const VOO = r.batida;
  const pousa = (n: number) => sino[n >> 1]! + VOO;
  /** O anel inteiro aceso dá uma volta e assenta na primeira nota do motivo. */
  const gira = (t: number) => {
    const k = prender((t - doze - 0.12) / (motivo[0]! - doze));
    return VOLTA * (1 - (1 - k) ** 3) * passo(k, 0, 0.12);
  };
  const recolhe = (t: number) => passo(t, motivo[0]! + 0.2, motivo[2]! + 0.4);

  return {
    virar: { modo: 'onda', ms: 2400, x: POLO.x, y: POLO.y },

    reger(t) {
      const some = recolhe(t);
      // Cada casa se acende de uma vez, na batida.
      const casas = sino.reduce((s, em) => s + prender((t - em) / 0.06), 0);
      const treme = sino.reduce((s, em) => s + (t >= em && t < em + 1.5 ? golpe(t, em, 0.03, 0.2) : 0), 0);
      return {
        astrolabio: passo(t, -P, -P * 0.35) * (1 - some),
        anel: gira(t),
        casas: t < 0 ? 0 : casas * (1 - some),
        rastro: 0.62 * passo(t, -P * 0.9, -0.5) * (1 - passo(t, 0.1, 2.5)) + 0.5 * passo(t, doze, doze + 0.7) * (1 - passo(t, motivo[0]!, motivo[1]! + 1)),
        sombra: 0.5 * passo(t, -P * 0.7, -0.4) + 0.12 * passo(t, 0, 1) - 0.62 * passo(t, motivo[0]!, motivo[4]!),
        clarao: 0.6 * golpe(t, 0, 0.06, 0.26) + 0.16 * (treme - golpe(t, 0, 0.03, 0.2)) + 0.32 * golpe(t, doze, 0.05, 0.35),
        luzEm: POLO,
        // Três ondas no ar, uma para cada uma das últimas badaladas.
        ondas: sino.map((em, i) => ({ ...POLO, raio: (t - em) * 0.5, forca: t < em ? 0 : (i === 0 || i === 11 ? 0.95 : 0.62) * (1 - passo(t, em, em + 2.3)) })).filter((o) => o.forca > 0.01).slice(-3),
      };
    },

    desenhar(t, p) {
      if (t < -P + 0.5) aquecer(p, PRATA);
      const c = cena(p);
      const antes = 1 - 0.93 * passo(t, -P * 0.95, -P * 0.4);
      if (t < doze + VOO) dragaoDoMapa({ ...p, lugares: new Set([...p.lugares].filter((n) => t < pousa(n))) }, t < 0 ? antes : 0.07);
      corpo(t, p);
      linhas(t, p);
      ponteiros(t, p, c);
      if (t > -P * 0.5 && t < doze + 0.4) maco(t, p, c);
      estrelas(t, p);
      voo(t, p, c);
    },
  };

  interface Cena { u: number; x: number; y: number; fora: number; dentro: number; alto: number }
  function cena(p: PalcoDoAto): Cena {
    const anel = anelDoZodiaco(p.largura, p.altura);
    return { ...anel, u: anel.fora / 340, alto: anel.fora * 0.5 };
  }

  // ---------- o relógio ----------
  function ponteiros(t: number, p: PalcoDoAto, c: Cena) {
    const vem = passo(t, -P, -P + 1.2), some = passo(t, doze + 0.5, motivo[0]! + 0.6);
    if (some >= 1) return;
    const { g } = p;
    // Um minuto por segundo, aos trancos: o passo chega com o tique, e o ferro ainda balança um pouco.
    const s = Math.floor(t), balanca = 0.2 * Math.exp(-(t - s) * 9) * Math.sin((t - s) * 34);
    const minuto = t >= 0 ? 0 : (s + passo(t, s + 1 - PASSO, s + 1) + balanca) * MINUTO;
    // Na badalada o ferro vibra.
    const treme = sino.reduce((v, em) => v + (t >= em && t < em + 0.7 ? golpe(t, em, 0.01, 0.12) * Math.sin((t - em) * 62) : 0), 0) * 0.006;
    const sobe = some * c.fora * 0.25;
    g.save();
    g.translate(c.x, c.y);
    for (const [angulo, longo, grosso, cor] of [[minuto, 0.97, 13, PRATA], [minuto / 12, 0.64, 22, OURO]] as const) {
      const ate = c.fora * longo, w = grosso * c.u;
      g.save();
      g.rotate(angulo + treme);
      g.translate(0, -sobe);
      const alfa = vem * (1 - some);
      // A lâmina: metade na luz, metade na sombra, como as facetas da rosa.
      for (const [lado, tinta, a] of [[-1, cor, 1], [1, GELO, 0.55]] as const) {
        g.fillStyle = tinta;
        g.globalAlpha = alfa * a;
        g.beginPath();
        g.moveTo(0, 0);
        const barriga = ate * 0.7;
        g.quadraticCurveTo((lado * w) / 5, -barriga / 2, (lado * w) / 2, -barriga);
        g.lineTo(0, -ate);
        g.closePath();
        g.fill();
      }
      g.globalCompositeOperation = 'lighter';
      brilho(g, 0, -ate, 26 * c.u, cor, alfa * (0.4 + 0.6 * golpe(t, s, 0.03, 0.12)));
      g.globalCompositeOperation = 'source-over';
      // Lua no das horas, estrela no dos minutos.
      if (longo < 0.7) {
        const meio = -ate * 0.84, raio = 19 * c.u;
        g.fillStyle = cor;
        g.globalAlpha = alfa;
        g.beginPath();
        // De pontas para cima, abraçando o ponteiro dos minutos.
        g.arc(0, meio, raio, -0.15 * Math.PI, 1.15 * Math.PI);
        g.arc(0, meio - raio * 0.42, raio * 0.78, 1.1 * Math.PI, -0.1 * Math.PI, true);
        g.fill();
      } else rosa(g, 0, -ate * 0.8, 24 * c.u, CLARA, cor, alfa);
      g.restore();
    }
    // O cubo.
    if (t > -0.05) {
      const abre = passo(t, 0, 0.3) * (1 - some);
      rosa(g, 0, 0, 40 * c.u * abre, PRATA, OURO, abre, -t * 0.2);
    }
    g.restore();
  }

  // ---------- as cartas ----------
  /** O maço no centro do mostrador, cada vez mais fino. */
  function maco(t: number, p: PalcoDoAto, c: Cena) {
    const { g } = p, chega = passo(t, 0.02, 0.4);
    if (chega <= 0) return;
    let restam = 0;
    for (let n = 0; n < CARTAS; n++) if (t < sai(n)) restam++;
    if (!restam) return;
    const bate = golpe(t, sino.findLast((em) => em <= t) ?? 0, 0.03, 0.14);
    const alto = c.alto * lerpar(0.6, 1, chega) * (1 + 0.04 * bate), l = alto * PROPORCAO;
    g.globalCompositeOperation = 'lighter';
    brilho(g, c.x, c.y, alto * 1.05, GELO, (0.35 + 0.5 * bate) * chega);
    g.globalCompositeOperation = 'source-over';
    const fundas = Math.ceil(restam / 2);
    for (let i = 0; i < fundas; i++) {
      const d = (fundas - 1 - i) * 1.5 * c.u;
      if (i < fundas - 1) {
        g.globalAlpha = chega;
        g.fillStyle = i % 2 ? '#3a1030' : '#e9d3a0';
        g.fillRect(c.x - l / 2 - d, c.y - alto / 2 + d, l, alto);
      } else carta(g, c.x, c.y, alto, 0, 0, chega);
    }
  }

  /** A carta `n` no ar: sai do maço rodando, encolhe e vira estrela. */
  function voo(t: number, p: PalcoDoAto, c: Cena) {
    const { g } = p;
    for (let n = 0; n < CARTAS; n++) {
      const de = sai(n), ate = pousa(n);
      if (t < de || t > ate + 0.05) continue;
      const k = prender((t - de) / (ate - de)), s = p.estrela(n);
      const lado = n % 2 ? 1 : -1, longe = Math.hypot(s.x - c.x, s.y - c.y);
      // As duas de cada badalada se abrem em arcos opostos.
      const [nx, ny] = [(-(s.y - c.y) / longe) * lado, ((s.x - c.x) / longe) * lado];
      const arco = longe * 0.42 + 40 * c.u;
      const b = { x: c.x + (s.x - c.x) * 0.15 + nx * arco, y: c.y + (s.y - c.y) * 0.15 + ny * arco };
      const d = { x: c.x + (s.x - c.x) * 0.8 + nx * arco * 0.6, y: c.y + (s.y - c.y) * 0.8 + ny * arco * 0.6 };
      const onde = (v: number) => cubica(c, b, d, s, prender(v) ** 1.25);
      const q = onde(k), alto = lerpar(c.alto, raioNoMapa(n, p.escala) * 2.6, k ** 0.75);
      const rastro: Ponto[] = [];
      for (let i = 0; i <= 14; i++) rastro.push(onde(k - 0.34 * (1 - i / 14)));
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = GELO;
      g.globalAlpha = 0.3;
      risco(g, rastro, alto * 0.42, (v) => v * v);
      g.fillStyle = OURO;
      g.globalAlpha = 0.85;
      risco(g, rastro, 5 * c.u, (v) => v * v);
      brilho(g, q.x, q.y, alto * 0.95, PRATA, 0.35 + 0.4 * k);
      g.globalCompositeOperation = 'source-over';
      const giro = lado * (0.2 + 2.6 * Math.sin(Math.PI * k) * (0.4 + 0.3 * acaso(n))) * (1 - k);
      carta(g, q.x, q.y, alto, giro, Math.PI * 3 * passo(k, 0.05, 0.95), 1 - passo(k, 0.9, 1));
    }
  }

  // ---------- o dragão ----------
  /** Em pé o dragão é pequeno, e as mesmas luzes somadas em menos espaço fariam da cabeça um borrão branco. */
  function contida(p: PalcoDoAto) {
    return prender(p.escala / 0.6, 0.55, 1);
  }
  function corpo(t: number, p: PalcoDoAto) {
    if (t < 0) return;
    const cheio = golpe(t, motivo[0]!, 0.5, 1.6);
    const luzes = ESTRELAS.map((e, n) => ({ x: e.x, y: e.y, forca: Math.min(1, 0.85 * golpe(t, pousa(n), 0.05, 0.5) + 0.24 * passo(t, pousa(n), pousa(n) + 0.5) * (1 - passo(t, motivo[4]!, r.fim - 1.2)) + cheio) }));
    p.g.globalCompositeOperation = 'lighter';
    corpoDoDragao(p, PRATA, 0.8 * contida(p), luzes);
    p.g.globalCompositeOperation = 'source-over';
  }

  /** Cada nota do motivo corre o dragão do olho à cauda. */
  function canta(t: number, n: number) {
    return motivo.reduce((s, em) => s + golpe(t, em + (ULTIMA - n) * 0.018, 0.06, 0.3), 0);
  }

  function linhas(t: number, p: PalcoDoAto) {
    if (t < 0) return;
    const { g } = p;
    g.lineCap = 'round';
    g.globalCompositeOperation = 'lighter';
    linhasDoDragao(p, (_, a, b) => passo(t, Math.max(pousa(a), pousa(b)), Math.max(pousa(a), pousa(b)) + 0.3), (a, b, i, u) => {
      const quente = golpe(t, pousa(Math.min(ULTIMA, i + 1)), 0.05, 0.4), nota = canta(t, i);
      g.strokeStyle = p.cores.luz;
      for (const [grosso, alfa] of [[8 * contida(p), 0.12 + 0.2 * quente + 0.14 * nota], [1.5 + quente + 0.6 * nota, 0.7 + quente]] as const) {
        g.lineWidth = grosso;
        g.globalAlpha = Math.min(1, alfa);
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      }
      if (u < 1) brilho(g, b.x, b.y, 16, CLARA, 0.9);
    });
    g.globalCompositeOperation = 'source-over';
  }

  function estrelas(t: number, p: PalcoDoAto) {
    const { g } = p;
    for (const n of p.lugares) {
      const em = pousa(n);
      if (t < em) continue;
      const s = p.estrela(n), raio = raioNoMapa(n, p.escala), f = golpe(t, em, 0.04, 0.18), nota = canta(t, n);
      const olho = n === ULTIMA ? 1.7 : 1;
      g.globalCompositeOperation = 'lighter';
      brilho(g, s.x, s.y, raio * 2.5, p.cores.luz, (0.45 + 0.3 * nota) * contida(p));
      brilho(g, s.x, s.y, raio * (3.2 + 2.4 * f) * olho, PRATA, f);
      g.fillStyle = OURO;
      g.globalAlpha = 0.95;
      faiscas(g, s.x, s.y, raio * 1.5 * olho, prender((t - em) / 0.65), 12, n);
      g.globalCompositeOperation = 'source-over';
      rosa(g, s.x, s.y, raio * (1 + 1.1 * f + 0.25 * nota) * passo(t, em - 0.01, em + 0.05), CLARA, t < em + 0.7 ? OURO : p.cores.metal, 1, (1 - passo(t, em, em + 0.6)) * 0.8);
    }
  }
  };
