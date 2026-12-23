import type { TipoReacao } from '@/nucleo/tipos';

/** Ordem fixa: o índice é o que fica gravado no jogador. */
export const NOMES_DE_SIGILO = ['Lua', 'Sol', 'Espada', 'Dado', 'Olho', 'Chave', 'Corvo', 'Serpente', 'Torre', 'Taça', 'Chama', 'Estrela'] as const;
export const TOTAL_DE_SIGILOS = NOMES_DE_SIGILO.length;

/** fundo, figura, destaque. Pares próprios: dá para achar alguém pela cor, sem ler. */
const CORES: [string, string, string][] = [
  ['#232a6b', '#dfe6ff', '#f2c14e'], ['#b8431f', '#ffe39a', '#7a1f12'], ['#2f4a58', '#e8eef0', '#e2574c'], ['#6b1d45', '#f7c9b8', '#f2c14e'],
  ['#1d5a50', '#d8f0dc', '#f0a63c'], ['#8a6414', '#fff0c4', '#3a1430'], ['#33293f', '#c9c2dd', '#e2574c'], ['#456b1f', '#eaf3b4', '#c8434a'],
  ['#8f2f2b', '#f6d9c0', '#ffd45c'], ['#1f5f86', '#d9efff', '#f2c14e'], ['#c0561a', '#ffe08a', '#8e1b2c'], ['#4b2f86', '#efe2ff', '#f7c873'],
];

const polar = (r: number, g: number) => `${(32 + r * Math.cos((g * Math.PI) / 180)).toFixed(1)} ${(32 + r * Math.sin((g * Math.PI) / 180)).toFixed(1)}`;
const RAIOS = Array.from({ length: 16 }, (_, i) => {
  const g = i * 22.5;
  const [r, m] = i % 2 ? [20.5, 4.5] : [25, 6];
  return `M${polar(13, g - m)}L${polar(r, g)}L${polar(13, g + m)}Z`;
}).join('');
const ESTRELA = Array.from({ length: 16 }, (_, i) => `${i ? 'L' : 'M'}${polar(i % 2 ? 8.5 : i % 4 ? 16 : 25, i * 22.5 - 90)}`).join('') + 'Z';
const FACETAS = Array.from({ length: 8 }, (_, i) => `M32 32L${polar(i % 2 ? 16 : 25, i * 45 - 90)}L${polar(8.5, i * 45 - 67.5)}Z`).join('');

type Desenho = (f: string, c: string, d: string) => React.ReactNode;
const DESENHOS: Desenho[] = [
  // lua
  (_f, c, d) => <><path fill={c} d="M37 9.500A23 23 0 1 0 54 41A19 19 0 0 1 37 9.500z" /><path fill={d} d="M46 17c.8 5.200 2.800 7.200 8 8c-5.200.8-7.200 2.800-8 8c-.8-5.200-2.800-7.200-8-8c5.200-.8 7.200-2.800 8-8z" /></>,
  // sol
  (f, c, d) => <><path fill={c} d={RAIOS} /><circle cx="32" cy="32" r="11.500" fill={c} stroke={f} strokeWidth="2" /><path d="M27 30c1-1.200 2.500-1.200 3.500 0M33.500 30c1-1.200 2.500-1.200 3.500 0M28 35.500c2.500 2 5.500 2 8 0" stroke={d} strokeWidth="1.800" fill="none" strokeLinecap="round" /></>,
  // espada
  (f, c, d) => <g transform="rotate(38 32 32)"><path fill={c} d="M32 3l4.500 7v31h-9V10z" /><path stroke={f} strokeWidth="1.600" d="M32 10v28" /><path fill={d} d="M17 40c5 2 25 2 30 0v5c-5-1-8-1-11 0v9h-8v-9c-3-1-6-1-11 0z" /><circle cx="32" cy="57" r="4" fill={d} /></g>,
  // dado
  (f, c, d) => <><path fill={c} d="M32 8l21 12v24L32 56L11 44V20z" /><path fill={d} d="M32 20l11 18.500H21z" /><path stroke={f} strokeWidth="2" strokeLinejoin="round" fill="none" d="M32 20l11 18.500H21zM32 8v12M53 20L32 20L11 20M53 20L43 38.500L53 44M11 20l10 18.500L11 44M43 38.500L32 56L21 38.500" /></>,
  // olho
  (f, c, d) => <><path fill={c} d="M7 34c12-18 38-18 50 0c-12 16-38 16-50 0z" /><circle cx="32" cy="33.500" r="10.500" fill={d} /><path fill={f} d="M32 23.500c4 6 4 14 0 20c-4-6-4-14 0-20z" /><path stroke={c} strokeWidth="2.600" strokeLinecap="round" d="M32 8.500v6M20 11l2.500 5.500M44 11l-2.500 5.500M11 17.500l4 4.500M53 17.500l-4 4.500" /></>,
  // chave
  (f, c, d) => <g transform="rotate(40 32 32)"><path fill={c} d="M29 28h6v27h-6zM35 42h8v5h-8zM35 50h10v5H35z" /><path fill={c} fillRule="evenodd" d="M32 4a7 7 0 0 1 6.700 9A7 7 0 1 1 36 26.500a7 7 0 0 1-8 0A7 7 0 1 1 25.300 13A7 7 0 0 1 32 4z" /><circle cx="32" cy="19" r="4" fill={d} stroke={f} strokeWidth="2" /></g>,
  // corvo
  (f, c, d) => <><path fill={c} d="M8 25l14-6.500C25 12 34 10 39.500 15.500C45 21 46 28 49.500 35L58 53.500L45.500 48c-5.500 3-13 2.500-18-2.500c-5.500-5.500-6.500-11-5-17.500z" /><path stroke={f} strokeWidth="2.200" strokeLinecap="round" fill="none" d="M31 29c2 9 9 14 19 15.500M36 28c2 5.500 6 9 11.500 11" /><circle cx="30.500" cy="19.500" r="2.300" fill={d} /><path stroke={c} strokeWidth="2.600" strokeLinecap="round" d="M33.500 50l-1.500 7M40 50.500v6.500" /></>,
  // serpente
  (f, c, d) => <><path stroke={c} strokeWidth="8" strokeLinecap="round" fill="none" d="M13 50c12 6 32 5 32-5c0-10-25-6-25-17c0-6.500 5-10.500 12-11" /><path stroke={f} strokeWidth="1.800" strokeLinecap="round" strokeDasharray=".1 5" fill="none" d="M13 50c12 6 32 5 32-5c0-10-25-6-25-17c0-6.500 5-10.500 12-11" /><path fill={c} d="M29 11c8-3.500 17-1 22 5c-4 5.500-13 8-22 5.500z" /><circle cx="39.500" cy="14.500" r="1.900" fill={f} /><path stroke={d} strokeWidth="2.200" strokeLinecap="round" fill="none" d="M50 17l5 3M50 17l6-1.500" /></>,
  // torre
  (f, c, d) => <><path fill={c} d="M17 12h6v5h6v-5h6v5h6v-5h6v13l-4 4v20h5v6H16v-6h5V29l-4-4z" /><path fill={f} d="M28.500 55v-8a3.500 3.500 0 0 1 7 0v8zM30 31h4v7h-4z" /><path fill={d} stroke={f} strokeWidth="1.600" strokeLinejoin="round" d="M56 5L44.500 19l5 .5L43 31l13-13l-5-.5z" /></>,
  // taça
  (f, c, d) => <><path fill={c} d="M15 20h34c0 13-5 20-13.500 21.500V49c3 1 7 2.500 8.500 6H20c1.500-3.500 5.500-5 8.500-6v-7.500C20 40 15 33 15 20z" /><path stroke={f} strokeWidth="2" d="M17 26.500h30" /><path fill={d} d="M32 6c.6 3.900 2.100 5.400 6 6c-3.900.6-5.400 2.100-6 6c-.6-3.900-2.100-5.400-6-6c3.900-.6 5.400-2.100 6-6zM29 31.500l3-3l3 3l-3 3.500z" /></>,
  // chama
  (f, c, d) => <><path fill={c} d="M34 5c2 10 15 14 15 31c0 12-8 20-17 20S15 48 15 37c0-8 4-12 6-18c3 2 4.500 5 5 8C32 22 34 14 34 5z" /><path fill={d} d="M33 28c1.500 6 7 8 7 16c0 6-3.500 9.500-8 9.500S24 50 24 44.500c0-4.500 2-6 3-9.500c1.500 1 2.500 2 3 3.500c2-2.500 3-6 3-10.500z" /><path fill={f} d="M32 43c2 2.500 3 4 3 6.500a3 3 0 0 1-6 0C29 47 30 45.500 32 43z" /></>,
  // estrela
  (_f, c, d) => <><path fill={c} d={ESTRELA} /><path fill={d} d={FACETAS} /></>,
];

export interface SigiloProps {
  /** 0 a 11. Fora disso, dá a volta. */
  indice: number;
  tamanho?: string;
  /** Padrão: decorativo. Passe o nome da pessoa quando o sigilo aparecer sozinho. */
  rotulo?: string;
  className?: string;
}

/** Medalha hexagonal, a silhueta do d20. */
export function Sigilo({ indice, tamanho = '2.75rem', rotulo, className }: SigiloProps) {
  const i = (((Math.trunc(indice) || 0) % TOTAL_DE_SIGILOS) + TOTAL_DE_SIGILOS) % TOTAL_DE_SIGILOS;
  const [f, c, d] = CORES[i]!;
  return (
    <svg viewBox="0 0 64 64" width={tamanho} height={tamanho} className={['ui-sigilo', className].filter(Boolean).join(' ')}
      role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}>
      <path d="M32 1.500L58.400 16.700V47.300L32 62.500L5.600 47.300V16.700z" fill={f} stroke={c} strokeWidth="1.600" strokeLinejoin="round" />
      <path d="M32 5.200L55.200 18.600V45.400L32 58.800L8.800 45.400V18.600z" fill="none" stroke={c} strokeOpacity=".4" strokeWidth=".8" />
      <g transform="translate(32 32) scale(.74) translate(-32 -32)">{DESENHOS[i]!(f, c, d)}</g>
    </svg>
  );
}

// ---------- reações ----------
const capsula = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0v${h - w}a${w / 2} ${w / 2} 0 0 1 ${-w} 0z`;

/**
 * Um caminho só, em 24x24, para pintar em qualquer lugar: `new Path2D(CAMINHO_REACAO.dado)`.
 * Os vãos dependem da regra 'evenodd'.
 */
export const CAMINHO_REACAO: Record<TipoReacao, string> = {
  faisca: 'M12 1c.9 7.200 3.800 10.100 11 11c-7.200.9-10.100 3.800-11 11c-.9-7.200-3.800-10.100-11-11c7.200-.9 10.100-3.800 11-11zM20 2c.3 1.900 1.100 2.700 3 3c-1.900.3-2.700 1.100-3 3c-.3-1.900-1.100-2.700-3-3c1.900-.3 2.700-1.100 3-3z',
  coracao: 'M12 21.500C5 16.500 1.500 12.500 1.500 8C1.500 4.500 4 2.500 6.800 2.500C9.200 2.500 11 4 12 6c1-2 2.800-3.500 5.200-3.500c2.800 0 5.300 2 5.300 5.500c0 4.500-3.500 8.500-10.500 13.500zM6.800 5C5 5 4 6.500 4.200 8.500C5 7 6 6.200 7.800 5.800C7.600 5.300 7.300 5 6.800 5z',
  caveira: 'M12 1.500c5.800 0 9.800 3.700 9.800 9c0 3-1.300 5-3.600 6.300l-.4 4.200l-2.400-.2l-.4 1.700h-1.900l-.4-1.700h-1.400l-.4 1.700H9l-.4-1.700l-2.400.2l-.4-4.200C3.500 15.500 2.200 13.500 2.200 10.500c0-5.300 4-9 9.800-9zM7.900 8.800c-1.700 0-2.700 1.100-2.700 2.700s1 2.600 2.600 2.600c1.700 0 2.800-1.200 2.800-2.800c0-1.500-1-2.500-2.700-2.500zM16.100 8.800c-1.700 0-2.700 1-2.700 2.500c0 1.600 1.100 2.800 2.800 2.800c1.600 0 2.600-1 2.600-2.600s-1-2.700-2.700-2.700zM12 14l-1.400 3h2.800z',
  dado: 'M11.400 1.200v5.200L3.200 6zM12.600 1.200v5.200L20.800 6zM12 7.800l5.200 8.700H6.800zM2.500 7.300l7.700.4l-4.500 7.500zM21.500 7.300l-7.700.4l4.500 7.500zM2.200 9.800L5 16l-2.800 1.200zM21.800 9.800L19 16l2.800 1.200zM6.400 17.800h4.800l.1 4.700l-8.200-4.200zM17.600 17.800h-4.800l-.1 4.700l8.200-4.200z',
  aplauso: '',
};
{
  // Duas mãos que se encontram, dedos em cápsulas; a da frente cobre a de trás com um vão.
  const mao = [capsula(0, 1.500, 2, 6.200), capsula(2.350, 0, 2, 7.700), capsula(4.700, 0.500, 2, 7.200), capsula(7.050, 2, 2, 5.700)].join('');
  const palma = 'M0 8.400H9.050V12.500C9.050 15.500 7 17.500 4.500 17.500C2.500 17.500 1 16.400 0 14.500L-3.200 9.700C-3.500 8.600-2.400 7.900-1.500 8.700L0 10.400z';
  CAMINHO_REACAO.aplauso = girar(mao + palma, 24, 8.300, 4.200) + 'M3.200 2.500l2.300 2.300l-1.100 1.100L2.100 3.600zM8 .6l.9 3.100l-1.500.4l-.9-3.100zM.6 8l3.100.9l-.4 1.500l-3.100-.9z';
}
/** Gira e move um caminho com os comandos usados acima (M L H V C A Z, maiúsculos e minúsculos). */
function girar(d: string, graus: number, dx: number, dy: number): string {
  const [c, s] = [Math.cos((graus * Math.PI) / 180), Math.sin((graus * Math.PI) / 180)];
  const n = (v: number) => String(Math.round(v * 100) / 100);
  const p = (x: number, y: number, abs: boolean) => `${n(x * c - y * s + (abs ? dx : 0))} ${n(x * s + y * c + (abs ? dy : 0))}`;
  let x = 0;
  let y = 0;
  let ini = [0, 0];
  let saida = '';
  for (const [, cmd, resto] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const v = (resto!.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    const abs = cmd === cmd!.toUpperCase();
    const C = cmd!.toUpperCase();
    if (C === 'Z') { saida += 'Z'; [x, y] = ini as [number, number]; continue; }
    if (C === 'H' || C === 'V') {
      const [a, b] = C === 'H' ? [abs ? v[0]! : x + v[0]!, y] : [x, abs ? v[0]! : y + v[0]!];
      [x, y] = [a, b];
      saida += `L${p(x, y, true)}`;
      continue;
    }
    if (C === 'A') {
      const [fx, fy] = [v[5]! + (abs ? 0 : x), v[6]! + (abs ? 0 : y)];
      [x, y] = [fx, fy];
      saida += `A${v[0]} ${v[1]} 0 ${v[3]} ${v[4]} ${p(x, y, true)}`;
      continue;
    }
    const pts: string[] = [];
    const [bx, by] = [abs ? 0 : x, abs ? 0 : y];
    for (let i = 0; i < v.length; i += 2) {
      [x, y] = [v[i]! + bx, v[i + 1]! + by];
      pts.push(p(x, y, true));
    }
    if (C === 'M') ini = [x, y];
    saida += C + pts.join(' ');
  }
  return saida;
}

export const NOME_REACAO: Record<TipoReacao, string> = { faisca: 'Faísca', coracao: 'Coração', caveira: 'Caveira', dado: 'Dado', aplauso: 'Aplauso' };
export const COR_REACAO: Record<TipoReacao, string> = { faisca: '#ffd45c', coracao: '#e2574c', caveira: '#e9e4d8', dado: '#7fc4b5', aplauso: '#f0a63c' };

export interface SigiloReacaoProps { tipo: TipoReacao; tamanho?: string; rotulo?: string; className?: string }

export function SigiloReacao({ tipo, tamanho = '1.75rem', rotulo, className }: SigiloReacaoProps) {
  return (
    <svg viewBox="0 0 24 24" width={tamanho} height={tamanho} className={className} fill={COR_REACAO[tipo]}
      role={rotulo ? 'img' : undefined} aria-label={rotulo} aria-hidden={rotulo ? undefined : true}>
      <path fillRule="evenodd" d={CAMINHO_REACAO[tipo]} />
    </svg>
  );
}
