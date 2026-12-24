import type { Ponto } from '@/ceu/projecao';
import { ESTRELAS } from '@/dados/constelacao';
import { acaso, type CriarAto, golpe, lerpar, type PalcoDoAto, passo, prender } from '../ato';
import { marcasDe } from '../roteiro';
import {
  aquecer, brilho, CAUDA, corpoDoDragao, cubica, esconderAtrasDoCorpo, ESPINHA, estrelaNaJanela, faiscas, linhasDoDragao, pontilhado, prepararGravura, raioNoMapa, risco, rosa, trechoDaEspinha,
} from './comum';
import { atrasDaSerra, gravarTira } from './serra';

/** A sela entre as serras, onde o sol do crepúsculo se põe. */
const SOL = { x: 0.505, y: 0.84 };
const BRASA = '#ff7a35', OURO = '#ffc27a', CLARA = '#fff1d6', SANGUE = '#ff4d2a';
const PENAS = '#0a1230', SOMBRA = '#1c0a22';
const OLHO = 22;
/** O vale entre as serras: distância do sol e altura, ambas em alturas de janela, da direita para a esquerda. */
const SELA = [[3, 0.8], [0.16, 0.8], [0.132, 0.81], [0.105, 0.829], [0.05, 0.845], [0, 0.848], [-0.04, 0.845], [-0.08, 0.833], [-0.18, 0.8], [-3, 0.8]] as const;
/** O ombro e os dedos da asa: ângulo, comprimento e barriga, em unidades de mundo. */
const OMBRO = { x: 838, y: 352 };
const DEDOS = [[187, 500, 0.19], [171, 520, 0.17], [152, 455, 0.14], [131, 365, 0.09], [107, 275, 0.03]] as const;
const AVES = 13;

/** Crepúsculo: o último fio de sol estoura na serra, e as brasas dele acendem o dragão, uma estrela por nota. */
export const acender: CriarAto = (r) => {
  prepararGravura(OURO);
  const chega = marcasDe(r, 'estrela').map((m) => m.em);
  const motivo = marcasDe(r, 'motivo').map((m) => m.em);
  const olho = chega[OLHO]!;
  const P = r.preludio;
  /** Quando a estrela `n` larga o céu da véspera: do olho para a cauda. */
  const larga = (n: number) => -P * (0.94 - 0.6 * ((OLHO - n) / OLHO));
  const queda = P * 0.2;
  /** Quanto dura o voo da brasa: encurta junto com as notas. */
  const voo = (n: number) => lerpar(1.35, 0.85, n / OLHO);
  /** A luz do olho desce a espinha: chega à estrela `n` neste instante. */
  const pulso = (n: number) => olho + 0.12 + 1.25 * (1 - ESPINHA[n]! / ESPINHA[OLHO]!) ** 0.85;

  return {
    virar: { modo: 'sobe', ms: 2500, x: SOL.x, y: SOL.y },

    reger(t) {
      const carga = passo(t, -P, -0.35);
      const doOlho = t > olho - 0.4;
      const e = doOlho ? estrelaNaJanela(OLHO) : SOL;
      const nota = chega.reduce((s, em) => s + (t >= em && t < em + 1.2 ? golpe(t, em, 0.04, 0.16) : 0), 0);
      return {
        desce: t < 0 ? 0.85 * carga ** 1.5 : 0,
        sombra: t < 0 ? 0.8 * passo(t, -P * 0.75, -0.3) : 0.8 * (1 - passo(t, 0, 0.5)) + 0.4 * passo(t, 1, 3) * (1 - passo(t, olho - 0.5, olho + 2.5)),
        rastro: t < 0 ? 0.5 * passo(t, -P * 0.8, -0.5) : 0.5 * (1 - passo(t, 0, 2.4)),
        feixes: t < 0
          ? passo(t, -P, -P * 0.35) * (1 - passo(t, -P * 0.22, -0.12)) * 0.95
          : doOlho ? golpe(t, olho, 0.1, 0.75) * 0.6 : Math.min(1, golpe(t, 0, 0.12, 1.1) + 0.22 * (1 - passo(t, olho - 1.4, olho - 0.4)) + 0.1 * nota),
        clarao: golpe(t, 0, 0.06, 0.3) * 1.05 + golpe(t, olho, 0.06, 0.28) * 0.34,
        luzEm: e,
        ondas: t < 0 ? [] : [
          { ...SOL, raio: t * 0.62, forca: 0.9 * (1 - passo(t, 0.2, 2.6)) },
          { ...estrelaNaJanela(OLHO), raio: Math.max(0, t - olho) * 0.7, forca: golpe(t, olho, 0.02, 0.6) * 0.75 },
        ],
      };
    },

    desenhar(t, p) {
      if (t < -P + 0.5) aquecer(p, OURO);
      const { largura: L, altura: A } = p;
      const sol = { x: SOL.x * L, y: SOL.y * A };
      const u = Math.min(L, A) / 900;
      if (t < 0) {
        vesperaSeDesfaz(t, p, sol, u);
        fioDeSol(t, p, sol, u);
        aves(t, p, sol, u);
        return;
      }
      coroa(t, p, sol, u);
      asa(t, p);
      corpo(t, p);
      linhas(t, p);
      estrelas(t, p);
      brasas(t, p, sol, u);
      abrirOlho(t, p);
    },
  };

  // ---------- antes ----------
  function vesperaSeDesfaz(t: number, p: PalcoDoAto, sol: Ponto, u: number) {
    const { g, cores } = p;
    const surge = passo(t, -P, -P + 0.8);
    // O pontilhado do mapa, que se apaga com as estrelas das pontas.
    g.strokeStyle = cores.metal;
    linhasDoDragao(p, (_, a, b) => (Math.min(larga(a), larga(b)) + 0.3 > t ? 1 : 0), (a, b, i) => {
      const l = Math.hypot(b.x - a.x, b.y - a.y), cada = l / Math.max(2, Math.floor(l / 9)), some = Math.min(larga(i), larga(Math.min(OLHO, i + 1)));
      g.globalAlpha = 0.72 * surge * (1 - passo(t, some - 0.4, some + 0.3));
      pontilhado(g, a, b, [[1.9, cada], [3.2, cada * 4]]);
    });
    g.globalCompositeOperation = 'lighter';
    for (const n of p.lugares) {
      const em = larga(n), s = p.estrela(n), raio = raioNoMapa(n, p.escala) * 0.74;
      if (t < em) rosa(g, s.x, s.y, raio, cores.metal, cores.metal, 0.8 * surge);
      // Pisca uma vez, larga o lugar e cai devagar para o sol.
      const f = golpe(t, em - 0.12, 0.12, 0.16);
      if (t > em - 0.12 && t < em + 1.5) {
        brilho(g, s.x, s.y, raio * 3.2, OURO, 0.6 * f);
        rosa(g, s.x, s.y, raio * (1 + 0.5 * f), CLARA, OURO, f);
      }
      const k = (t - em) / queda;
      if (k <= 0 || k >= 1) continue;
      const lado = s.x < sol.x ? -1 : 1;
      const b = { x: s.x + lado * 30 * u, y: s.y + 60 * u }, c = { x: sol.x + (s.x - sol.x) * 0.55, y: sol.y - 40 * u };
      fio(g, (v) => cubica(s, b, c, sol, v), k ** 1.7, 0.2, 2.6 * u, OURO, 0.85 * (1 - k * 0.3), 14);
    }
    g.globalCompositeOperation = 'source-over';
  }

  /** O sol afunda atrás da sela, listrado como na gravura, até sobrar o ponto que estoura. */
  function fioDeSol(t: number, p: PalcoDoAto, sol: Ponto, u: number) {
    const { g, altura: A } = p;
    const vem = passo(t, -P, -P * 0.5), afunda = passo(t, -P * 0.78, -0.18);
    const raio = 0.078 * A, topo = lerpar(0.95, 0.03, afunda) * raio, fim = golpe(t, -0.55, 0.4, 0.05);
    // Tudo atrás da serra: a sela é um vale raso, e nela o sol se esconde.
    const sela = gravarTira('sela', p, [0, Math.floor(0.8 * A), p.largura, Math.ceil(0.05 * A) + 1], (c) => {
      c.beginPath();
      for (const [x, y] of SELA) c.lineTo(sol.x + x * A, y * A);
      c.lineTo(sol.x - 3 * A, A);
      c.lineTo(sol.x + 3 * A, A);
      c.fill();
    });
    atrasDaSerra(p, { x: sol.x, y: sol.y, raio: raio * 4.2 }, (g) => {
      g.globalCompositeOperation = 'lighter';
      brilho(g, sol.x, sol.y, raio * 4.2, BRASA, 0.55 * vem * (1 - 0.35 * afunda));
      brilho(g, sol.x, sol.y, raio * 1.9, OURO, 0.55 * vem);
      const meio = 0.848 * A - topo + raio;
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = vem;
      g.fillStyle = '#ffb45e';
      g.beginPath();
      g.arc(sol.x, meio, raio, 0, 7);
      g.fill();
      // Riscos deitados, cada vez mais grossos para baixo.
      g.fillStyle = '#e8743a';
      for (let y = meio - raio * 0.72, i = 0; y < 0.86 * A; y += raio * 0.11, i++) {
        const meia = Math.sqrt(Math.max(0, raio * raio - (y - meio) ** 2)) * 0.96;
        g.globalAlpha = 0.7 * vem;
        if (meia > 1) risco(g, [{ x: sol.x - meia, y }, { x: sol.x, y }, { x: sol.x + meia, y }], raio * (0.018 + 0.008 * i));
      }
      g.globalAlpha = vem;
      g.strokeStyle = CLARA;
      g.lineWidth = Math.max(1, raio * 0.03);
      g.beginPath();
      g.arc(sol.x, meio, raio, Math.PI, 0);
      g.stroke();
    }, sela);
    g.globalCompositeOperation = 'lighter';
    brilho(g, sol.x, 0.846 * A, 26 * u + 60 * u * fim, CLARA, afunda ** 3 * 0.8 + fim);
    g.globalCompositeOperation = 'source-over';
  }

  /** O bando voa para a última luz, menor a cada batida de asa. */
  function aves(t: number, p: PalcoDoAto, sol: Ponto, u: number) {
    const { g, largura: L, altura: A } = p;
    g.fillStyle = PENAS;
    for (let i = 0; i < AVES; i++) {
      const s = acaso(i + 3), k = prender((t + P * (0.98 - 0.1 * s)) / (P * 0.86));
      if (k <= 0 || k >= 1) continue;
      // Em cunha: cada uma atrás e ao lado da outra.
      const fila = ((i + 1) >> 1) * 26 * u, lado = i % 2 ? 1 : -1;
      const longe = 1 - k ** 0.8;
      const x = lerpar(L * -0.06, sol.x, k ** 0.75) - fila * longe * 1.5 + (s - 0.5) * 14 * u;
      const y = lerpar(A * 0.7, sol.y - 26 * u, k) - Math.sin(k * 3) * A * 0.13 + lado * fila * longe * 0.75;
      const v = (26 * longe + 2.2) * u, bate = Math.sin(t * (6.5 + s) + i * 1.3), h = bate * v * 0.5;
      g.globalAlpha = Math.min(1, k * 8) * (0.9 - 0.3 * k);
      g.beginPath();
      g.moveTo(x - v, y - h);
      g.quadraticCurveTo(x - v * 0.45, y - h * 1.1 - v * 0.2, x, y);
      g.quadraticCurveTo(x + v * 0.45, y - h * 1.1 - v * 0.2, x + v, y - h);
      g.quadraticCurveTo(x + v * 0.4, y - h * 0.6 + v * 0.02, x + v * 0.12, y + v * 0.17);
      g.lineTo(x - v * 0.12, y + v * 0.17);
      g.quadraticCurveTo(x - v * 0.4, y - h * 0.6 + v * 0.02, x - v, y - h);
      g.fill();
    }
  }

  // ---------- o golpe ----------
  /** Os raios do Sol do tarô, um reto e um de fogo, abrindo em leque atrás da serra. */
  function coroa(t: number, p: PalcoDoAto, sol: Ponto, u: number) {
    const forca = golpe(t, 0, 0.05, 0.42);
    if (forca < 0.01) return;
    const { g } = p, abre = 1 - (1 - prender(t / 1.1)) ** 3;
    const N = p.leve ? 13 : 25, dentro = lerpar(20, 150, abre) * u, fora = lerpar(60, 760, abre) * u;
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < N; i++) {
      const a = Math.PI * (1 + (i + 0.5) / N), fogo = i % 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const longe = lerpar(dentro, fora, fogo ? 0.72 : 1);
      const n = fogo ? 18 : 1;
      const raio: Ponto[] = [];
      for (let j = 0; j <= n; j++) {
        const v = j / n, d = lerpar(dentro, longe, v), onda = fogo ? Math.sin(v * 9 - t * 5) * 11 * u * v : 0;
        raio.push({ x: sol.x + c * d - s * onda, y: sol.y + s * d + c * onda });
      }
      g.fillStyle = fogo ? BRASA : OURO;
      g.globalAlpha = forca * (fogo ? 0.75 : 0.6);
      risco(g, raio, (fogo ? 13 : 8) * u, (v) => (1 - v) * Math.min(1, v * 9 + 0.3));
    }
    g.globalCompositeOperation = 'source-over';
  }

  // ---------- o dragão ----------
  /** Uma brasa com a cauda atrás dela, por um caminho. */
  function fio(g: CanvasRenderingContext2D, caminho: (u: number) => Ponto, ate: number, cauda: number, grosso: number, cor: string, alfa: number, n = 18) {
    const de = Math.max(0, ate - cauda), pontos: Ponto[] = [];
    for (let i = 0; i <= n; i++) pontos.push(caminho(lerpar(de, ate, i / n)));
    const c = pontos[n]!;
    g.fillStyle = cor;
    g.globalAlpha = alfa * 0.3;
    risco(g, pontos, grosso * 3.6, CAUDA);
    g.globalAlpha = alfa;
    risco(g, pontos, grosso, CAUDA);
    brilho(g, c.x, c.y, grosso * 7, cor, alfa * 0.8);
    brilho(g, c.x, c.y, grosso * 2, CLARA, alfa);
  }

  function brasas(t: number, p: PalcoDoAto, sol: Ponto, u: number) {
    const { g } = p;
    g.globalCompositeOperation = 'lighter';
    for (let n = 0; n <= OLHO; n++) {
      const em = chega[n]!, D = voo(n), k = (t - em + D) / D;
      if (k <= 0 || t > em + 1.1 || !p.lugares.has(n)) continue;
      const s = p.estrela(n), a = p.estrela(Math.max(0, n - 1)), l = Math.hypot(s.x - a.x, s.y - a.y) || 1;
      // Sobe em leque do sol e pousa vindo da estrela anterior: é ela que puxa a linha.
      const alcance = Math.hypot(s.x - sol.x, s.y - sol.y), lado = acaso(n) - 0.5;
      const b = { x: sol.x + (s.x - sol.x) * 0.12 + lado * 220 * u, y: sol.y - alcance * 0.62 };
      const c = n ? { x: s.x - ((s.x - a.x) / l) * alcance * 0.34, y: s.y - ((s.y - a.y) / l) * alcance * 0.34 } : { x: s.x + 130 * u, y: s.y - 170 * u };
      const caminho = (v: number) => cubica(sol, b, c, s, v);
      const onde = (v: number) => prender(v) ** 1.35;
      if (k < 1) fio(g, caminho, onde(k), 0.34, 4.2 * u + 0.8, n === OLHO ? SANGUE : BRASA, Math.min(1, k * 5), p.leve ? 12 : 22);
      // Fagulhas que ela larga pelo caminho.
      const quantas = p.leve ? 3 : 9;
      g.fillStyle = OURO;
      for (let j = 0; j < quantas; j++) {
        const nasce = em - D + D * (0.18 + 0.78 * ((j + acaso(n * 31 + j)) / quantas)), idade = t - nasce, vida = 0.45 + 0.5 * acaso(n * 17 + j);
        if (idade <= 0 || idade >= vida) continue;
        const o = caminho(onde((nasce - em + D) / D)), giro = acaso(n * 7 + j) * 6.3, v = 46 * u * acaso(n * 5 + j);
        const x = o.x + Math.cos(giro) * v * idade, y = o.y + Math.sin(giro) * v * idade + 70 * u * idade * idade;
        g.globalAlpha = (1 - idade / vida) ** 1.5;
        const m = (1.4 + 1.5 * acaso(j + n)) * Math.max(0.7, u);
        g.fillRect(x - m / 2, y - m / 2, m, m);
      }
    }
    g.globalCompositeOperation = 'source-over';
  }

  function corpo(t: number, p: PalcoDoAto) {
    const luzes = ESTRELAS.map((e, n) => {
      const nota = golpe(t, chega[n]!, 0.05, 0.45), volta = golpe(t, pulso(n), 0.16, 0.9);
      const resta = passo(t, chega[n]!, chega[n]! + 0.6) * 0.3 * (1 - passo(t, olho + 2, r.fim - 1));
      return { x: e.x, y: e.y, forca: Math.min(1, 0.75 * nota + resta + 1.15 * volta), raio: 215 + 110 * volta };
    });
    // O bico passa do alcance da estrela do olho.
    luzes.push({ x: 925, y: 175, forca: luzes[OLHO]!.forca, raio: 230 });
    p.g.globalCompositeOperation = 'lighter';
    corpoDoDragao(p, OURO, 0.95, luzes);
    p.g.globalCompositeOperation = 'source-over';
  }

  function linhas(t: number, p: PalcoDoAto) {
    const { g } = p, k = Math.min(1.4, Math.max(0.5, p.escala / 0.8));
    const calma = 1 - 0.35 * passo(t, olho + 3, r.fim);
    const canta = motivo.reduce((s, em) => s + golpe(t, em, 0.06, 0.3), 0);
    g.lineCap = 'round';
    g.globalCompositeOperation = 'lighter';
    linhasDoDragao(p, (_, a, b) => {
      const [de, ate] = [chega[Math.min(a, b)]!, chega[Math.max(a, b)]!];
      return Math.abs(a - b) === 1 ? passo(t, de + 0.02, ate) : passo(t, ate, ate + 0.5);
    }, (a, b, i, u) => {
      const n = Math.min(OLHO, i + 1), quente = u < 1 ? 1 : golpe(t, chega[n]!, 0.01, 0.5);
      const passa = golpe(t, pulso(n), 0.08, 0.32);
      const traçar = (cor: string, grosso: number, alfa: number) => {
        g.strokeStyle = cor;
        g.lineWidth = grosso;
        g.globalAlpha = Math.min(1, alfa);
        g.beginPath();
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
      };
      traçar(p.cores.luz, 8 + 10 * passa * k, 0.13 * calma + 0.22 * quente + 0.3 * passa + 0.08 * canta);
      traçar(quente > 0.15 ? OURO : p.cores.luz, 1.5 + (1.6 * quente + 2 * passa) * k, 0.8 * calma + quente + passa);
      if (u < 1) {
        brilho(g, b.x, b.y, 22 * k, BRASA, 0.9);
        brilho(g, b.x, b.y, 7 * k, CLARA, 1);
      }
    });
    // O pulso: do olho à cauda, um clarão curto que anda.
    const anda = prender((t - olho - 0.12) / 1.25);
    if (anda > 0 && anda < 1) {
      const frente = 1 - anda ** (1 / 0.85);
      const trecho = trechoDaEspinha(p.estrela, frente, Math.min(1, frente + 0.1));
      g.fillStyle = CLARA;
      g.globalAlpha = 0.9;
      risco(g, trecho, 5 * k, (v) => 1 - v);
      const c = trecho[0];
      if (c) brilho(g, c.x, c.y, 46 * k, OURO, 1);
    }
    g.globalCompositeOperation = 'source-over';
  }

  function estrelas(t: number, p: PalcoDoAto) {
    const { g } = p;
    for (const n of p.lugares) {
      const em = chega[n]!;
      if (t < em) continue;
      const s = p.estrela(n), raio = raioNoMapa(n, p.escala);
      const f = golpe(t, em, 0.05, 0.17), passa = golpe(t, pulso(n), 0.07, 0.3);
      const cresce = 1 - (1 - prender((t - em) / 0.5)) ** 3;
      const grande = n % 6 === 0 || n === OLHO ? 1.35 : 1;
      g.globalCompositeOperation = 'lighter';
      brilho(g, s.x, s.y, raio * 2.5, p.cores.luz, 0.5);
      brilho(g, s.x, s.y, raio * (4 + 3 * f) * grande, BRASA, 0.95 * f + 0.7 * passa);
      brilho(g, s.x, s.y, raio * 2.4 * grande, CLARA, f + 0.5 * passa);
      g.fillStyle = OURO;
      g.globalAlpha = 0.95;
      faiscas(g, s.x, s.y, raio * 1.5 * grande, prender((t - em) / 0.6), 12, n);
      // Um anel fino, como a gota na água.
      const anel = (t - em) / 0.9;
      if (anel < 1) {
        g.strokeStyle = OURO;
        g.lineWidth = 1.2 * (1 - anel) + 0.2;
        g.globalAlpha = 0.6 * (1 - anel) ** 1.5;
        g.beginPath();
        g.arc(s.x, s.y, raio * (1 + 3.2 * (1 - (1 - anel) ** 3)) * grande, 0, 7);
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
      rosa(g, s.x, s.y, raio * (0.25 + 0.75 * cresce + 0.95 * f + 0.5 * passa), CLARA, OURO, 1, (1 - cresce) * -1.6);
    }
  }

  /** A asa que o céu guarda: ossos e membrana só em riscos, como o corpo, que se abrem do ombro e se desfazem pelas pontas. */
  function asa(t: number, p: PalcoDoAto) {
    const abre = 1 - (1 - prender((t - olho - 0.35) / 1.5)) ** 3, some = passo(t, olho + 2.7, olho + 4.6);
    if (abre <= 0 || some >= 1) return;
    const { g } = p, o = p.estrela(0), e0 = ESTRELAS[0]!;
    const tela = (x: number, y: number): Ponto => ({ x: o.x + (x - e0.x) * p.escala, y: o.y + (y - e0.y) * p.escala });
    const pena = Math.max(0.62, p.escala / 0.8), rad = Math.PI / 180, miudo = p.leve || p.escala < 0.4;
    for (const [dx, gira, tamanho, forca] of [[92, 26, 0.8, 0.5], [0, 0, 1, 1]] as const) {
      // Fechada, a asa deita no lombo; aberta, o punho sobe e os dedos se separam em leque.
      const ombro = { x: OMBRO.x + dx, y: OMBRO.y + dx * 0.12 };
      const braco = lerpar(192, 240 + gira, abre) * rad, L = 305 * tamanho * lerpar(0.72, 1, abre);
      const punho = { x: ombro.x + Math.cos(braco) * L, y: ombro.y + Math.sin(braco) * L };
      /** O risco que sai do punho na altura `q` do leque: um ponto dele a cada fração `w`, um tanto para o lado. */
      const raio = (q: number) => {
        const i = Math.min(DEDOS.length - 2, Math.floor(q)), v = q - i;
        const [a, b] = [DEDOS[i]!, DEDOS[i + 1]!];
        const angulo = lerpar(168, lerpar(a[0], b[0], v) + gira * 0.7, abre) * rad;
        // Entre dois dedos a membrana recua, e a borda faz o recorte.
        const l = lerpar(a[1], b[1], v) * tamanho * (1 - 0.24 * Math.sin(Math.PI * v)) * lerpar(0.62, 1, abre), barriga = lerpar(a[2], b[2], v) * l;
        const [c, s] = [Math.cos(angulo), Math.sin(angulo)];
        return (w: number, lado = 0): Ponto => {
          const d = Math.sin(Math.PI * w ** 0.8) * barriga + (lado && lado * (1 - w) ** 0.7);
          return tela(punho.x + c * l * w - s * d, punho.y + s * l * w + c * d);
        };
      };
      const dedo = (q: number, partes = 10, ate = 1, lado = 0): Ponto[] => {
        const em = raio(q), pontos: Ponto[] = [];
        for (let j = 0; j <= partes; j++) pontos.push(em((j / partes) * ate, lado));
        return pontos;
      };
      const viva = forca * (1 - some) * Math.min(1, abre * 2.5);
      // Um fundo escuro solta a asa das nuvens gravadas.
      const borda = Array.from({ length: 33 }, (_, k) => raio((k / 32) * (DEDOS.length - 1))(1));
      const raiz = tela(ombro.x - 104, ombro.y + 30), ult = borda.at(-1)!;
      const dobra = { x: (raiz.x + ult.x) / 2 + 6 * p.escala, y: (raiz.y + ult.y) / 2 - 58 * p.escala };
      const frente = tela(ombro.x + 34, ombro.y + 8);
      g.fillStyle = SOMBRA;
      g.globalAlpha = 0.5 * viva;
      g.beginPath();
      for (const q of dedo(0)) g.lineTo(q.x, q.y);
      for (const q of borda) g.lineTo(q.x, q.y);
      g.quadraticCurveTo(dobra.x, dobra.y, raiz.x, raiz.y);
      g.lineTo(frente.x, frente.y);
      g.fill();
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = OURO;
      // A membrana: riscos em leque, cerrados à sombra de cada dedo e ralos na luz.
      const fios = miudo ? 6 : 17;
      for (let i = 0; i < DEDOS.length - 1; i++) {
        for (let j = 1; j < fios; j++) {
          const v = (j / fios) ** 1.7, alcance = 1 - 0.5 * acaso(j * 3 + i) * v - some * 0.7;
          g.globalAlpha = viva * (0.85 - 0.62 * v);
          risco(g, dedo(i + v, 7, Math.max(0.1, alcance)), (2.1 - 1.2 * v) * pena, (w) => Math.min(1, w * 6) * (1 - w * 0.85));
        }
        // Rugas atravessadas, paralelas à borda.
        for (let k = 1; !miudo && k < 5; k++) {
          const ruga = Array.from({ length: 9 }, (_, j) => raio(i + 0.06 + (0.5 - 0.05 * k) * (j / 8))(1 - k / 10));
          g.globalAlpha = viva * (0.5 - 0.07 * k);
          risco(g, ruga, 1.5 * pena, (w) => 1 - w);
        }
      }
      g.globalAlpha = viva * 0.95;
      g.strokeStyle = OURO;
      g.lineWidth = 1.3 * pena;
      g.beginPath();
      for (const q of borda) g.lineTo(q.x, q.y);
      g.quadraticCurveTo(dobra.x, dobra.y, raiz.x, raiz.y);
      g.stroke();
      // Os dedos: dois contornos que se juntam na ponta, e a sombra entre eles.
      for (let i = 0; i < DEDOS.length; i++) for (const [lado, grosso] of [[-7, 2.4], [-2, 1.2], [2.5, 1.2], [7, 3]] as const) {
        risco(g, dedo(i, 10, 1, lado * tamanho), grosso * pena, (w) => 1 - 0.75 * w);
      }
      // O braço: largo no ombro, fino no punho, riscado de través como as voltas do corpo.
      const eixo = (w: number) => cubica(ombro, { x: ombro.x + 46, y: ombro.y - L * 0.34 }, { x: punho.x + 62, y: punho.y + L * 0.3 }, punho, w);
      const largura = (w: number) => (lerpar(46, 11, w ** 0.6) + 9 * Math.sin(Math.PI * Math.min(1, w * 1.7))) * tamanho;
      const noBraco = (w: number, lado: number) => {
        const [a, b] = [eixo(Math.max(0, w - 0.02)), eixo(Math.min(1, w + 0.02))], c = eixo(w), l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        return tela(c.x - ((b.y - a.y) / l) * largura(w) * lado, c.y + ((b.x - a.x) / l) * largura(w) * lado);
      };
      for (const [lado, grosso] of [[1, 2.4], [-1, 3]] as const) risco(g, Array.from({ length: 15 }, (_, j) => noBraco(j / 14, lado)), grosso * pena, () => 1);
      const voltas = miudo ? 12 : 40;
      for (let j = 0; j < voltas; j++) {
        const w = (j + 0.5) / voltas, fim = 0.1 - 0.75 * acaso(j + 9) ** 2;
        g.globalAlpha = viva * 0.85;
        risco(g, [noBraco(w, 1), noBraco(w + 0.018, lerpar(1, fim, 0.5)), noBraco(w + 0.01, fim)], 2.3 * pena, (v) => 1 - v);
      }
      // A garra do punho.
      const garra = [[-6, 4], [4, -20], [26, -40], [40, -38]].map(([x, y]) => tela(punho.x + x! * tamanho, punho.y + y! * tamanho));
      g.globalAlpha = viva;
      risco(g, garra, 9 * pena, (w) => 1 - w);
      g.globalCompositeOperation = 'source-over';
      // A asa de lá passa por trás da cabeça; a de cá vem por cima do lombo.
      if (dx) esconderAtrasDoCorpo(p);
    }
  }

  /** O olho: a pálpebra se abre na estrela, a íris arde, e ele volta a ser estrela. */
  function abrirOlho(t: number, p: PalcoDoAto) {
    const abre = passo(t, olho - 0.02, olho + 0.26) * (1 - passo(t, olho + 2.5, olho + 3.3));
    if (abre <= 0.01) return;
    const { g } = p, s = p.estrela(OLHO), raio = Math.max(12, 33 * p.escala), h = raio * abre;
    const curva = (y0: number, y1: number, folga = 1): Ponto[] => Array.from({ length: 13 }, (_, i) => {
      const v = i / 12;
      return { x: lerpar(-1.75, 1.6, v) * raio * folga, y: lerpar(0.32, -0.3, v) * raio + (Math.sin(Math.PI * v ** 0.85) * (v < 0.5 ? y0 : y1)) * h };
    });
    const cima = curva(-0.95, -0.95), baixo = curva(0.72, 0.72);
    g.save();
    g.translate(s.x, s.y);
    g.globalCompositeOperation = 'lighter';
    brilho(g, 0, 0, raio * 5, SANGUE, 0.5 * abre);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = Math.min(1, abre * 1.5) * 0.92;
    g.save();
    g.beginPath();
    for (const q of cima) g.lineTo(q.x, q.y);
    for (const q of [...baixo].reverse()) g.lineTo(q.x, q.y);
    g.closePath();
    g.fillStyle = '#4a0f14';
    g.fill();
    g.clip();
    g.globalAlpha = 1;
    g.fillStyle = '#d8481c';
    g.beginPath();
    g.arc(0, 0, raio * 0.92, 0, 7);
    g.fill();
    // A íris em riscos de buril, e a luz que nasce por trás dela.
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), d = raio * (i % 2 ? 0.72 : 0.9);
      g.fillStyle = i % 2 ? CLARA : OURO;
      risco(g, [{ x: c * raio * 0.16, y: sn * raio * 0.16 }, { x: c * d * 0.5, y: sn * d * 0.5 }, { x: c * d, y: sn * d }], raio * 0.075);
    }
    brilho(g, 0, 0, raio * 0.95, OURO, 0.75);
    g.globalAlpha = 1;
    g.fillStyle = '#12030a';
    const fenda = raio * lerpar(0.5, 0.2, passo(t, olho, olho + 0.6));
    g.beginPath();
    g.moveTo(raio * 0.05, -raio * 0.95);
    g.quadraticCurveTo(fenda, 0, -raio * 0.05, raio * 0.95);
    g.quadraticCurveTo(-fenda, 0, raio * 0.05, -raio * 0.95);
    g.fill();
    // A pálpebra faz sombra no alto do olho.
    g.strokeStyle = '#26060f';
    g.lineWidth = raio * 0.3;
    g.globalAlpha = 0.55;
    g.beginPath();
    for (const q of cima) g.lineTo(q.x, q.y);
    g.stroke();
    brilho(g, -raio * 0.24, -raio * 0.3, raio * 0.2, '#ffffff', 1);
    g.restore();
    // As pálpebras: traço que engrossa e as rugas que o acompanham.
    g.fillStyle = CLARA;
    g.globalAlpha = abre;
    risco(g, cima, raio * 0.17);
    risco(g, baixo, raio * 0.12);
    g.fillStyle = OURO;
    for (let k = 1; k <= 3; k++) {
      g.globalAlpha = abre * (0.8 - 0.2 * k);
      risco(g, curva(-0.95 - 0.24 * k, -0.95 - 0.24 * k, 1 + 0.06 * k), raio * 0.09);
      if (k < 3) risco(g, curva(0.72 + 0.2 * k, 0.72 + 0.2 * k, 1 - 0.1 * k), raio * 0.06);
    }
    g.restore();
  }
};
