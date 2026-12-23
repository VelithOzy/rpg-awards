/** Quão parecidas são duas indicações. Tudo local, sem rede e sem IA. */
import type { Alvo, Indicacao, ItemElenco, TipoElenco } from '@/nucleo/tipos';

/** Sem acento, sem pontuação, letras repetidas viram uma: "Biscoitoooo" e "Grommo" caem no lugar. */
export const normal = (t: string) =>
  t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/([a-z])\1+/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim();

const VAZIAS = new Set(
  normal(
    `a o as os um uma uns umas de do da dos das em no na nos nas por pelo pela pelos pelas para pra pro pras pros com sem sob sobre e ou mas que se
    eu tu ele ela eles elas me mim meu minha meus minhas seu sua seus suas nosso nossa dele dela gente voce voces mesmo mesma
    ser era eram foi foram sendo ter tem tinha tinham estar estava estao ta ja nao sim so ate ao aos como quando quem qual onde porque pq
    isso isto esse essa este esta aquilo aquele aquela aqueles aquelas la aqui ai vez vezes muito mais menos bem tudo todo toda todos todas
    cena momento parte coisa hora dia sessao mesa personagem jogador campanha rpg vs x contra proprio propria depois antes sempre nunca
    acho licenca duvida digo favor faria novo fazendo fazer fez ficar ficando ficou dar dando deu lugar meio qualquer escrevo`,
  ).split(' '),
);
/** Tratamento não identifica ninguém sozinho. */
const TITULOS = new Set(normal('dona seu senhor senhora doutor doutora dr dra sor rei rainha irma irmao mestre velho ultimos').split(' '));

const miolo = (t: string) => normal(t).split(' ').filter((p) => p && !VAZIAS.has(p) && (p.length > 2 || /\d/.test(p)));

/** Distância de edição até 1, sem montar matriz. */
function quaseIgual(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
/** 1 igual, 0,85 erro de digitação ou mesma raiz ("casamento" e "casório" não; "raspou" e "raspado" sim). */
function parPalavra(a: string, b: string): number {
  if (a === b) return 1;
  const [menor, maior] = a.length < b.length ? [a, b] : [b, a];
  if (menor.length >= 5 && quaseIgual(a, b)) return 0.85;
  if (menor.length < 4) return 0;
  let igual = 0;
  while (igual < menor.length && a[igual] === b[igual]) igual++;
  if (igual >= 4 && igual >= maior.length * 0.55 && menor.length - igual <= 3) return 0.85;
  return 0;
}

// ---------- apelidos do Elenco ----------

export interface Apelidos {
  /** Palavra ou nome inteiro (normalizado) para item e força (1 pelo nome, 0,6 pela descrição). */
  porPalavra: Map<string, { id: string; forca: number }>;
  nomes: { chave: string; id: string }[];
  itens: Map<string, ItemElenco>;
}
export function montarApelidos(elenco: ItemElenco[]): Apelidos {
  const donos = new Map<string, Map<string, number>>();
  const por = (palavra: string, id: string, forca: number) => {
    const d = donos.get(palavra) ?? new Map<string, number>();
    d.set(id, Math.max(d.get(id) ?? 0, forca));
    donos.set(palavra, d);
  };
  for (const e of elenco) {
    for (const p of miolo(e.nome)) if (p.length > 2 && !TITULOS.has(p)) por(p, e.id, 1);
    // Personagem e NPC também são chamados pelo que são: "a enfermeira", "o coveiro".
    if (e.tipo === 'personagem' || e.tipo === 'npc') for (const p of miolo(e.detalhe ?? '')) if (p.length > 4) por(p, e.id, 0.6);
  }
  const porPalavra: Apelidos['porPalavra'] = new Map();
  for (const [palavra, d] of donos) {
    // Pelo nome vence pela descrição; dois donos do mesmo peso, ninguém.
    const forte = Math.max(...d.values());
    const quem = [...d].filter(([, f]) => f === forte);
    if (quem.length === 1) porPalavra.set(palavra, { id: quem[0]![0], forca: forte });
  }
  const nomes = elenco.map((e) => ({ chave: normal(e.nome), id: e.id })).filter((n) => n.chave.length > 2).sort((a, b) => b.chave.length - a.chave.length);
  return { porPalavra, nomes, itens: new Map(elenco.map((e) => [e.id, e])) };
}

// ---------- indicação preparada ----------

export interface Preparada {
  id: string;
  campanhaId?: string;
  /** Palavra para peso: texto 1, quem e motivo menos. */
  palavras: Map<string, number>;
  /** Item do Elenco para certeza. */
  entidades: Map<string, number>;
  trigramas: Set<string>;
  /** Não diz nada: "asdfgh". */
  oca: boolean;
}

/** Palavras escritas como nome próprio: com maiúscula no meio da frase, porque no começo dela não quer dizer nada. */
const comoNome = (t: string) => new Set(t.split(/[.!?:;"“”()\n]+/).flatMap((f) => f.trim().split(/[^\p{L}\p{N}]+/u).slice(1)).filter((p) => /^\p{Lu}\p{Ll}/u.test(p)).flatMap(miolo));

const TECLADO = ['qwertyuiop', 'asdfghjklc', 'zxcvbnm'];
const esmurrada = (p: string) => p.length >= 4 && TECLADO.some((f) => f.includes(p) || [...f].reverse().join('').includes(p));

export function preparar(i: Indicacao, ap: Apelidos): Preparada {
  const palavras = new Map<string, number>();
  const somar = (t: string | undefined, peso: number) => {
    for (const p of t ? miolo(t) : []) if (!esmurrada(p)) palavras.set(p, Math.max(palavras.get(p) ?? 0, peso));
  };
  somar(i.texto, 1);
  const doTexto = palavras.size;
  somar(i.quem, 0.4);
  // Texto que não diz nada sozinho ("eu") se apoia no motivo.
  somar(i.motivo, doTexto ? 0.3 : 0.9);

  const entidades = new Map<string, number>();
  const citar = (id: string, f: number) => entidades.set(id, Math.max(entidades.get(id) ?? 0, f));
  for (const id of Object.keys(i.elencoIds ?? {})) if (ap.itens.has(id)) citar(id, 1);
  const corrido = ` ${normal(i.texto)} `;
  for (const n of ap.nomes) if (corrido.includes(` ${n.chave} `)) citar(n.id, 1);
  // "tomar" está a uma letra de "Tomás", e "cortina" de "Corvina": só vale se foi escrita como nome ou se bate mais de uma palavra dele.
  const proprios = new Set([...comoNome(`${i.texto}. ${i.motivo ?? ''}`), ...miolo(i.quem ?? '')]);
  const quase = new Map<string, number>();
  for (const [p, peso] of palavras) {
    if (peso < 0.4) continue;
    const direto = ap.porPalavra.get(p);
    if (direto) citar(direto.id, direto.forca * (peso === 1 ? 0.95 : 0.5));
    else if (p.length >= 5) for (const [a, d] of ap.porPalavra) {
      if (d.forca < 1 || a.length < 5 || !quaseIgual(a, p)) continue;
      quase.set(d.id, (quase.get(d.id) ?? 0) + (proprios.has(p) ? 2 : 1));
    }
  }
  for (const [id, n] of quase) if (n > 1) citar(id, 0.8);
  const cola = ` ${miolo(i.texto).join(' ')} `;
  const trigramas = new Set<string>();
  for (let k = 0; k + 3 <= cola.length; k++) trigramas.add(cola.slice(k, k + 3));
  return { id: i.id, campanhaId: i.campanhaId, palavras, entidades, trigramas, oca: !palavras.size && !entidades.size };
}

/** Quanto cada palavra distingue, dentro da categoria. Palavra de uma só indicação pesa 1. */
export function pesos(lista: Preparada[]): (p: string) => number {
  const conta = new Map<string, number>();
  for (const x of lista) for (const p of x.palavras.keys()) conta.set(p, (conta.get(p) ?? 0) + 1);
  const n = Math.max(4, lista.length);
  return (p) => 0.35 + 0.65 * (1 - Math.log(conta.get(p) ?? 1) / Math.log(n * 1.6));
}

const TIPOS_DO_ALVO: Record<Alvo, TipoElenco[]> = {
  personagem: ['personagem', 'jogador'], npc: ['npc'], figura: ['personagem', 'npc', 'jogador'], dupla: ['personagem', 'npc'], jogador: ['jogador'], campanha: ['campanha'], momento: [],
};

export interface Comparacao { valor: number; motivo: 'mesmo nome' | 'mesma dupla' | 'mesmas palavras' | 'nada' }

export function comparar(a: Preparada, b: Preparada, alvo: Alvo, ap: Apelidos, peso: (p: string) => number): Comparacao {
  if (a.oca || b.oca) return { valor: 0, motivo: 'nada' };
  const tipos = TIPOS_DO_ALVO[alvo];
  const doAlvo = (x: Preparada) => [...x.entidades].filter(([id, f]) => f >= 0.5 && tipos.includes(ap.itens.get(id)!.tipo));
  const outraCampanha = Boolean(a.campanhaId && b.campanhaId && a.campanhaId !== b.campanhaId);

  if (tipos.length) {
    const ea = doAlvo(a), eb = doAlvo(b);
    if (ea.length && eb.length) {
      const comuns = ea.filter(([id]) => eb.some(([x]) => x === id));
      if (alvo === 'dupla') {
        if (ea.length >= 2 && eb.length >= 2) return comuns.length >= 2 ? { valor: 0.95, motivo: 'mesma dupla' } : { valor: 0.05, motivo: 'nada' };
      } else if (alvo === 'personagem' || alvo === 'figura') {
        // "Bia como Brisa" cita jogadora e personagem; quem manda é o personagem.
        const so = (l: [string, number][]) => l.filter(([id]) => ap.itens.get(id)!.tipo !== 'jogador').map(([id]) => id);
        const pa = so(ea), pb = so(eb);
        if (pa.length && pb.length) return pa.some((id) => pb.includes(id)) ? { valor: 0.95, motivo: 'mesmo nome' } : { valor: 0.03, motivo: 'nada' };
        const joga = (p: string[], l: [string, number][]) => p.some((id) => l.some(([j]) => normal(ap.itens.get(j)!.nome) === normal(ap.itens.get(id)!.jogador ?? '-')));
        if (comuns.length && !pa.length && !pb.length) return { valor: 0.95, motivo: 'mesmo nome' };
        // Jogador de um lado, o personagem dele do outro: pode ser, mas é o mestre quem diz.
        if (joga(pa, eb) || joga(pb, ea)) return { valor: 0.3, motivo: 'nada' };
        return { valor: 0.05, motivo: 'nada' };
      } else {
        return comuns.length ? { valor: Math.min(0.97, 0.75 + 0.2 * Math.min(...comuns.map(([, f]) => f))), motivo: 'mesmo nome' } : { valor: 0.04, motivo: 'nada' };
      }
    }
  }

  // Palavras em comum, pesadas pelo quanto distinguem.
  let comum = 0, ta = 0, tb = 0;
  for (const [p, w] of a.palavras) {
    const v = w * peso(p);
    ta += v;
    let melhor = 0;
    for (const [q, u] of b.palavras) melhor = Math.max(melhor, parPalavra(p, q) * Math.min(1, u / w));
    comum += v * melhor;
  }
  for (const [q, u] of b.palavras) tb += u * peso(q);
  const menor = Math.min(ta, tb) || 1;
  // Contido no outro vale quase tanto quanto igual: "casamento" e "o casamento da Corvina".
  const contido = Math.min(1, comum / menor);
  const jaccard = comum / Math.max(0.01, ta + tb - comum);
  let inter = 0;
  for (const t of a.trigramas) if (b.trigramas.has(t)) inter++;
  const dice = (2 * inter) / Math.max(1, a.trigramas.size + b.trigramas.size);
  let valor = 0.5 * contido + 0.25 * Math.min(1, jaccard * 1.6) + 0.25 * dice;

  // Numa cena, citar os mesmos personagens ajuda, mas não prova.
  if (!tipos.length) {
    const ids = [...a.entidades].filter(([id, f]) => f >= 0.5 && b.entidades.has(id) && ap.itens.get(id)!.tipo !== 'campanha');
    if (ids.length) valor += 0.07 * Math.min(2, ids.length);
  }
  if (outraCampanha) valor *= 0.25;
  else if (a.campanhaId && a.campanhaId === b.campanhaId) valor += 0.04;
  return { valor: Math.min(0.94, valor), motivo: 'mesmas palavras' };
}

/** Semelhança solta entre dois nomes, para achar indicado repetido. */
export function parecidos(a: string, b: string): number {
  const pa = miolo(a), pb = miolo(b);
  if (!pa.length || !pb.length) return normal(a) === normal(b) ? 1 : 0;
  const [m, M] = pa.length <= pb.length ? [pa, pb] : [pb, pa];
  return m.reduce((s, p) => s + Math.max(...M.map((q) => parPalavra(p, q))), 0) / ((m.length + M.length) / 2);
}
