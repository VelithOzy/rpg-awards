/** Agrupamento por semelhança, no próprio navegador. Sempre disponível, de graça, igual a cada rodada. */
import { ehNome, normal } from '@/nucleo/nome';
import type { Alvo, GrupoOraculo, Indicacao, Indicado, LeituraArcano } from '@/nucleo/tipos';
import { conferir, encaixar } from './conferir';
import type { Entrada, GrupoProposto, Leitura, Proposta } from './modelo';
import { type Apelidos, comparar, montarApelidos, preparar, type Preparada, pesos } from './semelhanca';

/** Acima, junta. Entre a dúvida e o corte, avisa que pode ser a mesma coisa. */
const CORTE = 0.33;
const DUVIDA = 0.22;

const maiuscula = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);
const tirarPonta = (t: string) => t.trim().replace(/([a-zà-ú])\1{2,}/gi, '$1').replace(/\s+/g, ' ').replace(/^["“'](.+)["”']$/, '$1').replace(/[.!?,;:]+$/, '');
/** "Minhas galinhas" é de quem escreveu; a carta precisa de um nome que sirva a todos. */
const PESSOAL = /(^|[^\p{L}])(eu|meus?|minhas?|a gente|nossa?s?)(?=$|[^\p{L}])/iu;
/** Grito vira frase: "BALTAZAR ERA O REI AFOGADO". */
const semGrito = (t: string) => (t.length > 8 && t === t.toUpperCase() ? t.toLowerCase() : t);

interface Matriz { v: number[][]; pre: Preparada[] }
function medir(lista: Indicacao[], alvo: Alvo, ap: Apelidos): Matriz {
  const pre = lista.map((i) => preparar(i, ap));
  const w = pesos(pre);
  const v = pre.map(() => pre.map(() => 0));
  for (let a = 0; a < pre.length; a++)
    for (let b = a + 1; b < pre.length; b++) v[a]![b] = v[b]![a] = comparar(pre[a]!, pre[b]!, alvo, ap, w).valor;
  return { v, pre };
}
/** Meio-termo entre o par mais próximo e a média: não encadeia, nem exige que todos se pareçam. */
function ligacao(v: number[][], A: number[], B: number[]): number {
  let max = 0, soma = 0, min = 1;
  for (const a of A) for (const b of B) {
    const x = v[a]![b]!;
    max = Math.max(max, x);
    min = Math.min(min, x);
    soma += x;
  }
  // Um par claramente diferente (outra pessoa, outra dupla) veta a junção.
  return min < 0.06 && max < 0.9 && A.length * B.length <= 4 ? min : 0.55 * max + 0.45 * (soma / (A.length * B.length));
}
function agrupar(v: number[][], indices: number[]): number[][] {
  let grupos = indices.map((i) => [i]);
  for (;;) {
    let melhor = CORTE, par: [number, number] | null = null;
    for (let a = 0; a < grupos.length; a++)
      for (let b = a + 1; b < grupos.length; b++) {
        const l = ligacao(v, grupos[a]!, grupos[b]!);
        if (l >= melhor) [melhor, par] = [l + 1e-9, [a, b]];
      }
    if (!par) return grupos;
    const [a, b] = par;
    grupos = grupos.filter((_, i) => i !== a && i !== b).concat([[...grupos[a]!, ...grupos[b]!]]);
  }
}

function maisCitados(pre: Preparada[], tipos: string[], ap: Apelidos): string[] {
  const conta = new Map<string, number>();
  for (const p of pre) for (const [id, f] of p.entidades) if (f >= 0.5 && tipos.includes(ap.itens.get(id)!.tipo)) conta.set(id, (conta.get(id) ?? 0) + f);
  return [...conta].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

function descrever(lista: Indicacao[], m: Matriz, g: number[], alvo: Alvo, ap: Apelidos): GrupoProposto {
  const itens = g.map((i) => lista[i]!);
  const pre = g.map((i) => m.pre[i]!);
  const nomeDe = (id: string) => ap.itens.get(id)!.nome;
  const citam = (id: string, certeza = 0.5) => pre.filter((p) => (p.entidades.get(id) ?? 0) >= certeza).length;

  // O representante é o texto mais parecido com os outros; entre iguais, o de tamanho mais legível.
  const centro = [...g].sort((a, b) => {
    const s = (i: number) => g.reduce((t, j) => t + (i === j ? 0 : m.v[i]![j]!), 0) / Math.max(1, g.length - 1) - Math.abs(Math.min(60, lista[i]!.texto.length) - 32) / 160 - (PESSOAL.test(lista[i]!.texto) ? 0.3 : 0);
    return s(b) - s(a);
  })[0]!;
  let nome = maiuscula(semGrito(tirarPonta(lista[centro]!.texto)));

  if (alvo === 'dupla') {
    const dois = maisCitados(pre, ['personagem', 'npc'], ap).filter((id) => citam(id) >= g.length / 2).slice(0, 2);
    if (dois.length === 2) nome = dois.map(nomeDe).join(' e ');
  } else if (alvo !== 'momento') {
    const tipos = alvo === 'figura' ? ['personagem', 'npc'] : [alvo];
    const [id] = maisCitados(pre, tipos, ap);
    const [jog] = alvo === 'personagem' || alvo === 'figura' ? maisCitados(pre, ['jogador'], ap) : [];
    const melhor = id ?? jog;
    if (melhor && citam(melhor) >= g.length / 2) nome = nomeDe(melhor);
  }

  const campanhas = new Map<string, number>();
  for (const i of itens) if (i.campanhaId && ap.itens.has(i.campanhaId)) campanhas.set(i.campanhaId, (campanhas.get(i.campanhaId) ?? 0) + 1);
  const campanha = [...campanhas].sort((a, b) => b[1] - a[1])[0]?.[0];
  // Outro jeito de escrever o nome ("Olavo e Nix", "Estrad") não descreve a carta.
  const palavras = (t: string) => normal(t).split(' ').sort().join(' ');
  const longo = itens.map((i) => i.texto).filter((t) => (alvo === 'momento' || !ehNome(t)) && palavras(t) !== palavras(nome)).sort((a, b) => b.length - a.length)[0];

  let elo = 1;
  for (const a of g) if (g.length > 1) elo = Math.min(elo, Math.max(...g.filter((b) => b !== a).map((b) => m.v[a]![b]!)));
  const notas: string[] = [];
  if (g.length > 1) {
    const comum = maisCitados(pre, ['personagem', 'npc', 'jogador', ...(alvo === 'campanha' ? ['campanha'] : [])], ap).filter((id) => citam(id, alvo === 'momento' ? 0.8 : 0.55) === g.length);
    const palavras = [...pre[0]!.palavras.keys()].filter((p) => pre.every((x) => [...x.palavras.keys()].some((q) => q.startsWith(p.slice(0, 5)))));
    if (comum.length) notas.push(`Todas citam ${comum.slice(0, 2).map(nomeDe).join(' e ')}.`);
    else if (palavras.length) notas.push(`Todas falam em ${palavras.slice(0, 2).map((p) => escritaOriginal(p, itens)).join(' e ')}.`);
    else notas.push('Os textos se parecem, mas não há uma palavra em todos.');
    if (campanhas.size > 1) notas.push('Há campanhas diferentes marcadas.');
  }
  return {
    nome: nome.slice(0, 80), membros: itens.map((i) => i.id),
    detalhe: longo ? maiuscula(semGrito(longo.trim())).slice(0, 240) : undefined,
    origem: campanha && alvo !== 'campanha' ? nomeDe(campanha) : undefined,
    confianca: g.length === 1 || elo >= 0.62 ? 'alta' : elo >= 0.47 ? 'media' : 'baixa',
    nota: notas.join(' ') || undefined,
  };
}
/** A palavra como alguém a escreveu, com acento. */
function escritaOriginal(p: string, itens: Indicacao[]): string {
  const achatar = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/([a-z])\1+/g, '$1');
  for (const i of itens) for (const t of `${i.texto} ${i.motivo ?? ''}`.split(/[^\p{L}\p{N}]+/u)) if (achatar(t) === p) return `"${t.toLowerCase()}"`;
  return `"${p}"`;
}

function propor(lista: Indicacao[], alvo: Alvo, ap: Apelidos): GrupoProposto[] {
  const m = medir(lista, alvo, ap);
  const grupos = agrupar(m.v, lista.map((_, i) => i).filter((i) => !m.pre[i]!.oca)).sort((a, b) => b.length - a.length);
  const saida = grupos.map((g) => descrever(lista, m, g, alvo, ap));
  grupos.forEach((g, a) => {
    let perto = -1, quanto = DUVIDA;
    grupos.forEach((h, b) => {
      const l = a === b ? 0 : ligacao(m.v, g, h);
      if (l >= quanto) [quanto, perto] = [l, b];
    });
    if (perto < 0) return;
    const s = saida[a]!;
    s.nota = [s.nota, `Pode ser a mesma coisa que "${saida[perto]!.nome}".`].filter(Boolean).join(' ');
    if (s.confianca === 'alta') s.confianca = 'media';
  });
  return saida;
}

export function proporLocal({ arcanos, indicacoes, elenco }: Entrada): Proposta {
  const ap = montarApelidos(elenco);
  return {
    arcanos: Object.fromEntries(
      arcanos.flatMap((a) => {
        const lista = indicacoes.filter((i) => i.arcanoId === a.id);
        return lista.length ? [[a.id, propor(lista, a.alvo, ap)]] : [];
      }),
    ),
  };
}

export const lerLocal = (e: Entrada, id: string, agora: number): Leitura =>
  conferir(proporLocal(e), e.indicacoes, { id, fonte: 'local', em: agora });

/** Grupo mais parecido para uma indicação solta, com o quanto parece. */
export function sugerir(ind: Indicacao, a: LeituraArcano | undefined, mapa: Map<string, Indicacao>, e: Entrada): { grupo: GrupoOraculo; valor: number } | null {
  const alvo = e.arcanos.find((x) => x.id === a?.arcanoId)?.alvo ?? 'momento';
  if (!a) return null;
  const lista = [ind, ...a.grupos.flatMap((g) => g.membros).flatMap((m) => (m !== ind.id ? (mapa.get(m) ?? []) : []))];
  const { v } = medir(lista, alvo, montarApelidos(e.elenco));
  const onde = new Map(lista.map((i, k) => [i.id, k]));
  let melhor: { grupo: GrupoOraculo; valor: number } | null = null;
  for (const grupo of a.grupos) {
    const ks = grupo.membros.flatMap((m) => onde.get(m) ?? []).filter((k) => k > 0);
    const valor = ks.length ? ligacao(v, [0], ks) : 0;
    if (valor > (melhor?.valor ?? 0)) melhor = { grupo, valor };
  }
  return melhor && melhor.valor >= DUVIDA ? melhor : null;
}

/** Agrupa só `novas`: primeiro nos grupos que o mestre já arrumou, depois entre elas. */
export function encaixarLocal(l: Leitura, e: Entrada, novas: Indicacao[]): Leitura {
  const mapa = new Map(e.indicacoes.map((i) => [i.id, i]));
  const ap = montarApelidos(e.elenco);
  const proposta: Proposta = { arcanos: {} };
  for (const a of e.arcanos) {
    const minhas = novas.filter((i) => i.arcanoId === a.id);
    const saida: GrupoProposto[] = [];
    const soltas: Indicacao[] = [];
    for (const i of minhas) {
      const s = sugerir(i, l.arcanos[a.id], mapa, e);
      if (s && s.valor >= CORTE) {
        const ja = saida.find((g) => g.existente === s.grupo.id);
        if (ja) ja.membros.push(i.id);
        else saida.push({ ...s.grupo, existente: s.grupo.id, membros: [i.id] });
      } else soltas.push(i);
    }
    if (soltas.length) saida.push(...propor(soltas, a.alvo, ap));
    if (saida.length) proposta.arcanos[a.id] = saida;
  }
  return encaixar(l, proposta, novas, e.indicacoes);
}

/** Indicado que já conta a mesma coisa que o grupo, para a promoção não duplicar cartas. */
export function indicadoParecido(grupo: GrupoOraculo, indicados: Indicado[], mapa: Map<string, Indicacao>, alvo: Alvo, elenco: Entrada['elenco']): Indicado | null {
  const membros = grupo.membros.flatMap((m) => mapa.get(m) ?? []);
  const base = { arcanoId: '', jogadorId: '', em: 0 };
  const comoIndicacao = indicados.map((i): Indicacao => ({
    ...base, id: i.id, texto: i.nome, motivo: i.detalhe, campanhaId: elenco.find((e) => e.tipo === 'campanha' && e.nome === i.origem)?.id,
  }));
  const { v } = medir([{ ...base, id: grupo.id, texto: grupo.nome }, ...membros, ...comoIndicacao], alvo, montarApelidos(elenco));
  const doGrupo = [0, ...membros.map((_, k) => k + 1)];
  let melhor: Indicado | null = null, quanto = CORTE;
  indicados.forEach((i, k) => {
    // Basta um texto do grupo bater em cheio: os outros já foram ligados a ele.
    const valor = Math.max(...doGrupo.map((g) => v[g]![doGrupo.length + k]!));
    if (valor >= quanto) [melhor, quanto] = [i, valor];
  });
  return melhor;
}
