/**
 * O Oráculo pelo Claude, direto do navegador do mestre. A chave é digitada na hora e vive só nesta aba:
 * nunca vai para localStorage, banco ou registro.
 */
import type Anthropic from '@anthropic-ai/sdk';
import { create } from 'zustand';
import type { Indicacao } from '@/nucleo/tipos';
import type { Entrada, Leitura, Proposta } from './modelo';
import { montarPedido, type Pedido, Resposta, traduzir } from './pedido';

export const MODELO = 'claude-opus-5-6';
/** US$ por milhão de tokens. */
const PRECO = { entrada: 4, saida: 20 };
/** Pensar conta no limite mesmo sem aparecer; folga para não cortar o JSON no meio. */
const MAX_TOKENS = 64_000;
/** Acima disto a resposta fica longa demais para uma chamada; vai em partes, por categoria. */
const POR_PARTE = 220;

/** Só em memória. Recarregar a página apaga. */
export const useChave = create<{ chave: string }>(() => ({ chave: '' }));

export class ErroDoClaude extends Error {
  constructor(mensagem: string, readonly tipo: 'chave' | 'limite' | 'recusa' | 'formato' | 'cortada' | 'rede' | 'cancelado' | 'outro') {
    super(mensagem);
  }
}

export interface Progresso { fase: 'lendo' | 'escrevendo'; feitas: number; total: number; parte: number; partes: number }
export interface Gasto { entrada: number; saida: number; dolares: number }
export interface Resultado {
  proposta: Proposta;
  /** Quem respondeu de verdade: numa recusa, o servidor pode ter passado a outro modelo. */
  modelo: string;
  gasto: Gasto;
  /** Uma parte falhou depois de outras terem dado certo. O que faltou fica a conferir. */
  falha?: ErroDoClaude;
}

function partir(e: Entrada): Entrada[] {
  const partes: Entrada[] = [];
  let atual: Indicacao[] = [];
  for (const a of e.arcanos) {
    const minhas = e.indicacoes.filter((i) => i.arcanoId === a.id);
    if (atual.length && atual.length + minhas.length > POR_PARTE) {
      partes.push({ ...e, indicacoes: atual });
      atual = [];
    }
    atual = atual.concat(minhas);
  }
  if (atual.length) partes.push({ ...e, indicacoes: atual });
  return partes;
}

const custo = (entrada: number, saida: number) => (entrada * PRECO.entrada + saida * PRECO.saida) / 1e6;

/** Conta de padaria antes de rodar: português dá uns 3 caracteres por token, e pensar varia. */
export function estimar(e: Entrada, leitura?: Leitura): { entrada: number; de: number; ate: number; partes: number } {
  const partes = partir(e);
  let entrada = 0;
  for (const p of partes) {
    const x = montarPedido(p, leitura);
    entrada += Math.round((x.sistema.length + x.dados.length) / 3) + 900;
  }
  const n = e.indicacoes.length;
  return { entrada, de: custo(entrada, n * 45 + 600), ate: custo(entrada, n * 190 + 6000), partes: partes.length };
}

export type Cliente = Pick<Anthropic, 'beta'>;
type Sdk = typeof import('@anthropic-ai/sdk');

export interface Opcoes {
  chave: string;
  sinal?: AbortSignal;
  aoProgredir?: (p: Progresso) => void;
  leitura?: Leitura;
  /** Testes. */
  cliente?: Cliente;
}

export async function lerComClaude(e: Entrada, op: Opcoes): Promise<Resultado> {
  const [sdk, { betaZodOutputFormat }] = await Promise.all([import('@anthropic-ai/sdk'), import('@anthropic-ai/sdk/helpers/beta/zod')]);
  const cliente = op.cliente ?? new sdk.default({ apiKey: op.chave.trim(), dangerouslyAllowBrowser: true });
  const formato = betaZodOutputFormat(Resposta);
  const partes = partir(e);
  const proposta: Proposta = { arcanos: {} };
  const gasto: Gasto = { entrada: 0, saida: 0, dolares: 0 };
  const resumos: string[] = [];
  const total = e.indicacoes.length;
  let modelo = MODELO, prontas = 0;

  for (const [k, parte] of partes.entries()) {
    const pedido = montarPedido(parte, op.leitura);
    const avisar = (fase: Progresso['fase'], n: number) =>
      op.aoProgredir?.({ fase, feitas: Math.min(total, prontas + n), total, parte: k + 1, partes: partes.length });
    try {
      avisar('lendo', 0);
      const r = await umaParte(cliente, formato, pedido, op.sinal, (n) => avisar(n ? 'escrevendo' : 'lendo', n));
      gasto.entrada += r.entrada;
      gasto.saida += r.saida;
      gasto.dolares = custo(gasto.entrada, gasto.saida);
      modelo = r.modelo;
      const p = traduzir(r.resposta, pedido, e, op.leitura);
      Object.assign(proposta.arcanos, p.arcanos);
      if (p.resumo) resumos.push(p.resumo);
      prontas += pedido.total;
    } catch (erro) {
      const falha = explicar(erro, sdk, op.sinal);
      // O que já foi pago e lido não se joga fora, a não ser que o mestre tenha cancelado.
      if (!prontas || falha.tipo === 'cancelado') throw falha;
      return { proposta: { ...proposta, resumo: resumos.join(' ') }, modelo, gasto, falha };
    }
  }
  return { proposta: { ...proposta, resumo: resumos.join(' ') }, modelo, gasto };
}

async function umaParte(
  cliente: Cliente,
  formato: ReturnType<typeof import('@anthropic-ai/sdk/helpers/beta/zod').betaZodOutputFormat<typeof Resposta>>,
  pedido: Pedido,
  sinal: AbortSignal | undefined,
  aoContar: (n: number) => void,
): Promise<{ resposta: Resposta; modelo: string; entrada: number; saida: number }> {
  const fluxo = cliente.beta.messages.stream(
    {
      model: MODELO,
      max_tokens: MAX_TOKENS,
      system: pedido.sistema,
      // Médio é o ponto de partida recomendado: agrupar pede leitura atenta, não raciocínio longo.
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: formato.schema } },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{ role: 'user', content: `Agrupe as ${pedido.total} indicações abaixo, de i1 a i${pedido.total}.\n\n${pedido.dados}` }],
    },
    { signal: sinal },
  );
  let texto = '';
  const vistos = new Set<string>();
  let olhado = 0;
  fluxo.on('text', (delta) => {
    texto += delta;
    // Volta um pouco: o id pode ter chegado partido entre dois pedaços.
    for (const m of texto.slice(Math.max(0, olhado - 12)).matchAll(/"(i\d+)"/g)) vistos.add(m[1]!);
    olhado = texto.length;
    aoContar(vistos.size);
  });
  const msg = await fluxo.finalMessage();

  switch (msg.stop_reason) {
    case 'end_turn':
      break;
    case 'refusal':
      throw new ErroDoClaude('Claude preferiu não responder a esse conjunto de textos. Tente uma categoria por vez para achar qual é, ou use o agrupamento local.', 'recusa');
    case 'max_tokens':
    case 'model_context_window_exceeded':
      throw new ErroDoClaude('A resposta ficou grande demais e veio cortada. Leia uma categoria por vez.', 'cortada');
    case 'schema_enforcement_failed':
      throw new ErroDoClaude('Claude respondeu fora do formato. Tentar de novo costuma resolver.', 'formato');
    default:
      throw new ErroDoClaude('A resposta parou antes do fim. Tente de novo.', 'outro');
  }
  // Depois de uma troca de modelo pode haver mais de um bloco de texto; vale o último.
  const ultimo = msg.content.filter((b) => b.type === 'text').at(-1);
  let cru: unknown;
  try {
    cru = JSON.parse(ultimo?.type === 'text' ? ultimo.text : '');
  } catch {
    throw new ErroDoClaude('A resposta chegou quebrada. Tente de novo.', 'formato');
  }
  const lida = Resposta.safeParse(cru);
  if (!lida.success) throw new ErroDoClaude('Claude respondeu fora do formato. Tentar de novo costuma resolver.', 'formato');
  const u = msg.usage;
  return {
    resposta: lida.data, modelo: msg.model,
    entrada: u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0), saida: u.output_tokens,
  };
}

/** Erro técnico vira o que houve e como resolver. Do mais específico ao mais geral. */
function explicar(erro: unknown, sdk: Sdk, sinal?: AbortSignal): ErroDoClaude {
  if (erro instanceof ErroDoClaude) return erro;
  const A = sdk.default;
  if (sinal?.aborted || erro instanceof A.APIUserAbortError) return new ErroDoClaude('Leitura cancelada.', 'cancelado');
  if (erro instanceof A.AuthenticationError) return new ErroDoClaude('A chave não foi aceita. Confira se copiou inteira, começando por sk-ant.', 'chave');
  if (erro instanceof A.PermissionDeniedError) return new ErroDoClaude('Essa chave não tem permissão para usar o modelo. Confira a organização e a área de trabalho no console da Anthropic.', 'chave');
  if (erro instanceof A.NotFoundError) return new ErroDoClaude(`Sua organização ainda não tem acesso ao modelo ${MODELO}.`, 'chave');
  if (erro instanceof A.RateLimitError) return new ErroDoClaude('A conta chegou ao limite de uso por agora. Espere um minuto e tente de novo, ou confira o limite de gasto no console.', 'limite');
  if (erro instanceof A.APIConnectionError) return new ErroDoClaude('Não consegui falar com a Anthropic. Confira a conexão, ou se alguma extensão do navegador bloqueia o endereço.', 'rede');
  if (erro instanceof A.APIError) {
    if (erro.status === 402) return new ErroDoClaude('A conta está sem crédito. Ponha crédito no console da Anthropic e tente de novo.', 'limite');
    if (erro.status && erro.status >= 500) return new ErroDoClaude('A Anthropic está sobrecarregada agora. Espere um pouco e tente de novo.', 'rede');
    if (erro.status === 400) return new ErroDoClaude('A Anthropic recusou o pedido. Se a sua organização usa retenção zero de dados, este modelo não está liberado para ela.', 'outro');
  }
  return new ErroDoClaude('Algo deu errado na leitura. Tente de novo; se repetir, use o agrupamento local.', 'outro');
}
