/**
 * A sorte do dia: uma carta e um d20 para cada pessoa, os mesmos em qualquer aparelho.
 * Tudo sai de quem é a pessoa e de que dia é; no banco fica só a hora em que ela abriu, para a mesa não ver o dado antes dela. Sem React.
 */
const H = 3_600_000;
/** O dia vira à meia-noite de Brasília para todos, esteja a pessoa onde estiver. */
export const diaDaMesa = (ms: number) => Math.floor((ms - 3 * H) / (24 * H));
export const ateAmanha = (ms: number) => (diaDaMesa(ms) + 1) * 24 * H + 3 * H - ms;

/** Embaralhador pequeno e estável (cyrb53): o mesmo texto dá sempre o mesmo número, de 0 a 1. */
function sorteio(texto: string): number {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)) / 2 ** 53;
}

export const dadoDe = (quem: string, dia: number) => 1 + Math.floor(sorteio(`d20:${quem}:${dia}`) * 20);

export interface Sorte { carta: string; pressagio: 0 | 1 | 2; dado: number }
/** Cada pessoa percorre o baralho inteiro na ordem dela antes de repetir uma carta. */
export function sorteDe(quem: string, dia: number, baralho: readonly string[]): Sorte {
  const volta = Math.floor(dia / baralho.length);
  const ordem = [...baralho].sort().map((id) => [sorteio(`carta:${quem}:${volta}:${id}`), id] as const).sort((x, y) => x[0] - y[0]);
  return { carta: ordem[dia % baralho.length]![1], pressagio: (((volta % 3) + 3) % 3) as Sorte['pressagio'], dado: dadoDe(quem, dia) };
}

/** Dias seguidos em que a pessoa abriu a carta. */
export interface Visitas { dia: number; seguidos: number }
export const lerVisitas = (texto: string | null): Visitas | null => {
  const [dia, seguidos] = (texto ?? '').split(':').map(Number);
  return dia && seguidos ? { dia, seguidos } : null;
};
export const somarVisita = (antes: Visitas | null, dia: number): Visitas =>
  antes?.dia === dia ? antes : { dia, seguidos: antes?.dia === dia - 1 ? antes.seguidos + 1 : 1 };
export const guardarVisitas = (v: Visitas) => `${v.dia}:${v.seguidos}`;
