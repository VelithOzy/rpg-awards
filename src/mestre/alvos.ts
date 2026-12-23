/** Para onde vai cada imagem: a mesma figura costuma concorrer em várias categorias e também está no Elenco. */
import { C } from '@/nucleo/caminhos';
import { antesDaVotacao } from '@/nucleo/agenda';
import { jaDefinida } from '@/nucleo/regras';
import type { Arcano, Fase, Indicado, ItemElenco } from '@/nucleo/tipos';
import { normal, parecidos } from '@/oraculo/semelhanca';
import { juntarNomes } from './pecas';

export interface Uso {
  /** Caminho do `midiaId` no banco. */
  caminho: string;
  nome: string;
  origem?: string;
  midiaId?: string;
  /** Vazio quando é do Elenco. */
  arcanoId?: string;
  /** Do Elenco e campanha ou grupo: todos já sabem que concorre. */
  definido?: boolean;
}
export const noIndicado = (arcanoId: string, id: string) => `${C.indicado(arcanoId, id)}/midiaId`;
export const noElenco = (id: string) => `${C.itemElenco(id)}/midiaId`;

/** Todo lugar que tem ou pode ter imagem. */
export const usosDeImagem = (elenco: ItemElenco[], indicados: Record<string, Indicado[]>): Uso[] => [
  ...Object.entries(indicados).flatMap(([arcanoId, l]) => l.map((i) => ({ caminho: noIndicado(arcanoId, i.id), nome: i.nome, origem: i.origem, midiaId: i.midiaId, arcanoId }))),
  ...elenco.map((e) => ({ caminho: noElenco(e.id), nome: e.nome, origem: elenco.find((c) => c.id === e.campanhaId)?.nome, midiaId: e.midiaId, definido: jaDefinida({ alvo: e.tipo }) })),
];

const figura = (nome: string, origem?: string) => `${normal(nome)}|${normal(origem ?? '')}`;
export const mesmaFigura = (u: Uso, nome: string, origem?: string) => figura(u.nome, u.origem) === figura(nome, origem);

/** A imagem que esta figura já tem em outro lugar. */
export const imagemDaFigura = (usos: Uso[], nome: string, origem?: string) =>
  usos.find((u) => u.midiaId && mesmaFigura(u, nome, origem))?.midiaId;

/** Os outros lugares da figura que recebem a imagem nova junto: os vazios e os que usavam a antiga. Escolha diferente fica. */
export const acompanham = (usos: Uso[], { nome, origem, caminho, antiga }: { nome: string; origem?: string; caminho?: string; antiga?: string }) =>
  usos.filter((u) => u.caminho !== caminho && mesmaFigura(u, nome, origem) && (!u.midiaId || u.midiaId === antiga));

/** O Elenco todos leem: antes da votação, uma imagem nova ali contaria quem está concorrendo. */
export const semContar = <U extends Uso>(usos: U[], fase: Fase): U[] => (antesDaVotacao(fase) ? usos.filter((u) => u.arcanoId || u.definido) : usos);

/** "Melhor vilão, Melhor NPC e o Elenco". */
export const ondeMais = (usos: Uso[], arcanos: Arcano[]) =>
  juntarNomes([...new Set(usos.map((u) => (u.arcanoId ? (arcanos.find((a) => a.id === u.arcanoId)?.titulo ?? '') : 'o Elenco')))].filter(Boolean));

/** Imagens que ninguém mais usa depois que os lugares de `mudam` trocarem a deles. */
export function orfas(usos: Uso[], mudam: string[]): string[] {
  const [saem, ficam] = [true, false].map((s) => new Set(usos.filter((u) => u.midiaId && mudam.includes(u.caminho) === s).map((u) => u.midiaId!)));
  return [...saem!].filter((id) => !ficam!.has(id));
}

export interface AlvoDeImagem { chave: string; nome: string; origem?: string; usos: Uso[]; temImagem: boolean }
/** Uma linha por figura. As que concorrem vêm antes de quem só está no Elenco. */
export function alvosDeImagem(usos: Uso[]): AlvoDeImagem[] {
  const grupos = new Map<string, AlvoDeImagem>();
  for (const u of usos) {
    const chave = figura(u.nome, u.origem);
    const g = grupos.get(chave) ?? { chave, nome: u.nome, origem: u.origem, usos: [], temImagem: false };
    g.usos.push(u);
    g.temImagem ||= Boolean(u.midiaId);
    grupos.set(chave, g);
  }
  return [...grupos.values()];
}

/** De quem é a imagem, pelo nome do arquivo. Na dúvida entre duas figuras, ninguém. */
export function sugerirAlvo(arquivo: string, alvos: AlvoDeImagem[]): AlvoDeImagem | undefined {
  const nome = arquivo.replace(/\.\w{2,5}$/, '');
  const corrido = ` ${normal(nome)} `;
  if (corrido.length < 5) return undefined;
  const notas = alvos.map((alvo) => {
    const n = ` ${normal(alvo.nome)} `;
    // "nix e olavo.jpg" é da dupla, não só da Nix.
    const varias = corrido.trim().split(' ');
    const base = corrido === n ? 2 : varias.length > 2 && varias.every((p) => n.includes(` ${p} `)) ? 1.8 : n.length > 4 && corrido.includes(n) ? 1.6 : n.includes(corrido) ? 1.3 : parecidos(nome, alvo.nome);
    const daOrigem = alvo.origem && corrido.includes(` ${normal(alvo.origem)} `) ? 0.2 : 0;
    return { alvo, nota: base < 0.6 ? 0 : base + daOrigem + (alvo.temImagem ? 0 : 0.05) + (alvo.usos.some((u) => u.arcanoId) ? 0.02 : 0) };
  }).sort((a, b) => b.nota - a.nota);
  return notas[0] && notas[0].nota > 0 && notas[0].nota > (notas[1]?.nota ?? 0) ? notas[0].alvo : undefined;
}
