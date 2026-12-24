import type { Hora } from '@/nucleo/tipos';

/** Cor em luz linear, 0 a 1. O céu inteiro é composto em linear e só no fim vira sRGB. */
export type Cor = [number, number, number];

export function hex(h: string): Cor {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as Cor;
}

/**
 * Uma hora do céu. Posições em fração da janela (y para baixo; a serra fica perto de 0.9).
 * As cores partem de src/estilo/tokens.css: no meio da tela, onde há texto, o céu fica
 * perto de `--fundo`; a cor viva mora no horizonte e nas nuvens.
 */
export interface Paleta {
  zenite: Cor; alto: Cor; baixo: Cor; horizonte: Cor;
  /** Duas tintas do pigmento, e quanto dele. */
  pigmentoA: Cor; pigmentoB: Cor; pigmento: number;
  nuvemLuz: Cor; nuvemSombra: Cor; nuvens: number; cobertura: number;
  /** Hachura: cor, força, e 0 (linha clara no escuro) a 1 (tinta sobre papel). */
  traco: Cor; hachura: number; papel: number;
  /** Carta celeste gravada: círculos e graus. */
  metal: Cor; carta: number;
  serraLonge: Cor; serraPerto: Cor;
  neblina: Cor; nevoeiro: number;
  solX: number; solY: number; solRaio: number; solCor: Cor; solBrilho: number; solDisco: number; solRaios: number; feixes: number;
  luaX: number; luaY: number; luaRaio: number; luaCor: Cor; luaBrilho: number; luaHalo: number;
  /** 0: a fase é a do dia de hoje. 1: a lua é personagem e tem a fase da hora do lobo, que ela leva até se pôr na aurora. */
  luaPropria: number;
  estrelas: number; via: number; viaCor: Cor;
  /** Para onde o véu leva a tela. */
  veu: Cor;
  /** A luz da hora, para o que só a virada acende: brasa, clarão, feixes, casas e ondas. */
  luz: Cor;
}

const ESCONDIDO = { sol: { solX: 0.5, solY: 1.5, solRaio: 0.08, solBrilho: 0, solDisco: 0, solRaios: 0, feixes: 0 } };

export const PALETAS: Record<Hora, Paleta> = {
  // Azul de fim de tarde: cirros altos, um resto de pêssego no horizonte, a lua fina.
  vespera: {
    zenite: hex('#0c1738'), alto: hex('#13224e'), baixo: hex('#2f4c84'), horizonte: hex('#d3a08a'),
    pigmentoA: hex('#3d62b0'), pigmentoB: hex('#7d86b8'), pigmento: 0.32,
    nuvemLuz: hex('#c39aa6'), nuvemSombra: hex('#1c2e60'), nuvens: 0.7, cobertura: 0.44,
    traco: hex('#b9c8ee'), hachura: 0.3, papel: 0,
    metal: hex('#d9bd86'), carta: 0.7,
    serraLonge: hex('#2f4878'), serraPerto: hex('#0b1531'),
    neblina: hex('#9a9cc0'), nevoeiro: 0.25,
    solX: 0.3, solY: 1.06, solRaio: 0.08, solCor: hex('#ffbf8a'), solBrilho: 0.42, solDisco: 0, solRaios: 0, feixes: 0,
    luaX: 0.8, luaY: 0.24, luaRaio: 0.05, luaCor: hex('#f6ead2'), luaBrilho: 0.75, luaHalo: 0.35, luaPropria: 0,
    estrelas: 0.42, via: 0, viaCor: hex('#8fa8e0'),
    veu: hex('#0b1430'),
    luz: hex('#ffd9a0'),
  },
  // Brasa no horizonte, nuvens acesas por baixo, as primeiras estrelas.
  crepusculo: {
    zenite: hex('#1b0a28'), alto: hex('#37143f'), baixo: hex('#8c3050'), horizonte: hex('#ff9a52'),
    pigmentoA: hex('#7a2550'), pigmentoB: hex('#b8455a'), pigmento: 0.34,
    nuvemLuz: hex('#f0785a'), nuvemSombra: hex('#3b1540'), nuvens: 0.9, cobertura: 0.5,
    traco: hex('#ffc39a'), hachura: 0.3, papel: 0,
    metal: hex('#ecbc78'), carta: 0.6,
    serraLonge: hex('#6b2448'), serraPerto: hex('#1c0a22'),
    neblina: hex('#e0705a'), nevoeiro: 0.3,
    solX: 0.505, solY: 0.85, solRaio: 0.085, solCor: hex('#ff8f4a'), solBrilho: 0.9, solDisco: 1, solRaios: 0, feixes: 0.3,
    luaX: 0.88, luaY: 1.12, luaRaio: 0.065, luaCor: hex('#ffe6c8'), luaBrilho: 0, luaHalo: 0.2, luaPropria: 0,
    estrelas: 0.5, via: 0, viaCor: hex('#c080a0'),
    veu: hex('#1f0c26'),
    luz: hex('#ffa468'),
  },
  // O violeta que sobra do sol: a lua crescente sobe e as estrelas ganham número.
  noite: {
    zenite: hex('#0a0a2a'), alto: hex('#161443'), baixo: hex('#3a2c74'), horizonte: hex('#8a5a9a'),
    pigmentoA: hex('#46348c'), pigmentoB: hex('#7c5aa8'), pigmento: 0.4,
    nuvemLuz: hex('#a08ad8'), nuvemSombra: hex('#1c1650'), nuvens: 0.6, cobertura: 0.42,
    traco: hex('#c4b2f2'), hachura: 0.33, papel: 0,
    metal: hex('#d8c49a'), carta: 0.75,
    serraLonge: hex('#3f3078'), serraPerto: hex('#0d0a28'),
    neblina: hex('#8f78c0'), nevoeiro: 0.25,
    ...ESCONDIDO.sol, solCor: hex('#ffc090'),
    luaX: 0.74, luaY: 0.36, luaRaio: 0.07, luaCor: hex('#f3e9ff'), luaBrilho: 0.85, luaHalo: 0.4, luaPropria: 0,
    estrelas: 0.75, via: 0.45, viaCor: hex('#a99af0'),
    veu: hex('#0d0b2c'),
    luz: hex('#e0ccff'),
  },
  // Ultramar, via láctea inteira, a lua gravada.
  meianoite: {
    zenite: hex('#050b2c'), alto: hex('#0a1750'), baixo: hex('#17358f'), horizonte: hex('#4a78d8'),
    pigmentoA: hex('#2446ad'), pigmentoB: hex('#4f6fd0'), pigmento: 0.42,
    nuvemLuz: hex('#6a92f0'), nuvemSombra: hex('#0b1a5c'), nuvens: 0.5, cobertura: 0.36,
    traco: hex('#8fb2ff'), hachura: 0.36, papel: 0,
    metal: hex('#c7d3ea'), carta: 0.8,
    serraLonge: hex('#1c3684'), serraPerto: hex('#060c2a'),
    neblina: hex('#5f86dc'), nevoeiro: 0.22,
    ...ESCONDIDO.sol, solCor: hex('#ffd9a0'),
    luaX: 0.82, luaY: 0.23, luaRaio: 0.088, luaCor: hex('#eef3ff'), luaBrilho: 1, luaHalo: 0.5, luaPropria: 0,
    estrelas: 1, via: 1, viaCor: hex('#93b1ff'),
    veu: hex('#060d30'),
    luz: hex('#cfdfff'),
  },
  // Neblina verde entre pinheiros, poucas estrelas, a lua afogada.
  lobo: {
    zenite: hex('#061716'), alto: hex('#0a2423'), baixo: hex('#1a4a41'), horizonte: hex('#5a9279'),
    pigmentoA: hex('#1c5a4e'), pigmentoB: hex('#4c7a5c'), pigmento: 0.4,
    nuvemLuz: hex('#7fae96'), nuvemSombra: hex('#0a2624'), nuvens: 0.75, cobertura: 0.5,
    traco: hex('#b9dcc0'), hachura: 0.26, papel: 0,
    metal: hex('#bccb9f'), carta: 0.55,
    serraLonge: hex('#22594e'), serraPerto: hex('#061514'),
    neblina: hex('#86bfa2'), nevoeiro: 1,
    ...ESCONDIDO.sol, solCor: hex('#ffe0a0'),
    luaX: 0.22, luaY: 0.5, luaRaio: 0.075, luaCor: hex('#e4f3d6'), luaBrilho: 0.62, luaHalo: 1, luaPropria: 1,
    estrelas: 0.2, via: 0, viaCor: hex('#80b0a0'),
    veu: hex('#071a19'),
    luz: hex('#c8f0c4'),
  },
  // Petróleo virando brasa: feixes e uma faixa de fogo atrás da serra.
  aurora: {
    zenite: hex('#092234'), alto: hex('#12405a'), baixo: hex('#a8604f'), horizonte: hex('#ffc56a'),
    pigmentoA: hex('#1f6a86'), pigmentoB: hex('#c8694c'), pigmento: 0.3,
    nuvemLuz: hex('#ff9d5c'), nuvemSombra: hex('#1a3d56'), nuvens: 0.85, cobertura: 0.48,
    traco: hex('#ffdca0'), hachura: 0.32, papel: 0,
    metal: hex('#ffcd72'), carta: 0.75,
    serraLonge: hex('#7c4650'), serraPerto: hex('#0a2030'),
    neblina: hex('#ffb070'), nevoeiro: 0.4,
    solX: 0.505, solY: 0.838, solRaio: 0.062, solCor: hex('#ffd27a'), solBrilho: 1, solDisco: 1, solRaios: 0, feixes: 1,
    luaX: 0.1, luaY: 1.2, luaRaio: 0.06, luaCor: hex('#fdf1dc'), luaBrilho: 0, luaHalo: 0, luaPropria: 1,
    estrelas: 0.4, via: 0, viaCor: hex('#80b0c0'),
    veu: hex('#0b2434'),
    luz: hex('#ffcf72'),
  },
  // Papel claro, nuvens a buril, o sol do tarô.
  dia: {
    zenite: hex('#9ccbe0'), alto: hex('#bedde8'), baixo: hex('#dfeae2'), horizonte: hex('#fbd596'),
    pigmentoA: hex('#a8d0dc'), pigmentoB: hex('#f2dcb0'), pigmento: 0.35,
    nuvemLuz: hex('#fdfbf1'), nuvemSombra: hex('#b4d0da'), nuvens: 0.95, cobertura: 0.5,
    traco: hex('#6c99ad'), hachura: 0.4, papel: 1,
    metal: hex('#96661a'), carta: 0.4,
    serraLonge: hex('#b2cfcd'), serraPerto: hex('#93bbb9'),
    neblina: hex('#fdf0d2'), nevoeiro: 0.45,
    solX: 0.82, solY: 0.22, solRaio: 0.07, solCor: hex('#ffd36a'), solBrilho: 0.7, solDisco: 1, solRaios: 1, feixes: 0,
    luaX: 0.1, luaY: 1.2, luaRaio: 0.06, luaCor: hex('#ffffff'), luaBrilho: 0, luaHalo: 0, luaPropria: 0,
    estrelas: 0, via: 0, viaCor: hex('#ffffff'),
    veu: hex('#cfe3ea'),
    luz: hex('#ffe2a0'),
  },
};

const CHAVES = Object.keys(PALETAS.dia) as (keyof Paleta)[];

/** Mistura duas horas em `saida`. `t` de 0 a 1. */
export function misturar(a: Paleta, b: Paleta, t: number, saida: Paleta): Paleta {
  const s = saida as unknown as Record<string, number | Cor>;
  for (const k of CHAVES) {
    const x = a[k], y = b[k];
    if (typeof x === 'number') s[k] = x + ((y as number) - x) * t;
    else {
      const c = s[k] as Cor, d = y as Cor;
      for (let i = 0; i < 3; i++) c[i] = x[i]! + (d[i]! - x[i]!) * t;
    }
  }
  return saida;
}
export const copiar = (p: Paleta): Paleta => structuredClone(p);
