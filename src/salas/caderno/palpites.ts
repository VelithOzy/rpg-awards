/** Adivinha a categoria pelo que a pessoa escreveu. Sem rede: palavras de mesa e nomes do Elenco. */
import type { Arcano, ItemElenco } from '@/nucleo/tipos';

const limpo = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const palavrasDe = (t: string) => limpo(t).split(/[^a-z0-9]+/).filter(Boolean);
/** Com maiúscula no meio da frase: no começo dela não quer dizer nada. */
const proprias = (t: string) => new Set(t.split(/[.!?:;\n]+/).flatMap((f) => f.trim().split(/[^\p{L}\p{N}]+/u).slice(1)).filter((p) => /^\p{Lu}/u.test(p)).flatMap(palavrasDe));

/** Começos de palavra. Peso 3 quando quase só aparece nessa categoria. */
const PISTAS: Record<string, [forte: string, fraca: string]> = {
  louco: ['doent doid maluc biruta surt lele pirad', 'estranh bizarr louc conversav falav'],
  mago: ['anime narut dattebay jutsu amizad discurs sasuke', 'grit pose corr perdo convenc'],
  sacerdotisa: ['shiki peid transcend', 'silenci intern climao constrang segred'],
  imperatriz: ['dent musa', 'rainh gat lind mulher'],
  imperador: ['vila vilao vilan', 'odi malvad cruel derrot trai plano'],
  hierofante: ['taverneir ferreir', 'npc querid adot ajud'],
  enamorados: ['ship casal beij namor casament romanc apaixon flert', 'amor junt casad ciume'],
  carro: ['combat luta batalh chefe boss duel iniciativ emboscad', 'dano rodad turno critic epic'],
  forca: ['carregou protagonist heroi heroin', 'salv sacrific segur'],
  eremita: ['flashback passad origem backstor traum', 'familia infanc historia lembranc memoria'],
  roda: ['absurd nocao surreal', 'meteu regra mestre galinh exager'],
  justica: ['vinganc vingar jurad curva odiad', 'cobr trai vend mata'],
  enforcado: ['mico micao vergonh ridicul', 'escorreg errad tropec caiu pose'],
  morte: ['morr morte morri mort faleceu enterr velori', 'caiu tropec tpk'],
  temperanca: ['atrapalh ajudand ajudou', 'atalh avis guia aliad piorou'],
  diabo: ['dark edgy sombri tragic', 'capa jaquet sofr trev chuva pret'],
  torre: ['merda desastr catastrof afund incend explod explos tpk', 'plano deu errad rapid minut assalt fog'],
  estrela: ['overpow apelao apelon apelad roubad quebrad desbalance', 'forte dano sozinh solou mata'],
  lua: ['tilt rage xing', 'raiv dado irrit desist saiu mesa'],
  sol: ['gala gostos tesud bonit colirio delici', 'sorris camis charm lind'],
  julgamento: ['dificil pressa tpk sufoc', 'combat luta batalh chefe quase sangr cura caiu'],
  mundo: ['campanh aventur', 'arco mund mesa sessoes'],
};

export interface Palpite {
  /** Ids de arcano, do mais provável ao menos, só os que têm alguma pista. */
  arcanos: string[];
  /** Quem do Elenco o texto cita. */
  citados: ItemElenco[];
}

/** Palavras de título que servem para qualquer categoria. */
const GENERICAS = new Set(['melhor', 'maior', 'premio', 'personagem', 'medalha', 'categoria']);

/** Pedaços de nome que não identificam ninguém. */
const COMUNS = new Set(['o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'e', 'em', 'no', 'na', 'seu', 'dona', 'dom', 'doutor', 'doutora', 'dr', 'dra', 'padre', 'irma', 'irmao', 'capitao', 'almirante', 'rei', 'rainha', 'sor', 'sir', 'mestre', 'ultimos', 'coroa']);

/** Acha no texto quem é do Elenco: pelo nome inteiro ou por um pedaço que só uma pessoa tem. */
export function acharCitados(texto: string, todos: ItemElenco[]): ItemElenco[] {
  // Ninguém indica grupo, e o nome dele costuma ser feito de palavra comum.
  const elenco = todos.filter((i) => i.tipo !== 'grupo');
  const palavras = palavrasDe(texto);
  if (!palavras.length) return [];
  const frase = ` ${palavras.join(' ')} `;
  const nomes = proprias(texto);
  const maiusculas = new Set((texto.match(/\p{Lu}[\p{L}\p{N}]*/gu) ?? []).flatMap(palavrasDe));
  const donos = new Map<string, Set<string>>();
  for (const i of elenco) for (const p of new Set(palavrasDe(i.nome))) {
    if (p.length >= 3 && !COMUNS.has(p)) (donos.get(p) ?? donos.set(p, new Set()).get(p)!).add(i.id);
  }
  const achados = elenco.flatMap((i) => {
    // "da Coroa de Sal" também é A Coroa de Sal.
    const partes = palavrasDe(i.nome).filter((p, n, t) => n || t.length === 1 || !/^[oa]s?$/.test(p));
    // Nome de uma palavra que a mesa pôs só conta com maiúscula: "vestido rosa" não é a Rosa.
    const inteiro = partes.length > 0 && (partes.length > 1 || !i.daMesa || maiusculas.has(partes[0]!)) && frase.includes(` ${partes.join(' ')} `);
    if (inteiro) return [{ i, onde: frase.indexOf(` ${partes.join(' ')} `), forca: partes.length + 1 }];
    // Campanha só pelo nome quase todo: "coroa" ou "santos" soltos querem dizer outra coisa.
    if (i.tipo === 'campanha') {
      const fortes = partes.filter((p) => p.length >= 3 && !COMUNS.has(p));
      return fortes.length > 1 && fortes.every((p) => palavras.includes(p)) ? [{ i, onde: frase.indexOf(` ${fortes[0]} `), forca: 2 }] : [];
    }
    // A mesa também indica "Guarda do pedágio", e "o guarda" pode ser qualquer um.
    const pedaco = partes.find((p) => palavras.includes(p) && donos.get(p)?.size === 1 && (!i.daMesa || nomes.has(p)));
    return pedaco ? [{ i, onde: frase.indexOf(` ${pedaco} `), forca: 1 }] : [];
  });
  return achados.sort((a, b) => a.onde - b.onde || b.forca - a.forca).slice(0, 5).map((x) => x.i);
}

export function palpitar(texto: string, arcanos: Arcano[], elenco: ItemElenco[]): Palpite {
  const palavras = palavrasDe(texto);
  const citados = acharCitados(texto, elenco);
  if (!palavras.length) return { arcanos: [], citados };
  const tipos = new Set(citados.map((c) => c.tipo));
  const pessoas = citados.filter((c) => c.tipo === 'personagem' || c.tipo === 'npc').length;
  const notas = arcanos.map((a) => {
    const [forte = '', fraca = ''] = PISTAS[a.id] ?? [];
    const bate = (lista: string) => lista.split(' ').filter((raiz) => raiz && palavras.some((p) => p.startsWith(raiz))).length;
    let nota = bate(forte) * 3 + bate(fraca);
    // O título e a piada da categoria também são pistas, inclusive os que o mestre mudou.
    const doTitulo = new Set(palavrasDe(`${a.titulo} ${a.subtitulo ?? ''}`).filter((p) => p.length > 4 && !GENERICAS.has(p)));
    nota += palavras.filter((p) => doTitulo.has(p)).length * 2;
    const antes = nota;
    if (a.alvo === 'jogador' && tipos.has('jogador')) nota += 1.6;
    if (a.alvo === 'campanha' && tipos.has('campanha')) nota += 2;
    if (a.alvo === 'dupla' && pessoas === 2) nota += 1.8;
    if (a.alvo === 'npc' && tipos.has('npc')) nota += antes ? 1 : 0.4;
    if (a.alvo === 'personagem' && tipos.has('personagem')) nota += antes ? 1 : 0.5;
    if (a.alvo === 'figura' && pessoas) nota += antes ? 0.8 : 0.3;
    // Frase comprida conta uma cena.
    if (a.alvo === 'momento' && palavras.length > 6) nota += antes ? 0.8 : 0.35;
    return { id: a.id, nota, n: a.lugar };
  });
  return { arcanos: notas.filter((x) => x.nota >= 0.4).sort((a, b) => b.nota - a.nota || a.n - b.n).map((x) => x.id), citados };
}
