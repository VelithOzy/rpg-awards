import type { Folego } from '@/ui/folego';

/**
 * Do melhor para o mais leve.
 * dpr e pontos: teto da tela. Num celular quem segura é o dpr, alto até o fim: a hachura fina se desmancha abaixo disso.
 * parado e mexendo: quanto da tela o fundo ocupa em cada caso; o resto é esticado, e estrelas, grão e pontilhado continuam inteiros.
 * campo: fração da resolução CSS usada no ruído.
 * fatias: em quantas partes o fundo parado se refaz. Muitas deixam um fundo longe do outro, e a hachura sai dobrada na passagem.
 * passo: segundos entre dois quadros com o céu parado. rastros e passos: quantos arcos a virada risca, e em quantos pedaços.
 */
export const NIVEIS = [
  { dpr: 1.75, pontos: 4e6, parado: 1, mexendo: 1, campo: 0.36, fatias: 2, passo: 0.0305, rastros: 3600, passos: 30 },
  { dpr: 1.5, pontos: 2.1e6, parado: 1, mexendo: 0.8, campo: 0.3, fatias: 3, passo: 0.0305, rastros: 2400, passos: 24 },
  { dpr: 1.25, pontos: 1.5e6, parado: 1, mexendo: 0.66, campo: 0.25, fatias: 4, passo: 0.0305, rastros: 1400, passos: 20 },
  { dpr: 1.25, pontos: 1.05e6, parado: 0.8, mexendo: 0.5, campo: 0.2, fatias: 7, passo: 0.0305, rastros: 900, passos: 16 },
  { dpr: 1.25, pontos: 5.4e5, parado: 1, mexendo: 0.55, campo: 0.18, fatias: 10, passo: 0.041, rastros: 600, passos: 14 },
] as const;
export const ULTIMO = NIVEIS.length - 1;

/** Um ponto do campo de ruído custa mais que um do céu, por tanto. */
const PESO_DO_CAMPO = 1.7;
/** Quanto do teto de 60 quadros por segundo o céu em movimento pode tomar da placa, em ms. */
const ORCAMENTO = 8;

export const dprDe = (nivel: number, largura: number, altura: number, aparelho: number) =>
  Math.min(aparelho, NIVEIS[nivel]!.dpr, Math.sqrt(NIVEIS[nivel]!.pontos / (largura * altura)));
/** Trabalho de um fundo inteiro, em milhões de pontos do céu. */
export const pesoDoFundo = (pontos: number, pontosDoCampo: number) => (pontos + pontosDoCampo * PESO_DO_CAMPO) / 1e6;

/** A virada custa quase o dobro do céu em movimento: quem já não tem folga entra nela um degrau abaixo, sem esperar o tranco. */
export const escalaRegida = (nivel: number) => (nivel ? Math.min(NIVEIS[nivel]!.mexendo, NIVEIS[Math.min(ULTIMO, nivel + 1)]!.mexendo) : 1);

/** O melhor nível em que o céu em movimento cabe no orçamento, para uma placa que leva `ms` por milhão de pontos. */
export function nivelPara(ms: number, largura: number, altura: number, aparelho: number): number {
  const cabe = NIVEIS.findIndex(({ mexendo, campo }, i) => {
    const area = largura * altura;
    return ms * pesoDoFundo(area * (dprDe(i, largura, altura, aparelho) * mexendo) ** 2, area * campo * campo) <= ORCAMENTO;
  });
  return cabe < 0 ? ULTIMO : cabe;
}

/** O enfeite que cabe na página de quem tem o céu neste nível. */
export const folegoPara = (nivel: number): Folego => (nivel === ULTIMO ? 0 : nivel > 1 ? 1 : 2);

/** O nome da placa dá o ponto de partida; quem decide é a medição. Vale a primeira linha que servir. */
const PLACAS: readonly (readonly [RegExp, number])[] = [
  [/UHD Graphics/i, 1],
  [/Mali-(4|T|G31)|Adreno.* ([2-4]\d\d|50\d)\b|PowerVR.*(SGX|GE8)|GMA/i, 3],
  [/Mali-G5[127]|Adreno.* (5\d\d|61\d)\b|PowerVR|HD Graphics( \d{4})?(?! ?\d)/i, 2],
  [/HD Graphics|Mali|Adreno.* 6\d\d\b|Radeon.*(\bR[2-5]\b|\bHD\b|Vega [368]\b)|GeForce (GT |MX|\d{3}M)/i, 1],
];
export const palpiteDaPlaca = (nome: string) => PLACAS.find(([jeito]) => jeito.test(nome))?.[1] ?? 0;

const CHAVE = 'rpga:ceu';
/** O nível em que esta placa terminou a última visita, se for a mesma. */
export function lembrarNivel(placa: string): number | null {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null') as { placa?: unknown; nivel?: unknown } | null;
    return v?.placa === placa && Number.isInteger(v.nivel) && NIVEIS[v.nivel as number] ? (v.nivel as number) : null;
  } catch {
    return null;
  }
}
export function guardarNivel(placa: string, nivel: number) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify({ placa, nivel }));
  } catch {
    // Sem armazenamento, mede-se de novo na próxima visita.
  }
}
