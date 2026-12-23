/** Largura de cada letra da fonte de título, em partes do corpo. Medida uma vez; basta para escolher onde quebrar. */
const LARGURAS: [RegExp, number][] = [[/[ ]/, 0.16], [/[ijltfr.,:;!'’"]/, 0.29], [/[csz1357-]/, 0.38], [/[mM]/, 0.8], [/[wW]/, 0.65], [/\p{Lu}/u, 0.56]];
const largura = (t: string) => [...t.normalize('NFC')].reduce((s, l) => s + (LARGURAS.find(([r]) => r.test(l))?.[1] ?? 0.45), 0);

/** O que cabe com a letra cheia: tela deitada (uma linha ao lado da carta) e em pé (a tela toda). O nome padrão ocupa exatamente isto. */
const DEITADA = { largura: 2.8, linhas: 2.6 }, EM_PE = { largura: 4.65, linhas: 2.1 };
const caber = (linhas: string[], cabe: typeof DEITADA) => Math.min(1, cabe.linhas / linhas.length, cabe.largura / Math.max(...linhas.map(largura)));

export interface Composicao {
  primeira: string;
  linhas: string[];
  /** Em pé, a primeira palavra fica numa linha só dela. */
  solta: boolean;
  /** Quanto a letra encolhe (1 é cheia). */
  deitada: number;
  emPe: number;
}

/** Quebra o nome da premiação onde a letra pode ser maior: a primeira palavra de um lado da carta, o resto do outro. */
export function compor(titulo: string): Composicao {
  const [primeira = '', ...resto] = titulo.trim().split(/\s+/);
  const quebrar = (limite: number) => resto.reduce<string[]>((l, p) => {
    const junta = l.length ? `${l.at(-1)} ${p}` : p;
    return l.length && largura(junta) <= limite ? [...l.slice(0, -1), junta] : [...l, p];
  }, []);
  // Todo limite que faz diferença é a largura de algum trecho do nome.
  const limites = resto.flatMap((_, i) => resto.slice(i).map((_, n) => largura(resto.slice(i, i + n + 1).join(' ')) + 1e-6));
  const nota = (l: string[]) => caber([primeira, ...l], { ...DEITADA, linhas: Infinity });
  const quebras = limites.map(quebrar).map((linhas) => ({ linhas, n: Math.min(nota(linhas), caber(linhas, DEITADA)) })).sort((a, b) => b.n - a.n);
  // Por um triz de tamanho não vale uma linha a mais, que costuma ser um "das" sozinho.
  const { linhas, n: deitada } = quebras.filter((q) => q.n > quebras[0]!.n * 0.92).sort((a, b) => a.linhas.length - b.linhas.length)[0] ?? { linhas: [], n: nota([]) };
  const junta = caber([[primeira, linhas[0]].filter(Boolean).join(' '), ...linhas.slice(1)], EM_PE);
  const separada = caber([primeira, ...linhas], EM_PE);
  return { primeira, linhas, solta: separada > junta, deitada, emPe: Math.max(junta, separada) };
}

/** Vai no `.portal`: o título e a frase embaixo dele medem a partir da mesma letra. */
export const medidas = ({ linhas, deitada, emPe }: Composicao) =>
  ({ '--cabe': deitada.toFixed(3), '--cabe-em-pe': emPe.toFixed(3), '--linhas': Math.max(2, linhas.length) }) as React.CSSProperties;
