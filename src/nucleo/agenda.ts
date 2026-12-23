/**
 * As seis datas da edição e a fase que elas dão. Ninguém grava a fase: cada aparelho a calcula daqui
 * com o relógio do servidor, e as regras do banco fazem a mesma conta (ver database.rules.json).
 * Sem React e sem relógio próprio.
 */
import { type Agenda, type Fase, FASES, type Marco } from './tipos';

/** Em ordem. O marco `i` abre a fase `i + 1`; a véspera não tem marco, é o que vem antes de tudo. */
export const MARCOS: readonly Marco[] = ['indicacoesAbrem', 'indicacoesFecham', 'votacaoAbre', 'votacaoFecha', 'cerimoniaAbre', 'cerimoniaFecha'];

export const NOME_DO_MARCO: Record<Marco, string> = {
  indicacoesAbrem: 'As indicações abrem', indicacoesFecham: 'As indicações fecham',
  votacaoAbre: 'A votação começa', votacaoFecha: 'A votação termina',
  cerimoniaAbre: 'A cerimônia começa', cerimoniaFecha: 'A cerimônia termina',
};

/** O marco que abre a fase. */
export const marcoDe = (fase: Fase): Marco | undefined => MARCOS[FASES.indexOf(fase) - 1];

/** Vale o último marco que já passou, mesmo que um do meio tenha ficado sem data. */
export function faseEm(agenda: Agenda | undefined, agora: number): Fase {
  for (let i = MARCOS.length - 1; i >= 0; i--) {
    const em = agenda?.[MARCOS[i]!];
    if (em !== undefined && em <= agora) return FASES[i + 1]!;
  }
  return 'vespera';
}

export interface Virada { marco: Marco; em: number; fase: Fase }
/** A próxima mudança que já tem data. */
export function proximaVirada(agenda: Agenda | undefined, agora: number): Virada | null {
  for (let i = FASES.indexOf(faseEm(agenda, agora)); i < MARCOS.length; i++) {
    const em = agenda?.[MARCOS[i]!];
    if (em !== undefined && em > agora) return { marco: MARCOS[i]!, em, fase: FASES[i + 1]! };
  }
  return null;
}

/** Uma fase sem data entre outras que têm: a noite passaria direto por ela. */
export function dataPulada(agenda: Agenda | undefined, agora: number): Marco | null {
  const daqui = MARCOS.slice(FASES.indexOf(faseEm(agenda, agora)));
  const falta = daqui.findIndex((m) => agenda?.[m] === undefined);
  return falta >= 0 && daqui.slice(falta).some((m) => agenda?.[m] !== undefined) ? daqui[falta]! : null;
}

const DIA = 86_400_000;
/** A véspera não tem começo marcado: ela anda nas últimas duas semanas. */
const VESPERA = 14 * DIA;
/** Quanto da fase já passou, de 0 a 1. Sem data de fim, 0. */
export function andamentoDaFase(agenda: Agenda | undefined, agora: number): number {
  const fim = proximaVirada(agenda, agora);
  if (!fim) return 0;
  const abriu = marcoDe(faseEm(agenda, agora));
  const comeco = (abriu && agenda?.[abriu]) ?? fim.em - VESPERA;
  return Math.min(1, Math.max(0, (agora - comeco) / (fim.em - comeco)));
}

/**
 * A agenda que põe a noite na fase pedida já. Avançar carimba agora o marco dela; voltar tira os que já
 * passaram e deixa de pé os que ainda vão chegar.
 */
export function agendaPara(agenda: Agenda | undefined, fase: Fase, agora: number): Agenda {
  const k = FASES.indexOf(fase) - 1;
  const nova: Agenda = {};
  MARCOS.forEach((m, i) => {
    const em = agenda?.[m];
    if (i === k) nova[m] = em !== undefined && em <= agora ? em : agora;
    else if (em === undefined) return;
    else if (i < k) nova[m] = Math.min(em, agora);
    else if (em > agora) nova[m] = em;
  });
  return nova;
}

/** O que está errado em cada data. Vazio quando a agenda fecha. */
export function conferirAgenda(agenda: Agenda): Partial<Record<Marco, string>> {
  const erros: Partial<Record<Marco, string>> = {};
  let antes: Marco | undefined;
  for (const m of MARCOS) {
    const em = agenda[m];
    if (em === undefined) continue;
    if (antes && em <= agenda[antes]!) erros[m] = `Precisa vir depois de "${NOME_DO_MARCO[antes].toLowerCase()}".`;
    antes = m;
  }
  return erros;
}

/** Os indicados ainda são segredo do mestre. */
export const antesDaVotacao = (fase: Fase) => FASES.indexOf(fase) < FASES.indexOf('votacao');

/** "sexta-feira, 25 de dezembro, às 13h" */
export const porExtenso = (t: number) =>
  `${new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}, às ${new Date(t).toLocaleTimeString('pt-BR', { hour: 'numeric', minute: '2-digit' }).replace(/^0(\d)/, '$1').replace(/:00$/, 'h').replace(':', 'h')}`;
