/** Nomes: quando dois são o mesmo, quando um texto é nome e como se anuncia alguém. Sem rede. */
import type { Jogador } from './tipos';

/** Sem acento, sem pontuação, letras repetidas viram uma: "Biscoitoooo" e "Grommo" caem no lugar. Menos i e x: "Aldo II" não é "Aldo III". */
export const normal = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/([a-hj-wyz])\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();

/** "Zé do Bar" é nome; "o cara que vendeu a ponte duas vezes para o mesmo guarda" é uma cena. */
export const ehNome = (t: string) => normal(t).length > 1 && t.trim().length <= 60 && t.trim().split(/\s+/).length <= 8;

/** 53 bits de `texto` (cyrb53): o mesmo nome dá o mesmo id em qualquer aparelho. */
function resumo(texto: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/** Duas pessoas que escrevem o mesmo nome na mesma campanha caem no mesmo item do Elenco. */
export const idDoNome = (nome: string, campanhaId: string) => `nome-${resumo(`${normal(nome)}|${campanhaId}`)}`;
/** A mesma cena, contada com as mesmas palavras na mesma campanha. */
export const idDaCena = (texto: string, campanhaId = '') => `cena-${resumo(`${normal(texto) || texto.trim()}|${campanhaId}`)}`;

function distancia(a: string, b: string): number {
  let antes = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const linha = [i];
    for (let j = 1; j <= b.length; j++) linha.push(Math.min(antes[j]! + 1, linha[j - 1]! + 1, antes[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    antes = linha;
  }
  return antes[b.length]!;
}
/** Tratamento não identifica ninguém sozinho. */
const TRATAMENTO = new Set('dona senhor senhora doutor doutora capitao capita general mestre mestra lorde lady rainha principe princesa padre irma irmao velho velha'.split(' '));
/** Escrito quase igual: "Estrad" e "Strahd", "Zeh do Bar" e "Zé do Bar". */
export function soaComo(escrito: string, nome: string): boolean {
  const [a, b] = [normal(escrito), normal(nome)];
  if (distancia(a, b) <= Math.floor(Math.min(a.length, b.length) / 4)) return true;
  const palavras = (t: string) => t.split(' ').filter((p) => p.length > 3 && !TRATAMENTO.has(p));
  const doNome = palavras(b);
  return palavras(a).some((p) => doNome.some((q) => distancia(p, q) <= Math.floor(Math.max(p.length, q.length) / 3)));
}

/** Como o arauto chama: o título, com o nome na frente se o título não o disser. */
export function anunciar({ nome, nobreza }: Pick<Jogador, 'nome' | 'nobreza'>): string {
  if (!nobreza) return nome;
  const noTitulo = normal(nobreza).split(' ');
  return normal(nome).split(' ').some((p) => p.length > 2 && noTitulo.some((q) => q === p || (p.length > 3 && q.startsWith(p)))) ? nobreza : `${nome}, ${nobreza}`;
}
