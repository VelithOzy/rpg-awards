/** O que está escrito no formulário e como isso vira (ou volta de) uma indicação. Sem React. */
import { LIMITES } from '@/nucleo/api';
import { campanhasDe } from '@/nucleo/regras';
import type { Alvo, Indicacao, ItemElenco, Jogador, NovaIndicacao, TipoElenco } from '@/nucleo/tipos';

export interface Escolha { id?: string; nome: string; tipo?: TipoElenco }

/** 'um' escolhe alguém; 'dupla' pede as duas pontas; 'momento' conta uma cena. */
export type Forma = 'um' | 'dupla' | 'momento';

export interface Escrita {
  /** A cena, por extenso. Só na forma 'momento'. */
  texto: string;
  /** Uma escolha em 'um', duas em 'dupla'. */
  pontas: [Escolha | null, Escolha | null];
  /** Quem estava na cena. */
  gente: Escolha[];
  campanhaId: string;
  /** A pessoa escolheu a campanha à mão: a dedução não mexe mais. */
  campanhaTocada: boolean;
  motivo: string;
  /** Ids que saíram do Elenco depois da indicação: continuam guardados ao editar. */
  soltos: string[];
}

export const formaDoAlvo = (alvo: Alvo): Forma => (alvo === 'momento' || alvo === 'dupla' ? alvo : 'um');

export const TIPOS_DO_ALVO: Record<Alvo, TipoElenco[]> = {
  personagem: ['personagem'],
  npc: ['npc'],
  figura: ['personagem', 'npc'],
  dupla: ['personagem', 'npc'],
  jogador: ['jogador'],
  campanha: ['campanha'],
  momento: ['personagem', 'npc', 'jogador'],
};

const MESA = 'mesa:';
const mesmoNome = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }) === 0;
/** O Elenco e, junto, os jogadores que o mestre não repetiu lá. Quem já foi escolhido não volta à lista. */
export function comAMesa(elenco: ItemElenco[], jogadores: Pick<Jogador, 'id' | 'nome'>[], escolhidas: (Escolha | null)[] = []): ItemElenco[] {
  const ja = [...elenco.filter((i) => i.tipo === 'jogador'), ...escolhidas.filter((e) => e && !e.id)];
  return [...elenco, ...jogadores.filter((j) => !ja.some((x) => mesmoNome(x!.nome, j.nome))).map((j) => ({ id: MESA + j.id, tipo: 'jogador' as const, nome: j.nome }))];
}
/** O banco só aceita id do Elenco: o jogador da mesa é gravado pelo nome. */
export const semIdDaMesa = (e: Escolha): Escolha => (e.id?.startsWith(MESA) ? { nome: e.nome, tipo: e.tipo } : e);

export const emBranco = (): Escrita => ({ texto: '', pontas: [null, null], gente: [], campanhaId: '', campanhaTocada: false, motivo: '', soltos: [] });

export function temAlgo(e: Escrita): boolean {
  return !!(e.texto.trim() || e.motivo.trim() || e.gente.length || e.pontas[0] || e.pontas[1] || (e.campanhaTocada && e.campanhaId));
}

const usadas = (e: Escrita, forma: Forma): Escolha[] =>
  forma === 'momento' ? e.gente : e.pontas.slice(0, forma === 'um' ? 1 : 2).filter((p): p is Escolha => !!p);

/** A campanha que todos os escolhidos têm em comum. Vazio se não dá para saber. */
export function deduzirCampanha(escolhas: Escolha[], elenco: ItemElenco[]): string {
  const achadas = new Set<string>();
  for (const { id } of escolhas) {
    const item = id && elenco.find((i) => i.id === id);
    if (!item) continue;
    const c = item.tipo === 'campanha' ? item.id : item.campanhaId;
    // A campanha pode ter saído do Elenco antes de quem jogava nela.
    if (c && elenco.some((i) => i.id === c)) achadas.add(c);
  }
  return achadas.size === 1 ? [...achadas][0]! : '';
}

export const campanhaDe = (e: Escrita, forma: Forma, elenco: ItemElenco[]) =>
  e.campanhaTocada ? e.campanhaId : deduzirCampanha(usadas(e, forma), elenco);

/** Junta nomes inteiros até o limite do banco; os que não têm id vêm primeiro, porque só existem aqui. */
export function juntarNomes(gente: Escolha[]): string {
  let saida = '';
  for (const { nome } of [...gente.filter((g) => !g.id), ...gente.filter((g) => g.id)]) {
    const mais = saida ? `${saida}, ${nome}` : nome;
    if (mais.length > LIMITES.quem) break;
    saida = mais;
  }
  return saida || (gente[0]?.nome.slice(0, LIMITES.quem) ?? '');
}

export function paraNova(e: Escrita, forma: Forma, elenco: ItemElenco[]): NovaIndicacao {
  const gente = usadas(e, forma);
  const ids = [...gente.flatMap((g) => g.id ?? []), ...e.soltos];
  const texto = (forma === 'momento' ? e.texto : gente.map((g) => g.nome).join(' e ')).trim().slice(0, LIMITES.texto);
  const quem = forma === 'momento' ? juntarNomes(gente) : '';
  const campanhaId = campanhaDe(e, forma, elenco);
  return {
    texto,
    ...(quem && { quem }),
    ...(campanhaId && { campanhaId }),
    ...(e.motivo.trim() && { motivo: e.motivo.trim() }),
    ...(ids.length && { elencoIds: Object.fromEntries(ids.map((id) => [id, true as const])) }),
  };
}

type Conteudo = Pick<Indicacao, 'texto' | 'quem' | 'campanhaId' | 'motivo' | 'elencoIds'>;
export function mesmaCoisa(a: Conteudo, b: Conteudo): boolean {
  const chave = (x: Conteudo) => JSON.stringify([x.texto.trim(), x.quem ?? '', x.campanhaId ?? '', x.motivo ?? '', Object.keys(x.elencoIds ?? {}).sort()]);
  return chave(a) === chave(b);
}

/**
 * Reabre uma indicação para editar. Usa a forma da categoria se ela devolver exatamente o que
 * estava guardado; senão, a forma 'momento', que comporta qualquer coisa. Nada se perde ao salvar.
 */
export function reabrir(i: Conteudo, alvo: Alvo, elenco: ItemElenco[]): { escrita: Escrita; forma: Forma } {
  const ids = Object.keys(i.elencoIds ?? {});
  const itens = ids.flatMap((id) => elenco.find((x) => x.id === id) ?? []);
  const soltos = ids.filter((id) => !itens.some((x) => x.id === id));
  const base: Escrita = { ...emBranco(), campanhaId: i.campanhaId ?? '', campanhaTocada: true, motivo: i.motivo ?? '', soltos };
  const comoEscolha = (nome: string): Escolha => {
    const item = itens.find((x) => x.nome === nome);
    return item ? { id: item.id, nome, tipo: item.tipo } : { nome };
  };

  const forma = formaDoAlvo(alvo);
  if (forma !== 'momento') {
    const partes = forma === 'um' ? [i.texto] : i.texto.split(' e ');
    if (partes.length === (forma === 'um' ? 1 : 2)) {
      const escrita: Escrita = { ...base, pontas: [comoEscolha(partes[0]!), partes[1] ? comoEscolha(partes[1]) : null] };
      if (mesmaCoisa(paraNova(escrita, forma, elenco), i)) return { escrita, forma };
    }
  }
  const nomes = new Set(itens.map((x) => x.nome));
  const livres = (i.quem ?? '').split(',').map((n) => n.trim()).filter((n) => n && !nomes.has(n));
  return {
    forma: 'momento',
    escrita: { ...base, texto: i.texto, gente: [...itens.map((x) => ({ id: x.id, nome: x.nome, tipo: x.tipo })), ...livres.map((nome) => ({ nome }))] },
  };
}

/** Toda indicação vem de uma campanha do grupo. Sem campanhas no Elenco, não há o que pedir. */
export const faltaCampanha = (campanhaId: string | undefined, elenco: ItemElenco[]) => {
  const campanhas = campanhasDe(elenco);
  return campanhas.length > 0 && !campanhas.some((c) => c.id === campanhaId);
};

/** O que falta para poder anotar. `null` quando está pronto. */
export function oQueFalta(e: Escrita, forma: Forma, elenco: ItemElenco[]): { campo: 'texto' | 'ponta0' | 'ponta1' | 'campanha'; erro: string } | null {
  if (forma === 'momento' && e.texto.trim().length < 2) return { campo: 'texto', erro: 'Conte o que aconteceu, nem que seja em três palavras.' };
  if (forma !== 'momento') {
    const ponta = pontaQueFalta(e, forma);
    if (ponta) return ponta;
  }
  return faltaCampanha(campanhaDe(e, forma, elenco), elenco) ? { campo: 'campanha', erro: 'Escolha de qual campanha é.' } : null;
}
function pontaQueFalta(e: Escrita, forma: Forma): { campo: 'ponta0' | 'ponta1'; erro: string } | null {
  if (!e.pontas[0]) return { campo: 'ponta0', erro: forma === 'dupla' ? 'Escolha a primeira ponta.' : 'Escolha alguém da lista ou escreva do seu jeito.' };
  if (forma === 'dupla' && !e.pontas[1]) return { campo: 'ponta1', erro: 'Falta a outra ponta.' };
  return null;
}

/** Tudo o que foi escrito, para copiar quando não der mais para enviar. */
export function comoTexto(n: NovaIndicacao, titulo: string): string {
  return [`${titulo}: ${n.texto}`, n.quem && `Quem estava: ${n.quem}`, n.motivo].filter(Boolean).join('\n');
}
