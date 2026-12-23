import type { Ambiente } from '../contrato';
import type { Partitura } from './partitura';

/*
 * As horas giram em torno de ré para que qualquer fusão soe próxima:
 * véspera em ré dórico, crepúsculo em sol menor, noite em mi dórico, meia-noite em dó sustenido menor,
 * hora do lobo em ré frígio, aurora, suspense e triunfo em ré, dia em sol lídio
 * (que tem as mesmas notas de ré maior: o dia é a aurora vista de outro lugar).
 */

const vespera: Partitura = {
  ambiente: 'vespera', tonica: 62, modo: 'dorico', bpm: 58, batidas: 4, nivel: 0.94,
  progressoes: {
    a: [{ r: 0, t: [0, 2, 4, 8], c: 2 }, { r: 3, t: [0, 2, 4, 8], b: 0, c: 2 }, { r: 2, t: [0, 2, 4, 6], c: 2 }, { r: 1, t: [0, 2, 4, 6], c: 1 }, { r: 4, t: [0, 2, 4, 6], c: 1 }],
    b: [{ r: 6, t: [0, 2, 4, 8], c: 2 }, { r: 3, t: [0, 2, 4, 6], b: 5, c: 2 }, { r: 2, t: [0, 2, 4, 8], b: 4, c: 2 }, { r: 4, t: [0, 3, 4, 6], c: 2 }],
    c: [{ r: 0, t: [0, 4, 8], c: 2 }, { r: 3, t: [0, 2, 4, 8], b: 0, c: 2 }, { r: 0, t: [0, 2, 4, 6], c: 2 }],
  },
  temas: [
    { g: [0, 2, 1, -1, 0], d: [1.5, 0.5, 1, 1, 4] },
    { g: [4, 3, 1, 2], d: [1, 1, 2, 4] },
    { g: [0, 1, 4, 3], d: [0.5, 0.5, 2, 5] },
  ],
  vozes: [{ inst: 'feltro', faixa: [67, 86], vel: 0.62 }, { inst: 'sopro', faixa: [66, 81], vel: 0.42 }],
  camadas: {
    veu: { tipo: 'colchao', inst: 'veu', vozes: 4, faixa: [50, 72], vel: 0.6 },
    cordas: { tipo: 'colchao', inst: 'cordas', vozes: 3, faixa: [57, 76], vel: 0.42 },
    baixo: { tipo: 'baixo', inst: 'bordao', alvo: 38, vel: 0.5 },
    harpa: {
      tipo: 'arpejo', inst: 'harpa', faixa: [50, 81], passo: 0.5, vel: 0.42, chance: 0.8,
      figuras: [[0, 2, 4, -1, 6, -1, 5, -1], [1, 3, -1, 5, 4, -1, 2, -1], [0, -1, 3, 5, -1, 4, -1, 6]],
    },
    brilho: { tipo: 'brilho', inst: 'vidro', faixa: [81, 93], chance: 0.35, vel: 0.24 },
  },
  forma: [
    { prog: 'a', din: [0.75, 0.9], com: { veu: 1, baixo: 0.8, brilho: 1 }, frases: [{ c: 1, tema: 0 }, { c: 5, tema: 1 }] },
    { prog: 'a', din: [0.85, 1], com: { veu: 1, baixo: 1, harpa: 0.8 }, frases: [{ c: 0, tema: 'premio', voz: 0, oitava: 0 }, { c: 4, tema: 0 }] },
    { prog: 'b', din: [0.9, 1], com: { veu: 0.8, cordas: 1, baixo: 1, harpa: 1 }, frases: [{ c: 0, tema: 2, voz: 1 }, { c: 4, tema: 1, voz: 1 }] },
    { prog: 'c', din: [0.85, 0.7], com: { veu: 1, baixo: 0.7, brilho: 1 }, frases: [{ c: 2, tema: 0 }] },
    { prog: 'b', din: [0.8, 1], com: { veu: 1, cordas: 0.8, baixo: 1, brilho: 0.8 }, frases: [{ c: 1, tema: 2 }, { c: 5, tema: 0 }] },
    { prog: 'a', din: [1, 0.8], com: { veu: 1, cordas: 0.7, baixo: 1, harpa: 0.9 }, frases: [{ c: 0, tema: 1, voz: 1 }, { c: 4, tema: 0 }] },
  ],
  orquestra: {
    feltro: { ganho: 1.19, sala: 0.4, eco: 0.1 }, sopro: { ganho: 0.66, sala: 0.6 }, harpa: { ganho: 0.98, sala: 0.45, eco: 0.12 },
    vidro: { ganho: 1.01, sala: 0.8, eco: 0.3 }, veu: { ganho: 0.37, sala: 0.35, filtro: [500, 1500, 34] },
    cordas: { ganho: 0.29, sala: 0.5, filtro: [1000, 3600, 47] }, bordao: { ganho: 0.68, sala: 0.15 },
  },
};

const crepusculo: Partitura = {
  ambiente: 'crepusculo', tonica: 67, modo: 'eolio', bpm: 80, batidas: 3, ritmoPremio: 1, nivel: 1.04,
  progressoes: {
    a: [{ r: 0, t: [0, 2, 4, 8], c: 2 }, { r: 0, t: [0, 2, 4], b: 6, c: 2 }, { r: 5, t: [0, 2, 4, 6], c: 2 }, { r: 4, t: [0, 3, 4], c: 1 }, { r: 4, t: [0, 2, 4], modo: 'harmonico', c: 1 }],
    b: [{ r: 3, t: [0, 2, 4, 6], c: 2 }, { r: 0, t: [0, 2, 4], b: 2, c: 2 }, { r: 5, t: [0, 2, 4, 6], c: 1 }, { r: 6, t: [0, 2, 4], c: 1 }, { r: 4, t: [0, 2, 4, 6], modo: 'harmonico', c: 2 }],
    c: [{ r: 2, t: [0, 2, 4, 6], c: 2 }, { r: 6, t: [0, 2, 4], b: 1, c: 2 }, { r: 5, t: [0, 2, 4, 6], c: 2 }, { r: 0, t: [0, 2, 4, 8], c: 2 }],
    d: [{ r: 0, t: [0, 4, 8], c: 4 }, { r: 1, t: [0, 2, 4], b: 0, c: 2 }, { r: 0, t: [0, 2, 4], c: 2 }],
  },
  temas: [
    { g: [0, 1, 2, 4, 2, 1], d: [1, 0.5, 0.5, 1, 1, 2] },
    { g: [4, 3, 2, 3, 1], d: [1.5, 0.5, 1, 1, 2] },
    { g: [0, -1, 0, 2, 1], d: [0.5, 0.5, 2, 1, 2] },
    { g: [2, 4, 5, 4], d: [1, 1, 1, 3] },
  ],
  vozes: [
    { inst: 'alaude', faixa: [67, 84], vel: 0.8 }, { inst: 'violoncelo', faixa: [55, 72], vel: 0.5 }, { inst: 'sopro', faixa: [67, 82], vel: 0.42 },
  ],
  camadas: {
    alaude: {
      tipo: 'arpejo', inst: 'alaude', faixa: [43, 72], passo: 0.5, vel: 0.52, chance: 0.88,
      figuras: [[0, 3, 5, 4, 6, 4], [1, 3, 4, 6, 5, 3], [0, 4, 3, 5, -1, 4], [0, 2, 4, 3, 5, -1]],
    },
    harpa: { tipo: 'arpejo', inst: 'harpa', faixa: [62, 86], passo: 1, vel: 0.38, chance: 0.6, figuras: [[-1, 2, 4], [-1, 5, 3], [-1, 3, -1]] },
    veu: { tipo: 'colchao', inst: 'veu', vozes: 4, faixa: [50, 70], vel: 0.55 },
    cordas: { tipo: 'colchao', inst: 'cordas', vozes: 3, faixa: [55, 74], vel: 0.42 },
    baixo: { tipo: 'baixo', inst: 'bordao', alvo: 38, vel: 0.42 },
    passo: { tipo: 'baixo', inst: 'pulso', alvo: 43, vel: 0.4, toques: [0] },
    brilho: { tipo: 'brilho', inst: 'celesta', faixa: [79, 91], chance: 0.18, vel: 0.24 },
  },
  forma: [
    { prog: 'a', din: [0.75, 0.9], com: { alaude: 1, veu: 0.8 }, frases: [{ c: 4, tema: 0 }] },
    { prog: 'a', din: [0.85, 1], com: { alaude: 1, veu: 1, baixo: 1, passo: 0.7 }, frases: [{ c: 0, tema: 0 }, { c: 4, tema: 1 }] },
    { prog: 'b', din: [0.9, 1], com: { alaude: 0.9, veu: 0.8, baixo: 1, harpa: 1, passo: 0.8 }, frases: [{ c: 0, tema: 2, voz: 1 }, { c: 4, tema: 1, voz: 1 }] },
    { prog: 'd', din: [0.85, 0.7], com: { alaude: 0.7, veu: 1, brilho: 1 }, frases: [{ c: 0, tema: 'premio', voz: 0, fixa: true }] },
    { prog: 'c', din: [0.8, 1], com: { cordas: 1, baixo: 1, harpa: 1, alaude: 0.7 }, frases: [{ c: 0, tema: 3, voz: 2 }, { c: 4, tema: 0, voz: 2 }] },
    { prog: 'b', din: [1, 0.9], com: { alaude: 1, cordas: 0.8, veu: 0.6, baixo: 1, passo: 0.9 }, frases: [{ c: 0, tema: 0 }, { c: 4, tema: 2 }] },
    { prog: 'c', din: [0.8, 0.7], com: { veu: 1, harpa: 0.8, brilho: 1 }, frases: [{ c: 2, tema: 1, voz: 1 }] },
  ],
  orquestra: {
    alaude: { ganho: 0.97, sala: 0.28, eco: 0.05 }, harpa: { ganho: 0.86, sala: 0.45, lado: 0.25 }, violoncelo: { ganho: 0.73, sala: 0.4, lado: -0.2 },
    sopro: { ganho: 0.65, sala: 0.5, lado: 0.15 }, veu: { ganho: 0.31, sala: 0.3, filtro: [450, 1200, 29] },
    cordas: { ganho: 0.33, sala: 0.45, filtro: [900, 3000, 41] }, bordao: { ganho: 0.6, sala: 0.12 }, pulso: { ganho: 0.63, sala: 0.25 },
    celesta: { ganho: 0.94, sala: 0.6, eco: 0.25 },
  },
};

/** Caixa de música: alguém arruma a mesa sozinho enquanto os outros dormem. Mi dórico tem as notas da aurora. */
const noite: Partitura = {
  ambiente: 'noite', tonica: 64, modo: 'dorico', bpm: 63, batidas: 3, ritmoPremio: 1, nivel: 1.1,
  progressoes: {
    a: [{ r: 0, t: [0, 2, 4, 8], c: 2 }, { r: 3, t: [0, 2, 4, 6], b: 0, c: 2 }, { r: 6, t: [0, 2, 4], c: 2 }, { r: 4, t: [0, 2, 4, 6], c: 2 }],
    b: [{ r: 2, t: [0, 2, 4, 6], c: 2 }, { r: 6, t: [0, 2, 4], b: 1, c: 2 }, { r: 3, t: [0, 2, 4, 8], c: 2 }, { r: 0, t: [0, 2, 4, 6], c: 2 }],
    c: [{ r: 0, t: [0, 4, 8], c: 4 }, { r: 3, t: [0, 2, 4], b: 0, c: 2 }, { r: 0, t: [0, 2, 4, 6], c: 2 }],
  },
  temas: [
    { g: [4, 2, 3, 1], d: [1, 1, 1, 3] },
    { g: [0, 2, 4, 3, 2], d: [0.5, 0.5, 1, 1, 3] },
    { g: [2, 1, 0, -1], d: [1.5, 0.5, 1, 3] },
  ],
  vozes: [
    { inst: 'celesta', faixa: [74, 91], vel: 0.52 }, { inst: 'violoncelo', faixa: [54, 71], vel: 0.44 }, { inst: 'sopro', faixa: [66, 81], vel: 0.36 },
  ],
  camadas: {
    corda: {
      tipo: 'arpejo', inst: 'feltro', faixa: [55, 79], passo: 0.5, vel: 0.4, chance: 0.82,
      figuras: [[0, -1, 3, -1, 5, 4], [1, -1, 4, 3, -1, 5], [0, 2, -1, 4, -1, 3]],
    },
    harpa: { tipo: 'arpejo', inst: 'harpa', faixa: [60, 84], passo: 1, vel: 0.36, chance: 0.6, figuras: [[-1, 3, 5], [-1, 4, 2], [0, -1, 4]] },
    veu: { tipo: 'colchao', inst: 'veu', vozes: 4, faixa: [50, 71], vel: 0.52 },
    cordas: { tipo: 'colchao', inst: 'cordas', vozes: 3, faixa: [56, 75], vel: 0.36 },
    baixo: { tipo: 'baixo', inst: 'bordao', alvo: 40, vel: 0.42 },
    brilho: { tipo: 'brilho', inst: 'vidro', faixa: [83, 95], chance: 0.24, vel: 0.22 },
  },
  forma: [
    { prog: 'c', din: [0.7, 0.85], com: { veu: 1, corda: 0.7, brilho: 1 }, frases: [{ c: 4, tema: 0 }] },
    { prog: 'a', din: [0.8, 1], com: { corda: 1, veu: 0.9, baixo: 0.9 }, frases: [{ c: 0, tema: 1 }, { c: 4, tema: 0 }] },
    { prog: 'b', din: [0.9, 1], com: { corda: 0.8, cordas: 1, baixo: 1, harpa: 0.9 }, frases: [{ c: 0, tema: 2, voz: 1 }, { c: 4, tema: 1, voz: 1 }] },
    { prog: 'c', din: [0.85, 0.75], com: { veu: 1, baixo: 0.7, brilho: 1 }, frases: [{ c: 0, tema: 'premio', voz: 0, fixa: true }] },
    { prog: 'a', din: [0.85, 1], com: { corda: 0.9, veu: 0.8, baixo: 1, harpa: 1 }, frases: [{ c: 2, tema: 0, voz: 2 }] },
    { prog: 'b', din: [0.95, 0.75], com: { corda: 1, veu: 1, baixo: 1, brilho: 0.7 }, frases: [{ c: 4, tema: 2 }] },
  ],
  orquestra: {
    celesta: { ganho: 1.2, sala: 0.6, eco: 0.22 }, violoncelo: { ganho: 0.7, sala: 0.45, lado: -0.2 }, sopro: { ganho: 0.62, sala: 0.55, lado: 0.15 },
    feltro: { ganho: 0.95, sala: 0.4, eco: 0.1 }, harpa: { ganho: 0.88, sala: 0.45, lado: 0.25 }, vidro: { ganho: 0.95, sala: 0.8, eco: 0.3 },
    veu: { ganho: 0.33, sala: 0.35, filtro: [450, 1300, 36] }, cordas: { ganho: 0.28, sala: 0.5, filtro: [900, 2800, 43] }, bordao: { ganho: 0.62, sala: 0.15 },
  },
};

const meianoite: Partitura = {
  ambiente: 'meianoite', tonica: 61, modo: 'eolio', bpm: 50, batidas: 4, nivel: 1.18,
  progressoes: {
    a: [{ r: 0, t: [0, 2, 4, 8], c: 2 }, { r: 5, t: [0, 2, 4, 6], c: 2 }, { r: 3, t: [0, 2, 4, 8], c: 2 }, { r: 2, t: [0, 2, 4, 6], b: 4, c: 1 }, { r: 6, t: [0, 3, 4], c: 1 }],
    b: [{ r: 5, t: [0, 2, 4, 6], c: 2 }, { r: 2, t: [0, 2, 4, 8], c: 2 }, { r: 3, t: [0, 2, 4], modo: 'dorico', c: 2 }, { r: 0, t: [0, 2, 4, 8], c: 2 }],
    c: [{ r: 0, t: [0, 4, 8], c: 3 }, { r: 3, t: [0, 2, 4], b: 0, modo: 'dorico', c: 2 }, { r: 5, t: [0, 2, 4, 6], b: 0, c: 2 }],
  },
  temas: [
    { g: [0, 4, 3], d: [2, 1, 5] },
    { g: [0, -1, 2, 1], d: [1, 1, 1, 5] },
    { g: [4, 2, 1], d: [1.5, 1.5, 5] },
  ],
  vozes: [
    { inst: 'vidro', faixa: [73, 92], vel: 0.6 }, { inst: 'armonica', faixa: [69, 85], vel: 0.42 }, { inst: 'celesta', faixa: [73, 90], vel: 0.5 },
  ],
  camadas: {
    coro: { tipo: 'colchao', inst: 'coro', vozes: 4, faixa: [52, 73], vel: 0.6 },
    veu: { tipo: 'colchao', inst: 'veu', vozes: 3, faixa: [49, 68], vel: 0.45 },
    baixo: { tipo: 'baixo', inst: 'bordao', alvo: 37, vel: 0.42 },
    sinos: {
      tipo: 'arpejo', inst: 'vidro', faixa: [68, 92], passo: 1, vel: 0.34, chance: 0.62,
      figuras: [[0, 3, -1, 5], [2, -1, 5, 4], [-1, 1, 4, -1], [6, 4, -1, 2]],
    },
    grave: { tipo: 'baixo', inst: 'sino', alvo: 49, vel: 0.3, toques: [0] },
    brilho: { tipo: 'brilho', inst: 'celesta', faixa: [85, 97], chance: 0.3, vel: 0.22 },
  },
  forma: [
    { prog: 'c', din: [0.7, 0.85], com: { coro: 0.8, baixo: 0.8, brilho: 1 }, frases: [{ c: 1, tema: 0 }, { c: 5, tema: 2 }] },
    { prog: 'a', din: [0.8, 1], com: { coro: 1, baixo: 1, sinos: 0.8 }, frases: [{ c: 0, tema: 'premio', voz: 0, oitava: 1, fixa: true, nivel: 0.89 }, { c: 4, tema: 1 }] },
    { prog: 'b', din: [0.9, 1], com: { coro: 1, veu: 0.8, baixo: 1, sinos: 1 }, frases: [{ c: 2, tema: 0, voz: 1 }, { c: 6, tema: 1, voz: 1 }] },
    { prog: 'c', din: [0.85, 0.7], com: { veu: 1, grave: 0.7, brilho: 1 }, frases: [{ c: 3, tema: 2, voz: 2 }] },
    { prog: 'b', din: [0.8, 0.95], com: { coro: 1, baixo: 1, brilho: 1 }, frases: [{ c: 0, tema: 1, voz: 2 }, { c: 4, tema: 0, voz: 0 }] },
    { prog: 'a', din: [1, 0.8], com: { coro: 1, veu: 0.7, baixo: 1, sinos: 0.7 }, frases: [{ c: 4, tema: 2, voz: 1 }] },
  ],
  orquestra: {
    vidro: { ganho: 0.99, sala: 0.8, eco: 0.32 }, celesta: { ganho: 1.42, sala: 0.7, eco: 0.35 }, armonica: { ganho: 0.55, sala: 0.7 },
    coro: { ganho: 0.24, sala: 0.6, filtro: [1000, 4000, 38] }, veu: { ganho: 0.31, sala: 0.4, filtro: [400, 1100, 31] },
    bordao: { ganho: 0.64, sala: 0.15 }, sino: { ganho: 0.54, sala: 0.6 },
  },
};

const lobo: Partitura = {
  ambiente: 'lobo', tonica: 62, modo: 'frigio', bpm: 44, batidas: 4, ritmoPremio: 1.5, nivel: 0.94,
  progressoes: {
    a: [{ r: 0, t: [0, 4], c: 3 }, { r: 1, t: [0, 2, 4, 6], b: 0, c: 2 }, { r: 0, t: [0, 4], c: 2 }],
    b: [{ r: 5, t: [0, 2, 4], b: 0, c: 2 }, { r: 6, t: [0, 2, 4], b: 0, c: 2 }, { r: 0, t: [0, 3, 4], c: 3 }],
  },
  temas: [
    { g: [0, 1, 0], d: [1.5, 2.5, 5] },
    { g: [4, 3, 1], d: [2, 2, 5] },
    { g: [0, -2, 1], d: [1, 3, 5] },
  ],
  vozes: [{ inst: 'armonica', faixa: [66, 82], vel: 0.42 }, { inst: 'harpa', faixa: [50, 69], vel: 0.7 }, { inst: 'violoncelo', faixa: [48, 65], vel: 0.42 }],
  camadas: {
    bordao: { tipo: 'baixo', inst: 'bordao', alvo: 38, vel: 0.8 },
    quinta: { tipo: 'colchao', inst: 'bordao', vozes: 2, faixa: [43, 58], vel: 0.36 },
    cordas: { tipo: 'colchao', inst: 'cordas', vozes: 3, faixa: [50, 69], vel: 0.42 },
    coro: { tipo: 'colchao', inst: 'coro', vozes: 2, faixa: [50, 65], vel: 0.42 },
    passo: { tipo: 'golpes', inst: 'pulso', semitons: -24, padrao: [[0, 1], [0.75, 0.5]], vel: 0.35 },
    sino: { tipo: 'brilho', inst: 'sino', faixa: [57, 74], chance: 0.3, vel: 0.36 },
    gota: { tipo: 'brilho', inst: 'vidro', faixa: [74, 90], chance: 0.35, vel: 0.26 },
  },
  forma: [
    { prog: 'a', din: [0.8, 0.95], com: { bordao: 1, quinta: 1, gota: 1 }, frases: [{ c: 2, tema: 0 }] },
    { prog: 'b', din: [0.85, 1], com: { bordao: 1, cordas: 1, sino: 1 }, frases: [{ c: 3, tema: 1, voz: 1 }] },
    { prog: 'a', din: [0.95, 0.8], com: { bordao: 1, coro: 1, passo: 0.8, gota: 1 }, frases: [{ c: 0, tema: 'premio', voz: 1, fixa: true, oitava: -1 }] },
    { prog: 'b', din: [0.8, 0.9], com: { bordao: 1, quinta: 0.8, coro: 0.8, sino: 0.9 }, frases: [{ c: 1, tema: 2, voz: 2 }, { c: 5, tema: 0 }] },
  ],
  orquestra: {
    bordao: { ganho: 0.75, sala: 0.25, filtro: [260, 900, 53] }, cordas: { ganho: 0.31, sala: 0.5, filtro: [500, 1500, 37] },
    coro: { ganho: 0.23, sala: 0.7, filtro: [500, 1400, 43] }, armonica: { ganho: 0.35, sala: 0.8 }, harpa: { ganho: 0.9, sala: 0.7, eco: 0.25 },
    violoncelo: { ganho: 0.55, sala: 0.6 }, sino: { ganho: 0.86, sala: 0.8, eco: 0.2 }, vidro: { ganho: 0.84, sala: 0.9, eco: 0.4 },
    pulso: { ganho: 0.95, sala: 0.4 },
  },
  vento: [0.7, 260, 900],
};

const aurora: Partitura = {
  ambiente: 'aurora', tonica: 62, modo: 'jonio', bpm: 66, batidas: 4, nivel: 0.89,
  progressoes: {
    a: [{ r: 0, t: [0, 2, 4, 8], c: 2 }, { r: 3, t: [0, 2, 4, 8], b: 0, c: 2 }, { r: 5, t: [0, 2, 4, 6], c: 2 }, { r: 4, t: [0, 3, 4], c: 1 }, { r: 4, t: [0, 2, 4], c: 1 }],
    b: [{ r: 3, t: [0, 2, 4, 6], c: 2 }, { r: 0, t: [0, 2, 4], b: 2, c: 2 }, { r: 1, t: [0, 2, 4, 6], c: 2 }, { r: 4, t: [0, 3, 4], c: 2 }],
    c: [{ r: 5, t: [0, 2, 4], modo: 'eolio', c: 2 }, { r: 6, t: [0, 2, 4], modo: 'eolio', c: 2 }, { r: 0, t: [0, 2, 4, 8], c: 4 }],
  },
  temas: [
    { g: [0, 1, 2, 4], d: [1, 1, 2, 4] },
    { g: [4, 5, 4, 2, 1], d: [1.5, 0.5, 1, 1, 4] },
    { g: [0, 2, 4, 3, 2], d: [1, 1, 1.5, 0.5, 4] },
  ],
  vozes: [
    { inst: 'violoncelo', faixa: [57, 76], vel: 0.52 }, { inst: 'feltro', faixa: [69, 88], vel: 0.6 }, { inst: 'sopro', faixa: [69, 84], vel: 0.42 },
  ],
  camadas: {
    cordas: { tipo: 'colchao', inst: 'cordas', vozes: 4, faixa: [54, 78], vel: 0.55 },
    agudas: { tipo: 'colchao', inst: 'cordas', vozes: 2, faixa: [74, 86], vel: 0.3 },
    coro: { tipo: 'colchao', inst: 'coro', vozes: 3, faixa: [57, 74], vel: 0.42 },
    veu: { tipo: 'colchao', inst: 'veu', vozes: 3, faixa: [50, 66], vel: 0.45 },
    baixo: { tipo: 'baixo', inst: 'bordao', alvo: 38, vel: 0.48 },
    harpa: {
      tipo: 'arpejo', inst: 'harpa', faixa: [50, 86], passo: 0.5, vel: 0.5, chance: 0.9,
      figuras: [[0, 2, 4, 5, 6, 5, 4, 2], [1, 3, 4, 6, 7, 6, 4, 3], [0, 3, 5, 7, 8, 7, 5, 3]],
    },
    brilho: { tipo: 'brilho', inst: 'celesta', faixa: [81, 93], chance: 0.4, vel: 0.26 },
  },
  // Cada volta abre: começa com pouco e termina com o peito cheio.
  forma: [
    { prog: 'a', din: [0.65, 0.85], com: { veu: 1, cordas: 0.6, baixo: 0.7, brilho: 0.8 }, frases: [{ c: 2, tema: 0 }] },
    { prog: 'a', din: [0.8, 1], com: { cordas: 1, baixo: 1, harpa: 0.7 }, frases: [{ c: 0, tema: 0 }, { c: 4, tema: 1 }] },
    { prog: 'b', din: [0.9, 1.05], com: { cordas: 1, baixo: 1, harpa: 0.9, coro: 0.7 }, frases: [{ c: 0, tema: 2, voz: 1 }, { c: 4, tema: 1, voz: 1 }] },
    { prog: 'c', din: [0.9, 1.15], com: { cordas: 1, agudas: 1, coro: 1, baixo: 1, harpa: 1 }, frases: [{ c: 4, tema: 'premio', voz: 0, fixa: true }] },
    { prog: 'b', din: [0.95, 0.75], com: { veu: 1, cordas: 0.7, baixo: 0.8, brilho: 1 }, frases: [{ c: 2, tema: 2, voz: 2 }] },
  ],
  orquestra: {
    cordas: { ganho: 0.42, sala: 0.45, filtro: [1500, 6000, 58] }, coro: { ganho: 0.29, sala: 0.55, filtro: [1200, 4200, 40] },
    veu: { ganho: 0.26, sala: 0.3, filtro: [500, 1300, 33] }, bordao: { ganho: 0.64, sala: 0.12 }, harpa: { ganho: 0.86, sala: 0.4, eco: 0.08 },
    violoncelo: { ganho: 0.88, sala: 0.45, lado: -0.12 }, feltro: { ganho: 0.79, sala: 0.45, eco: 0.1 }, sopro: { ganho: 0.68, sala: 0.55, lado: 0.12 },
    celesta: { ganho: 1.08, sala: 0.6, eco: 0.25 },
  },
};

const dia: Partitura = {
  ambiente: 'dia', tonica: 67, modo: 'lidio', bpm: 88, batidas: 4, ritmoPremio: 1.5, nivel: 1,
  progressoes: {
    a: [{ r: 0, t: [0, 2, 4, 6], c: 2 }, { r: 1, t: [0, 2, 4], b: 0, c: 2 }, { r: 0, t: [0, 2, 4, 8], c: 2 }, { r: 2, t: [0, 2, 4, 6], c: 1 }, { r: 1, t: [0, 2, 4], c: 1 }],
    b: [{ r: 5, t: [0, 2, 4, 6], c: 2 }, { r: 1, t: [0, 2, 4], b: 3, c: 2 }, { r: 4, t: [0, 2, 4, 8], b: 6, c: 2 }, { r: 0, t: [0, 2, 4, 6], c: 2 }],
    c: [{ r: 0, t: [0, 4, 8], c: 4 }, { r: 1, t: [0, 2, 4], b: 0, c: 4 }],
  },
  temas: [
    { g: [0, 2, 4, 3, 1], d: [0.5, 0.5, 1.5, 0.5, 3] },
    { g: [4, 3, 4, 6, 4], d: [1, 0.5, 0.5, 1, 4] },
    { g: [2, 1, 0, 1, 2], d: [1, 1, 1.5, 0.5, 4] },
  ],
  vozes: [
    { inst: 'sopro', faixa: [69, 86], vel: 0.42 }, { inst: 'feltro', faixa: [71, 88], vel: 0.58 }, { inst: 'celesta', faixa: [74, 91], vel: 0.5 },
  ],
  camadas: {
    harpa: {
      tipo: 'arpejo', inst: 'harpa', faixa: [55, 84], passo: 0.5, vel: 0.46, chance: 0.82,
      figuras: [[0, 3, 5, 3, 6, 5, 3, -1], [0, 2, 4, 6, -1, 4, 5, 2], [1, 4, -1, 6, 5, -1, 4, 3]],
    },
    sinos: { tipo: 'arpejo', inst: 'celesta', faixa: [74, 93], passo: 1, vel: 0.3, chance: 0.45, figuras: [[-1, 2, -1, 4], [3, -1, 1, -1], [-1, 4, 2, -1]] },
    cordas: { tipo: 'colchao', inst: 'cordas', vozes: 4, faixa: [55, 76], vel: 0.42 },
    veu: { tipo: 'colchao', inst: 'veu', vozes: 4, faixa: [55, 74], vel: 0.48 },
    baixo: { tipo: 'baixo', inst: 'harpa', alvo: 43, vel: 0.6, toques: [0, 2.5] },
    chao: { tipo: 'baixo', inst: 'bordao', alvo: 43, vel: 0.32 },
  },
  forma: [
    { prog: 'c', din: [0.75, 0.9], com: { veu: 1, harpa: 0.8, sinos: 0.8, chao: 0.5 }, frases: [{ c: 3, tema: 2 }] },
    { prog: 'a', din: [0.9, 1], com: { veu: 0.9, harpa: 1, baixo: 1, chao: 0.7 }, frases: [{ c: 0, tema: 0 }, { c: 2, tema: 0 }, { c: 4, tema: 1 }] },
    { prog: 'b', din: [0.9, 1], com: { cordas: 1, harpa: 0.9, baixo: 1, sinos: 0.8 }, frases: [{ c: 0, tema: 2, voz: 1 }, { c: 4, tema: 0, voz: 1 }] },
    { prog: 'a', din: [1, 1], com: { cordas: 0.9, veu: 0.6, harpa: 1, baixo: 1, chao: 0.8 }, frases: [{ c: 0, tema: 'premio', voz: 1, fixa: true }, { c: 4, tema: 1, voz: 2 }] },
    { prog: 'c', din: [0.85, 0.7], com: { veu: 1, chao: 0.8, sinos: 1 }, frases: [{ c: 1, tema: 1, voz: 2 }, { c: 5, tema: 2, voz: 2 }] },
    { prog: 'b', din: [0.85, 1], com: { cordas: 1, veu: 0.7, harpa: 1, chao: 0.8 }, frases: [{ c: 0, tema: 0, voz: 0 }, { c: 5, tema: 2, voz: 0 }] },
  ],
  orquestra: {
    harpa: { ganho: 0.9, sala: 0.35, eco: 0.06 }, celesta: { ganho: 0.6, sala: 0.5, eco: 0.2, lado: 0.2 }, sopro: { ganho: 0.74, sala: 0.45, lado: -0.1 },
    feltro: { ganho: 0.94, sala: 0.35 }, cordas: { ganho: 0.33, sala: 0.4, filtro: [1500, 5000, 36] }, veu: { ganho: 0.35, sala: 0.3, filtro: [700, 1900, 27] },
    bordao: { ganho: 0.62, sala: 0.1 },
  },
};

/** Sobe por acúmulo durante oito compassos e recomeça de outra altura: pode durar o quanto o mestre quiser. */
const suspense: Partitura = {
  ambiente: 'suspense', tonica: 62, modo: 'frigio', bpm: 54, batidas: 4, ritmoPremio: 2, nivel: 1.14,
  progressoes: { a: [{ r: 0, t: [0, 4], c: 8 }], b: [{ r: 1, t: [0, 2, 4, 6], b: 0, c: 8 }] },
  temas: [{ g: [0, 4, 3], d: [3, 1, 5] }, { g: [0, 4, 3, 5], d: [3, 1, 2, 6] }],
  vozes: [{ inst: 'armonica', faixa: [69, 86], vel: 0.36 }],
  camadas: {
    bordao: { tipo: 'baixo', inst: 'bordao', alvo: 38, vel: 0.75 },
    nuvem: { tipo: 'acumulo', inst: 'cordas', semitons: [0, 7, 8, 13, 14, 19, 20, 25], vel: 0.42 },
    nuvem2: { tipo: 'acumulo', inst: 'cordas', semitons: [-5, 1, 6, 12, 13, 18, 24, 25], vel: 0.42 },
    vozes: { tipo: 'acumulo', inst: 'coro', semitons: [-5, 2, 3, 8], vel: 0.42 },
    pulso: { tipo: 'golpes', inst: 'pulso', semitons: -24, padrao: [[0, 1], [1, 0.45], [2, 0.8], [3, 0.45]], vel: 0.62 },
    timpano: { tipo: 'golpes', inst: 'timpano', semitons: -24, padrao: [[0, 1]], vel: 0.3 },
    gota: { tipo: 'brilho', inst: 'vidro', faixa: [81, 93], chance: 0.35, vel: 0.24 },
  },
  forma: [
    { prog: 'a', din: [0.65, 1.1], com: { bordao: 1, nuvem: 1, pulso: 1, gota: 1 }, frases: [{ c: 3, tema: 0 }] },
    { prog: 'b', din: [0.7, 1.15], com: { bordao: 1, nuvem2: 1, vozes: 0.8, pulso: 1, timpano: 0.8 } },
    { prog: 'a', din: [0.7, 1.15], com: { bordao: 1, nuvem: 0.9, vozes: 0.9, pulso: 1, gota: 1 }, frases: [{ c: 2, tema: 1 }] },
  ],
  orquestra: {
    bordao: { ganho: 0.72, sala: 0.2, filtro: [300, 1000, 36] }, cordas: { ganho: 0.43, sala: 0.45, filtro: [1100, 4200, 36], tremolo: [6.3, 0.4] },
    coro: { ganho: 0.31, sala: 0.6, filtro: [600, 1600, 31] }, pulso: { ganho: 1.06, sala: 0.25 }, timpano: { ganho: 1.2, sala: 0.45 },
    vidro: { ganho: 0.64, sala: 0.9, eco: 0.4 }, armonica: { ganho: 0.29, sala: 0.8 },
  },
};

const triunfo: Partitura = {
  ambiente: 'triunfo', tonica: 62, modo: 'jonio', bpm: 72, batidas: 4, nivel: 0.84,
  progressoes: {
    // Dois compassos só de tônica: é onde a fanfarra pousa.
    chegada: [
      { r: 0, t: [0, 2, 4], c: 2 }, { r: 3, t: [0, 2, 4], b: 0, c: 1 }, { r: 0, t: [0, 2, 4], c: 1 },
      { r: 5, t: [0, 2, 4], modo: 'eolio', c: 1 }, { r: 6, t: [0, 2, 4], modo: 'eolio', c: 1 }, { r: 0, t: [0, 2, 4, 8], c: 2 },
    ],
    a: [{ r: 0, t: [0, 2, 4, 8], c: 2 }, { r: 3, t: [0, 2, 4], b: 5, c: 2 }, { r: 5, t: [0, 2, 4, 6], c: 2 }, { r: 3, t: [0, 2, 4, 8], c: 1 }, { r: 4, t: [0, 3, 4], c: 1 }],
    b: [{ r: 3, t: [0, 2, 4, 6], c: 2 }, { r: 0, t: [0, 2, 4], b: 2, c: 2 }, { r: 1, t: [0, 2, 4, 6], c: 2 }, { r: 4, t: [0, 2, 4], c: 2 }],
  },
  temas: [
    { g: [0, 1, 2, 4, 2], d: [1, 1, 1.5, 0.5, 4] },
    { g: [4, 5, 4, 2], d: [1.5, 0.5, 2, 4] },
  ],
  vozes: [{ inst: 'violoncelo', faixa: [57, 76], vel: 0.52 }, { inst: 'feltro', faixa: [69, 88], vel: 0.6 }],
  camadas: {
    cordas: { tipo: 'colchao', inst: 'cordas', vozes: 4, faixa: [54, 78], vel: 0.6 },
    agudas: { tipo: 'colchao', inst: 'cordas', vozes: 2, faixa: [74, 88], vel: 0.32 },
    metais: { tipo: 'colchao', inst: 'metal', vozes: 3, faixa: [50, 69], vel: 0.42 },
    coro: { tipo: 'colchao', inst: 'coro', vozes: 4, faixa: [55, 76], vel: 0.52 },
    baixo: { tipo: 'baixo', inst: 'bordao', alvo: 38, vel: 0.55 },
    timpano: { tipo: 'baixo', inst: 'timpano', alvo: 38, vel: 0.5, toques: [0, 3] },
    harpa: { tipo: 'arpejo', inst: 'harpa', faixa: [50, 88], passo: 0.5, vel: 0.52, chance: 0.92, figuras: [[0, 2, 4, 5, 6, 7, 6, 4], [1, 3, 5, 6, 8, 6, 5, 3]] },
    sinos: { tipo: 'brilho', inst: 'celesta', faixa: [81, 95], chance: 0.6, vel: 0.3 },
    sino: { tipo: 'baixo', inst: 'sino', alvo: 62, vel: 0.36, toques: [0] },
  },
  introducao: [
    { prog: 'chegada', din: [1.1, 1.2], com: { cordas: 1, agudas: 0.9, coro: 1, baixo: 1, metais: 0.7, timpano: 0.9, sino: 0.7, harpa: 0.7 }, frases: [{ c: 6, tema: 'premio', voz: 0, fixa: true, nivel: 0.84 }] },
  ],
  forma: [
    { prog: 'a', din: [1, 0.85], com: { cordas: 1, coro: 0.8, baixo: 1, harpa: 1, sinos: 1 }, frases: [{ c: 0, tema: 'completo', voz: 1, fixa: true, oitava: 1 }, { c: 4, tema: 0 }] },
    { prog: 'b', din: [0.8, 0.9], com: { cordas: 0.9, baixo: 0.9, harpa: 0.8 }, frases: [{ c: 0, tema: 1 }, { c: 4, tema: 0 }] },
    { prog: 'a', din: [0.8, 1], com: { cordas: 1, agudas: 0.7, baixo: 1, harpa: 0.9, coro: 0.6 }, frases: [{ c: 0, tema: 0, voz: 1 }, { c: 4, tema: 'completo', voz: 0, fixa: true }] },
    { prog: 'b', din: [0.95, 0.8], com: { cordas: 0.8, coro: 0.8, baixo: 0.9, sinos: 1 }, frases: [{ c: 2, tema: 1, voz: 1 }] },
  ],
  orquestra: {
    cordas: { ganho: 0.37, sala: 0.45, filtro: [2000, 7000, 46] }, coro: { ganho: 0.28, sala: 0.55, filtro: [1500, 5000, 40] },
    metal: { ganho: 0.59, sala: 0.5 }, bordao: { ganho: 0.6, sala: 0.12 }, timpano: { ganho: 1.07, sala: 0.45 }, harpa: { ganho: 0.7, sala: 0.4 },
    celesta: { ganho: 1.03, sala: 0.6, eco: 0.2 }, sino: { ganho: 0.89, sala: 0.6 }, violoncelo: { ganho: 0.75, sala: 0.45 }, feltro: { ganho: 0.75, sala: 0.45 },
  },
};

export const PARTITURAS: Record<Exclude<Ambiente, 'silencio'>, Partitura> = {
  vespera, crepusculo, noite, meianoite, lobo, aurora, dia, suspense, triunfo,
};
