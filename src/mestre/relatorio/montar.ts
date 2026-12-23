/** Do banco ao relatório. Puro: tela e arquivos saem do mesmo objeto. */
import { emPontos } from '@/nucleo/dados';
import type { Arcano, GrupoOraculo, Indicacao, Indicado, Jogador } from '@/nucleo/tipos';
import { type Leitura, porId, ranquear } from '@/oraculo/modelo';
import { type Efeito, efeitoDasSegundas } from '@/salas/cerimonia/placar';
import type { Veredito } from '../vencedores';

export interface Fala { texto: string; quem?: string; motivo?: string; autor: string; em: number }
export interface Candidato {
  posicao: number; nome: string; detalhe?: string; origem?: string; pessoas: number; autores: string[];
  /** Mais de uma: foram juntadas. */
  falas: Fala[]; nota?: string; confianca: GrupoOraculo['confianca'];
  /** Nome do indicado que ele virou. */
  carta?: string;
}
export interface Categoria { id: string; numero: number; romano: string; titulo: string; pergunta: string; tintas: Arcano['tintas']; indicacoes: number; pessoas: number; ranking: Candidato[]; aConferir: Fala[] }
export interface Resultado {
  id: string; romano: string; titulo: string; tintas: Arcano['tintas'];
  vencedores: { nome: string; origem?: string; primeiras: number }[];
  /** De quem venceu: primeira escolha vale 1, segunda vale 0,5. */
  pontos: number;
  /** Quantas pessoas votaram na categoria. */
  pessoas: number;
  peloMestre: boolean;
  /** Se as segundas escolhas mudaram o resultado. */
  segundas: Efeito | null;
}
export interface Frase { texto: string; autor: string; sobre: string; categoria: string }
export interface Relatorio {
  titulo: string; em: number;
  leitura: { em: number; fonte: Leitura['fonte']; resumo?: string } | null;
  indicacoes: number; candidatos: number; juntadas: number; jogadores: number; comIndicacao: number;
  de: number; ate: number;
  participacao: { nome: string; sigilo: number; indicacoes: number; categorias: number }[];
  porDia: { dia: string; quantas: number }[];
  categorias: Categoria[];
  frases: Frase[];
  resultados: Resultado[] | null;
  /** Categorias com cartas em que ainda falta a decisão do mestre. */
  semVencedor: string[];
  /** Já têm vencedor, mas a cerimônia não as revelou: o resultado delas ficou de fora. */
  guardadas: string[];
}

export interface Fontes {
  titulo: string; agora: number; arcanos: Arcano[]; indicacoes: Indicacao[]; jogadores: Jogador[]; leitura: Leitura | null;
  indicados: Record<string, Indicado[]>;
  /** Só quando já se pode saber. */
  vereditos: Record<string, Veredito> | null;
  /** Se vier, só entra o resultado destas categorias. */
  so?: Record<string, unknown>;
}

/** Categorias com vencedor que a cerimônia não mostrou. */
export const naoReveladas = (arcanos: Arcano[], vereditos: Record<string, Veredito>, revelados: Record<string, unknown>) =>
  arcanos.filter((a) => a.ativo && vereditos[a.id]?.decidido && !revelados[a.id]).map((a) => a.titulo);

/** Dia local, em ordem alfabética igual à do calendário. */
const diaDe = (em: number) => { const d = new Date(em); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function montar({ titulo, agora, arcanos, indicacoes, jogadores, leitura, indicados, vereditos, so }: Fontes): Relatorio {
  const mapa = porId(indicacoes);
  const nomeDe = new Map(jogadores.map((j) => [j.id, j.nome]));
  const autor = (id: string) => nomeDe.get(id) ?? 'Jogador apagado';
  const fala = (i: Indicacao): Fala => ({ texto: i.texto, quem: i.quem, motivo: i.motivo, autor: autor(i.jogadorId), em: i.em });

  const categorias = arcanos.flatMap((a): Categoria[] => {
    const la = leitura?.arcanos[a.id];
    // Sem leitura, cada indicação fica como chegou: nada foi agrupado, então nada tem posição.
    const soltas = leitura ? (la?.aConferir ?? []).flatMap((id) => mapa.get(id) ?? []) : indicacoes.filter((i) => i.arcanoId === a.id);
    const linhas = ranquear(la?.grupos ?? [], mapa);
    const todas = [...linhas.flatMap((l) => l.indicacoes), ...soltas];
    if (!todas.length) return [];
    return [{
      id: a.id, numero: a.numero, romano: a.romano, titulo: a.titulo, pergunta: a.pergunta, tintas: a.tintas,
      indicacoes: todas.length, pessoas: new Set(todas.map((i) => i.jogadorId)).size,
      ranking: linhas.map((l) => ({
        posicao: l.posicao, nome: l.grupo.nome, detalhe: l.grupo.detalhe, origem: l.grupo.origem, pessoas: l.pessoas.length, autores: l.pessoas.map(autor),
        falas: l.indicacoes.map(fala), nota: l.grupo.nota, confianca: l.grupo.confianca,
        carta: indicados[a.id]?.find((i) => i.id === leitura?.promovidos?.[l.grupo.id])?.nome,
      })),
      aConferir: soltas.map(fala),
    }];
  });

  const participacao = jogadores.map((j) => {
    const minhas = indicacoes.filter((i) => i.jogadorId === j.id);
    return { nome: j.nome, sigilo: j.sigilo, indicacoes: minhas.length, categorias: new Set(minhas.map((i) => i.arcanoId)).size };
  }).sort((a, b) => b.indicacoes - a.indicacoes || a.nome.localeCompare(b.nome, 'pt-BR'));

  const tempos = indicacoes.map((i) => i.em);
  const de = tempos.length ? Math.min(...tempos) : agora, ate = tempos.length ? Math.max(...tempos) : agora;
  const dias = new Map<string, number>();
  for (const i of indicacoes) dias.set(diaDe(i.em), (dias.get(diaDe(i.em)) ?? 0) + 1);
  const porDia: Relatorio['porDia'] = [];
  // Meio-dia: somar dias a partir da meia-noite escorrega no horário de verão.
  for (const d = new Date(new Date(de).setHours(12, 0, 0, 0)); diaDe(d.getTime()) <= diaDe(ate) && porDia.length < 400; d.setDate(d.getDate() + 1))
    porDia.push({ dia: diaDe(d.getTime()), quantas: dias.get(diaDe(d.getTime())) ?? 0 });

  const grupos = categorias.flatMap((c) => c.ranking);
  return {
    titulo, em: agora, leitura: leitura && { em: leitura.em, fonte: leitura.fonte, resumo: leitura.resumo },
    indicacoes: indicacoes.length, candidatos: grupos.length, juntadas: grupos.filter((g) => g.falas.length > 1).reduce((s, g) => s + g.falas.length, 0),
    jogadores: jogadores.length, comIndicacao: participacao.filter((p) => p.indicacoes).length, de, ate, participacao, porDia, categorias,
    frases: escolherFrases(categorias),
    semVencedor: vereditos ? arcanos.filter((a) => a.ativo && indicados[a.id]?.length && !vereditos[a.id]?.decidido).map((a) => a.titulo) : [],
    guardadas: vereditos && so ? naoReveladas(arcanos, vereditos, so) : [],
    resultados: vereditos && arcanos.flatMap((a): Resultado[] => {
      const v = so && !so[a.id] ? undefined : vereditos[a.id];
      if (!v?.vencedores.length) return [];
      const quem = v.vencedores.flatMap((id) => indicados[a.id]?.find((i) => i.id === id) ?? []);
      return [{ id: a.id, romano: a.romano, titulo: a.titulo, tintas: a.tintas, vencedores: quem.map((i) => ({ nome: i.nome, origem: i.origem, primeiras: v.primeiras[i.id] ?? 0 })), pontos: v.placar[v.vencedores[0]!] ?? 0, pessoas: v.total, peloMestre: v.peloMestre, segundas: efeitoDasSegundas(v.placar, v.primeiras) }];
    }),
  };
}

const VIVAS = /[!?]|"|\bnunca\b|\bsempre\b|\bmelhor\b|\bchor|\bri\b|\brir\b|\bgrit|\bnunca mais\b|\bate hoje\b|\baté hoje\b/gi;
/** As mais saborosas de ler em voz alta: tamanho de uma respiração, com opinião, sem repetir pessoa nem categoria demais. */
export function escolherFrases(categorias: Categoria[], quantas = 8): Frase[] {
  const candidatas = categorias.flatMap((c) => [
    ...c.ranking.flatMap((r) => r.falas.map((f) => ({ f, sobre: r.nome }))), ...c.aConferir.map((f) => ({ f, sobre: f.texto })),
  ].flatMap(({ f, sobre }) => {
    const texto = f.motivo && f.motivo.length >= 24 ? f.motivo : f.texto.length >= 48 ? f.texto : '';
    if (!texto || texto.length > 220) return [];
    const nota = Math.min(3, (texto.match(VIVAS) ?? []).length) * 2 - Math.abs(texto.length - 85) / 40 + (texto === f.motivo ? 1.5 : 0);
    return [{ texto, autor: f.autor, sobre: texto === f.texto ? '' : sobre, categoria: c.titulo, nota }];
  }));
  const saida: Frase[] = [];
  const vezes = new Map<string, number>();
  const cabe = (k: string, max: number) => (vezes.get(k) ?? 0) < max;
  for (const { nota: _, ...f } of candidatas.sort((a, b) => b.nota - a.nota)) {
    if (saida.length >= quantas) break;
    if (!cabe(`p:${f.autor}`, 2) || !cabe(`c:${f.categoria}`, 1) || saida.some((s) => s.texto === f.texto)) continue;
    for (const k of [`p:${f.autor}`, `c:${f.categoria}`]) vezes.set(k, (vezes.get(k) ?? 0) + 1);
    saida.push(f);
  }
  return saida;
}

const vezes = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** "3,5 pontos, 2 primeiras escolhas, 5 pessoas votaram". Igual na tela e no arquivo. */
export function contaDoResultado({ vencedores, pontos, pessoas, peloMestre, segundas }: Resultado): string {
  const varios = vencedores.length > 1;
  const primeiras = varios
    ? `primeiras escolhas: ${vencedores.map((v) => `${v.nome} (${v.primeiras})`).join('; ')}`
    : vezes(vencedores[0]!.primeiras, 'primeira escolha', 'primeiras escolhas');
  return [
    varios && 'empate', ...(pessoas ? [emPontos(pontos) + (varios ? ' cada' : ''), primeiras, vezes(pessoas, 'pessoa votou', 'pessoas votaram')] : []),
    segundas === 'viraram' && 'virou com as segundas escolhas', segundas === 'desempataram' && 'desempatou nas segundas escolhas',
    peloMestre && !varios && (pessoas ? 'desempate do mestre' : 'escolha do mestre'),
  ].filter(Boolean).join(', ');
}
