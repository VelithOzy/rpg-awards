/** Os três arquivos. `comNomes` decide se dá para saber quem indicou. */
import { type Candidato, contaDoResultado, type Fala, type Relatorio } from './montar';

const data = (em: number) => new Date(em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
/** Texto livre dentro de Markdown: uma linha só, sem virar título, lista, link ou HTML. */
const md = (t = '') => t.replace(/\s+/g, ' ').trim().replace(/[\\`*_[\]<>#|~]/g, '\\$&').replace(/^([-+]|\d+[.)])/, '\\$1');

export function emMarkdown(r: Relatorio, comNomes: boolean): string {
  const l: string[] = [`# ${md(r.titulo)}`, '', `Relatório de ${data(r.em)}.`, ''];
  const fala = (f: Fala) => `"${md(f.texto)}"${f.quem ? ` (${md(f.quem)})` : ''}${f.motivo ? `: ${md(f.motivo)}` : ''}${comNomes ? `, por ${md(f.autor)}` : ''}`;
  l.push(`${plural(r.indicacoes, 'indicação', 'indicações')} de ${plural(r.comIndicacao, 'pessoa', 'pessoas')}, entre ${data(r.de)} e ${data(r.ate)}.${r.leitura ? ` Viraram ${plural(r.candidatos, 'candidato', 'candidatos')}.` : ''}`, '');
  if (r.leitura?.resumo) l.push(md(r.leitura.resumo), '');
  if (r.resultados?.length) {
    l.push('## Vencedores', '', 'A primeira escolha de cada pessoa vale 1 ponto e a segunda vale 0,5.', '');
    for (const v of r.resultados) l.push(`- **${md(v.titulo)}**: ${v.vencedores.map((x) => md(x.nome) + (x.origem ? ` (${md(x.origem)})` : '')).join('; ')}. ${md(contaDoResultado(v))}`);
    if (r.guardadas.length) l.push('', `Sem revelar na cerimônia: ${r.guardadas.map(md).join(', ')}.`);
    l.push('');
  }
  if (comNomes) {
    l.push('## Participação', '', '| Pessoa | Indicações | Categorias |', '| --- | ---: | ---: |');
    for (const p of r.participacao) l.push(`| ${md(p.nome)} | ${p.indicacoes} | ${p.categorias} |`);
    l.push('');
  }
  if (r.frases.length) l.push('## Frases do ano', '', ...r.frases.flatMap((f) => [`> ${md(f.texto)}`, `> (${[f.sobre && `sobre ${md(f.sobre)}`, md(f.categoria), comNomes && md(f.autor)].filter(Boolean).join(', ')})`, '']));
  for (const c of r.categorias) {
    l.push(`## ${c.romano}. ${md(c.titulo)}`, '', md(c.pergunta), '');
    for (const g of c.ranking) {
      l.push(`${g.posicao}. **${md(g.nome)}**, ${plural(g.pessoas, 'pessoa', 'pessoas')}${comNomes ? ` (${g.autores.map(md).join(', ')})` : ''}`);
      if (g.falas.length > 1 || g.falas[0]!.motivo) for (const f of g.falas) l.push(`   - ${fala(f)}`);
      if (g.falas.length > 1 && g.nota) l.push(`   - Por que juntou: ${md(g.nota)}`);
    }
    if (c.aConferir.length) l.push('', r.leitura ? 'A conferir:' : 'Ainda sem agrupar:', '', ...c.aConferir.map((f) => `- ${fala(f)}`));
    l.push('');
  }
  return `${l.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Dados crus para guardar ou levar a outro programa. */
export function emJson(r: Relatorio, comNomes: boolean): string {
  const fala = ({ autor, em, ...f }: Fala) => ({ ...f, em: new Date(em).toISOString(), ...(comNomes && { autor }) });
  const cand = ({ autores, falas, ...c }: Candidato) => ({ ...c, falas: falas.map(fala), ...(comNomes && { autores }) });
  const { participacao, frases, categorias, resultados, em, de, ate, leitura, ...resto } = r;
  const iso = (t: number) => new Date(t).toISOString();
  return JSON.stringify({
    ...resto, em: iso(em), de: iso(de), ate: iso(ate), leitura: leitura && { ...leitura, em: iso(leitura.em) },
    ...(comNomes && { participacao: participacao.map(({ sigilo: _, ...p }) => p) }),
    frases: frases.map(({ autor, ...f }) => ({ ...f, ...(comNomes && { autor }) })),
    resultados: resultados?.map(({ tintas: _, ...v }) => v) ?? null,
    categorias: categorias.map(({ tintas: _, ranking, aConferir, ...c }) => ({ ...c, ranking: ranking.map(cand), aConferir: aConferir.map(fala) })),
  }, null, 2);
}

/**
 * Uma célula que uma planilha nunca executa. Excel, LibreOffice e Google Planilhas leem = + - @ (também nas formas de
 * largura inteira e depois de espaço ou caractere invisível) como fórmula, e um jogador escreve o que quiser.
 */
export function celula(v: string | number): string {
  if (typeof v === 'number') return String(v);
  // eslint-disable-next-line no-control-regex
  const t = v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '');
  const seguro = /^[\s\u200b-\u200f\u2060\ufeff"']*[=+\-@|%\uff1d\uff0b\uff0d\uff20\u2212]/.test(t) || /^[\t\n]/.test(t) ? `'${t}` : t;
  return `"${seguro.replace(/"/g, '""')}"`;
}
/** Uma linha por indicação. Ponto e vírgula e BOM: abre certo no Excel em português. */
export function emCsv(r: Relatorio, comNomes: boolean): string {
  const topo = ['Número', 'Categoria', 'Posição', 'Candidato', 'Pessoas', 'Indicação', 'Quem', 'Motivo', 'Data', 'Situação', 'Virou a carta', ...(comNomes ? ['Indicado por'] : [])];
  const linha = (c: Relatorio['categorias'][number], f: Fala, g?: Candidato) => [
    c.numero, c.titulo, g?.posicao ?? '', g?.nome ?? '', g?.pessoas ?? '', f.texto, f.quem ?? '', f.motivo ?? '', new Date(f.em).toLocaleDateString('pt-BR'),
    g ? (g.falas.length > 1 ? 'Agrupada' : 'Única') : r.leitura ? 'A conferir' : 'Sem agrupar', g?.carta ?? '', ...(comNomes ? [f.autor] : []),
  ];
  const linhas = r.categorias.flatMap((c) => [...c.ranking.flatMap((g) => g.falas.map((f) => linha(c, f, g))), ...c.aConferir.map((f) => linha(c, f))]);
  return `\ufeff${[topo, ...linhas].map((l) => l.map(celula).join(';')).join('\r\n')}\r\n`;
}
