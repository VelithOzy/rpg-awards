/** Copiar o pedido, levar a qualquer IA e colar a resposta de volta. */
import { z } from 'zod';
import type { Entrada, Leitura, Proposta } from './modelo';
import { montarPedido, type Pedido, traduzir } from './pedido';

const CHAVE = 'rpga:oraculo:pedidos';
type Guardado = Pick<Pedido, 'codigo' | 'apelidos' | 'grupos' | 'total'>;

/** Os últimos pedidos ficam neste navegador: a resposta pode voltar horas depois, com a aba recarregada. Só ids, sem texto. */
function lerGuardados(): Guardado[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return Array.isArray(v) ? (v as Guardado[]) : [];
  } catch {
    return [];
  }
}

const EXEMPLO = {
  pedido: '', resumo: 'Um ano de galinhas e tragédias.',
  categorias: [{ categoria: 'louco', grupos: [{ existente: null, nome: 'Quarenta galinhas no convés', detalhe: 'A guarda fugiu das galinhas, e a mesa também.', origem: 'A Coroa de Sal', membros: ['i1', 'i4'], confianca: 'alta', nota: 'As duas contam a fuga das galinhas.' }] }],
};

export function gerarTexto(e: Entrada, leitura?: Leitura): { texto: string; pedido: Pedido } {
  const pedido = montarPedido(e, leitura);
  try {
    localStorage.setItem(CHAVE, JSON.stringify([{ codigo: pedido.codigo, apelidos: pedido.apelidos, grupos: pedido.grupos, total: pedido.total }, ...lerGuardados()].slice(0, 5)));
  } catch {
    /* sem espaço: vale enquanto a aba estiver aberta, ver `lerResposta` */
  }
  const texto = `${pedido.sistema}

Formato da resposta
Responda só com um JSON válido, sem texto antes nem depois, neste formato. confianca é "alta", "media" ou "baixa". Repita o código do pedido em "pedido".
${JSON.stringify({ ...EXEMPLO, pedido: pedido.codigo }, null, 1)}

São ${pedido.total} indicações, de i1 a i${pedido.total}. Antes de responder, confira que cada uma aparece exatamente uma vez.

${pedido.dados}`;
  return { texto, pedido };
}

export class ErroDeResposta extends Error {}

const texto = z.union([z.string(), z.number()]).transform(String);
const talvez = texto.nullish().transform((v) => v || null);
/** Bem mais frouxo que o esquema do Claude: aqui ninguém garantiu o formato. */
const Frouxa = z.object({
  pedido: talvez,
  resumo: talvez,
  categorias: z.array(
    z.object({
      categoria: texto,
      grupos: z.array(
        z.object({
          existente: talvez, nome: texto, detalhe: talvez, origem: talvez, nota: talvez,
          membros: z.array(texto),
          confianca: z.string().nullish().transform((v) => (/alt/i.test(v ?? '') ? 'alta' : /baix/i.test(v ?? '') ? 'baixa' : 'media') as 'alta' | 'media' | 'baixa'),
        }),
      ),
    }),
  ).min(1),
});

/** Todo objeto JSON completo no texto, do maior para o menor. */
function objetosEm(t: string): string[] {
  const saida: string[] = [];
  for (let i = t.indexOf('{'); i >= 0; i = t.indexOf('{', i + 1)) {
    let fundo = 0, aspas = false, k = i;
    for (; k < t.length; k++) {
      const c = t[k];
      if (aspas) {
        if (c === '\\') k++;
        else if (c === '"') aspas = false;
      } else if (c === '"') aspas = true;
      else if (c === '{') fundo++;
      else if (c === '}' && --fundo === 0) break;
    }
    if (fundo === 0 && k < t.length) {
      saida.push(t.slice(i, k + 1));
      i = k;
    }
  }
  return saida.sort((a, b) => b.length - a.length);
}
function abrir(t: string): unknown {
  for (const f of [(x: string) => x, (x: string) => x.replace(/,(\s*[}\]])/g, '$1')])
    try {
      return JSON.parse(f(t));
    } catch {
      /* tenta a próxima arrumação */
    }
  return undefined;
}

export interface RespostaLida { proposta: Proposta; pedido: Guardado; aviso?: string }

/** Aceita cercas de código, conversa em volta e vírgula sobrando. O que não dá para entender vira erro que diz o que fazer. */
export function lerResposta(colado: string, e: Pick<Entrada, 'arcanos'>, leitura?: Leitura, naMao?: Guardado): RespostaLida {
  if (!colado.trim()) throw new ErroDeResposta('Cole a resposta da IA antes de ler.');
  // Aspas curvas só atrapalham quando estão no lugar das retas; dentro de um texto são legítimas.
  const candidatos = [...objetosEm(colado), ...objetosEm(colado.replace(/[“”]/g, '"'))];
  if (!candidatos.length)
    throw new ErroDeResposta(
      colado.includes('{') ? 'A resposta parece cortada no meio. Peça para a IA continuar ou responder de novo, e cole o JSON inteiro.' : 'Não achei um JSON nesse texto. Copie a resposta inteira da IA, incluindo as chaves { }.',
    );
  let lida: z.infer<typeof Frouxa> | null = null;
  let onde = '';
  for (const c of candidatos) {
    const v = abrir(c);
    if (v === undefined) continue;
    const r = Frouxa.safeParse(v);
    if (r.success) {
      lida = r.data;
      break;
    }
    onde ||= r.error.issues[0]?.path.join('.') ?? '';
  }
  if (!lida)
    throw new ErroDeResposta(onde ? `O JSON não veio no formato pedido (problema em "${onde}"). Peça para a IA seguir o formato do pedido e cole de novo.` : 'O JSON tem um erro de escrita. Peça para a IA corrigir e responder de novo.');

  const guardados = [...(naMao ? [naMao] : []), ...lerGuardados()];
  const certo = guardados.find((g) => g.codigo === lida.pedido);
  if (lida.pedido && !certo) throw new ErroDeResposta('Essa resposta é de um pedido que este navegador não conhece. Copie o pedido de novo e use a resposta dele.');
  const pedido = certo ?? guardados[0];
  if (!pedido) throw new ErroDeResposta('Copie o pedido neste navegador antes de colar a resposta.');
  return {
    proposta: traduzir({ ...lida, resumo: lida.resumo ?? '' }, pedido, e, leitura),
    pedido,
    aviso: certo ? undefined : 'A resposta veio sem o código do pedido. Usei o último pedido copiado; confira se os grupos fazem sentido.',
  };
}
