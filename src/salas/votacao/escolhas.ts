/** Os dois assentos do voto, sem DOM: quem senta onde, o que falta e o que ainda não foi selado. */
import { EDICAO } from '@/nucleo/caminhos';
import { escolhasPedidas, votoInteiro } from '@/nucleo/dados';
import type { Escolha, Indicado, Voto } from '@/nucleo/tipos';

export type Assentos = Partial<Record<Escolha, string>>;
type Mesa = Pick<Indicado, 'id'>[];
type Escolhas = Pick<Voto, 'primeira' | 'segunda'>;

export const OUTRA: Record<Escolha, Escolha> = { primeira: 'segunda', segunda: 'primeira' };
const montar = (primeira?: string, segunda?: string): Assentos => ({ ...(primeira && { primeira }), ...(segunda && { segunda }) });

export const lugarDe = (a: Assentos, id: string | null | undefined): Escolha | null => (!id ? null : a.primeira === id ? 'primeira' : a.segunda === id ? 'segunda' : null);
export const inverter = (a: Assentos): Assentos => montar(a.segunda, a.primeira);
export const tirar = (a: Assentos, de: Escolha): Assentos => (de === 'primeira' ? montar(undefined, a.segunda) : montar(a.primeira));
/** Assento ocupado troca de carta. Carta que já estava no outro muda de lugar, e as duas invertem se os dois estavam cheios. */
export function sentar(a: Assentos, onde: Escolha, id: string): Assentos {
  if (a[onde] === id) return a;
  if (a[OUTRA[onde]] === id) return inverter(a);
  return onde === 'primeira' ? montar(id, a.segunda) : montar(a.primeira, id);
}

export const vazio = (a: Assentos) => !a.primeira && !a.segunda;
export const proximoVazio = (a: Assentos, pedidas: number): Escolha | null => (pedidas > 0 && !a.primeira ? 'primeira' : pedidas > 1 && !a.segunda ? 'segunda' : null);
export const iguais = (a: Assentos, b: Assentos) => a.primeira === b.primeira && a.segunda === b.segunda;

/** Só as cartas que continuam na mesa. Com uma carta só, há um assento só, e ela sobe para a 1ª. */
export function podar(a: Assentos | null | undefined, mesa: Mesa): Assentos {
  const vale = (id?: string) => (mesa.some((i) => i.id === id) ? id : undefined);
  const [p, s] = [vale(a?.primeira), vale(a?.segunda)];
  return escolhasPedidas(mesa) < 2 ? montar(p ?? s) : montar(p, s === p ? undefined : s);
}

/**
 * O que ainda vale de uma escolha sem lacre, ou null para descartar: já é o voto gravado, ou uma carta sumiu.
 * Sem voto inteiro para voltar, a escolha que sobrou continua no assento.
 */
export function conferirRascunho(r: Assentos | null, voto: Escolhas | undefined, mesa: Mesa): Assentos | null {
  if (!r) return null;
  const resta = podar(r, mesa);
  if (iguais(resta, podar(voto, mesa))) return null;
  const sumiu = [r.primeira, r.segunda].some((id) => id && !lugarDe(resta, id));
  return sumiu ? (votoInteiro(voto, mesa) || vazio(resta) ? null : resta) : r;
}

export interface AcaoDaCarta { escolha: Escolha; tipo: 'por' | 'trocar' | 'passar' | 'inverter' | 'tirar'; principal: boolean }
/** Uma ação por assento para a carta que está à frente. */
export function acoesDaCarta(a: Assentos, id: string, pedidas: number): AcaoDaCarta[] {
  const lugar = lugarDe(a, id);
  const proximo = lugar ? null : proximoVazio(a, pedidas);
  return (pedidas > 1 ? (['primeira', 'segunda'] as const) : (['primeira'] as const)).map((escolha) => ({
    escolha,
    tipo: lugar === escolha ? 'tirar' : lugar ? (a[escolha] ? 'inverter' : 'passar') : a[escolha] ? 'trocar' : 'por',
    principal: escolha === proximo,
  }));
}

/** O que mudou na mesa desde que a pessoa votou, se isso deixou o voto pela metade. */
export function avisoDaMesa(voto: Escolhas | undefined, mesa: Mesa): string | null {
  if (!voto || !mesa.length || votoInteiro(voto, mesa)) return null;
  const resta = podar(voto, mesa);
  if (voto.primeira && resta.primeira !== voto.primeira) return vazio(resta) ? 'As cartas que você escolheu saíram da mesa. Escolha de novo.' : 'A carta da sua 1ª escolha saiu da mesa. Escolha outra e sele de novo.';
  return voto.segunda ? 'A carta da sua 2ª escolha saiu da mesa. Escolha outra e sele de novo.' : 'A mesa mudou depois do seu voto. Escolha a 2ª e sele de novo.';
}

/**
 * O que dizer depois do motivo da falha. Se a conexão caiu no meio, o envio continua na fila
 * e pode valer: prometer que o voto anterior ficou seria mentira.
 */
export const depoisDaFalha = (codigo: string | undefined, troca: boolean) =>
  codigo === 'conexao-caiu' ? `${troca ? 'A troca' : 'O seu voto'} ainda está a caminho.` : troca ? 'O voto anterior continua valendo.' : 'A sua escolha continua aqui.';

// ---------- escolha sem lacre, guardada nesta aba ----------
const chave = (jogadorId: string, arcanoId: string) => `rpga:votacao:${EDICAO}:${jogadorId}:${arcanoId}`;
export function lerRascunho(jogadorId: string | null, arcanoId: string): Assentos | null {
  if (!jogadorId) return null;
  try {
    const { primeira, segunda } = JSON.parse(sessionStorage.getItem(chave(jogadorId, arcanoId)) ?? '{}') as Assentos;
    const a = montar(primeira, segunda);
    return vazio(a) ? null : a;
  } catch {
    return null;
  }
}
/** As categorias em que a pessoa escolheu e não selou. Rascunho igual ao voto gravado é só sobra. */
export const semLacre = <T extends { id: string }>(jogadorId: string | null, arcanos: T[], votos: Record<string, Escolhas>) =>
  arcanos.filter((a) => {
    const r = lerRascunho(jogadorId, a.id);
    return r && !iguais(r, votos[a.id] ?? {});
  });
export function guardarRascunho(jogadorId: string | null, arcanoId: string, a: Assentos | null) {
  if (!jogadorId) return;
  try {
    if (a && !vazio(a)) sessionStorage.setItem(chave(jogadorId, arcanoId), JSON.stringify(a));
    else sessionStorage.removeItem(chave(jogadorId, arcanoId));
  } catch {
    // Sem armazenamento, a escolha vale enquanto a sala estiver aberta.
  }
}

// ---------- voto que saiu e ainda não teve resposta ----------
export interface Envio {
  assentos: Assentos;
  /** Já havia um voto inteiro, que continua valendo se este for recusado. */
  troca: boolean;
  /** A sala aberta responde na tela; sem ela, fala `aoPerder`. */
  aoResponder?: (chegou: boolean) => void;
}
const envios = new Map<string, Envio>();
/** Sair da sala não interrompe o envio: quem volta precisa encontrar a mesma espera. */
export const lerEnvio = (jogadorId: string | null, arcanoId: string) => (jogadorId && envios.get(chave(jogadorId, arcanoId))) || null;
export const largarEnvio = (jogadorId: string, arcanoId: string) => void envios.delete(chave(jogadorId, arcanoId));

/**
 * Segue o voto até o banco responder, mesmo depois dos 15 segundos e fora da sala.
 * Só a resposta do envio diz se ele chegou: enquanto isso, este aparelho já o mostra como gravado.
 */
export function acompanharEnvio(jogadorId: string, arcanoId: string, dados: Pick<Envio, 'assentos' | 'troca'>, pedido: Promise<void>, aoPerder: () => void): Envio {
  const envio: Envio = { ...dados };
  const k = chave(jogadorId, arcanoId);
  envios.set(k, envio);
  const responder = (chegou: boolean) => {
    // Um voto mais novo tomou o lugar deste.
    if (envios.get(k) !== envio) return;
    envios.delete(k);
    // Escolha nova, feita depois do lacre, continua guardada.
    if (chegou && iguais(lerRascunho(jogadorId, arcanoId) ?? {}, envio.assentos)) guardarRascunho(jogadorId, arcanoId, null);
    if (envio.aoResponder) envio.aoResponder(chegou);
    else if (!chegou) aoPerder();
  };
  pedido.catch((e: { resposta?: Promise<void> }) => e.resposta ?? Promise.reject(e)).then(() => responder(true), () => responder(false));
  return envio;
}
