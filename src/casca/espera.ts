/** O que o tempo que falta diz e faz: as frases da espera e o quanto o céu já andou. Sem React. */
import { andamentoDaFase, faseEm, MARCOS, proximaVirada } from '@/nucleo/agenda';
import { type Agenda, type Fase, FASES, HORA_DA_FASE, type Hora, type Marco } from '@/nucleo/tipos';

const S = 1000, MIN = 60 * S, H = 60 * MIN, DIA = 24 * H;
/** Do mais perto ao mais longe. Cada faixa vale enquanto falta até tanto. */
const FAIXAS = [
  ['instantes', 10 * S], ['minuto', MIN], ['minutos', 10 * MIN], ['hora', H], ['horas', 6 * H], ['hoje', DIA], ['dias', 3 * DIA], ['semana', 7 * DIA], ['longe', Infinity],
] as const;
export type Faixa = (typeof FAIXAS)[number][0];
export const faixaDe = (falta: number): Faixa => FAIXAS.find(([, ate]) => falta <= ate)![0];

export const ROTULO: Record<Marco, string> = {
  indicacoesAbrem: 'As indicações abrem em', indicacoesFecham: 'As indicações fecham em',
  votacaoAbre: 'A votação começa em', votacaoFecha: 'A votação termina em',
  cerimoniaAbre: 'A cerimônia começa em', cerimoniaFecha: 'A cerimônia termina em',
};

type Falas = Record<Exclude<Faixa, 'instantes'>, string>;
/** Uma frase por fase e por distância: quanto mais perto, mais curta. */
export const ESPERA: Record<Exclude<Fase, 'encerrado'>, Falas> = {
  vespera: {
    longe: 'O sol ainda está alto. Vá lembrando do que a mesa viveu este ano.',
    semana: 'O sol começou a descer. Qual foi a cena do ano para você?',
    dias: 'A sombra já chegou na mesa. Separe os nomes que não podem ficar de fora.',
    hoje: 'É o último sol antes das indicações.',
    horas: 'A luz está indo embora. As estrelas esperam as suas histórias.',
    hora: 'O horizonte pegou fogo. Falta menos de uma hora.',
    minutos: 'Fique por perto: o céu vai mudar na sua frente.',
    minuto: 'Lá vai o sol.',
  },
  indicacoes: {
    longe: 'Volte depois de cada sessão. Toda boa história cabe aqui.',
    semana: 'Última semana para indicar. Ainda tem estrela apagada no seu céu?',
    dias: 'Últimos dias para indicar. Releia o caderno e veja quem ficou de fora.',
    hoje: 'Último dia. Aquela cena que você sempre conta já está aqui?',
    horas: 'O crepúsculo está acabando. O que ninguém indicar fica fora da disputa.',
    hora: 'Última hora para indicar. Uma linha já basta.',
    minutos: 'Últimos minutos. Escreva o nome e pronto.',
    minuto: 'A noite está caindo. É agora ou só no ano que vem.',
  },
  montagem: {
    longe: 'O mestre está lendo tudo e escolhendo as cartas.',
    semana: 'As cartas estão sendo gravadas. Tem história que vai surpreender.',
    dias: 'A mesa está quase posta. Você já sabe em quem votaria?',
    hoje: 'Os indicados já têm nome. Falta virar as cartas.',
    horas: 'Falta pouco para você descobrir quem está na disputa.',
    hora: 'Dá para ouvir o maço sendo cortado.',
    minutos: 'As cartas estão na mesa, viradas para baixo.',
    minuto: 'Não pisque.',
  },
  votacao: {
    longe: 'Sem pressa: leia cada carta. Dá para trocar o voto até o fim.',
    semana: 'Meio ponto pode decidir um prêmio. Escolha bem a sua segunda carta.',
    dias: 'Últimos dias para votar. Confira se alguma estrela ficou sem lacre.',
    hoje: 'Último dia de votação. Voto sem lacre não conta.',
    horas: 'A lua está descendo. Ainda dá para mudar de ideia.',
    hora: 'Última hora para votar. Depois disso, ninguém troca mais nada.',
    minutos: 'Últimos minutos. Sele o que falta.',
    minuto: 'A urna está fechando.',
  },
  apuracao: {
    longe: 'Os votos estão selados. Só o mestre sabe quem venceu.',
    semana: 'Reserve a noite: todo mundo assiste junto, ao mesmo tempo.',
    dias: 'Já escolheu a roupa? A cerimônia está chegando.',
    hoje: 'É a última noite antes dos prêmios. Tente dormir.',
    horas: 'Os envelopes estão fechados. Separe a pipoca.',
    hora: 'O palco está sendo aceso. Chame quem ainda não chegou.',
    minutos: 'Os lugares estão enchendo. Ligue o som.',
    minuto: 'Silêncio na sala.',
  },
  cerimonia: {
    longe: 'A noite é longa. Fique até o último prêmio.',
    semana: 'A noite é longa. Fique até o último prêmio.',
    dias: 'A noite é longa. Fique até o último prêmio.',
    hoje: 'A noite é longa. Fique até o último prêmio.',
    horas: 'Ainda há cartas para virar.',
    hora: 'O céu está clareando. Os últimos prêmios vêm aí.',
    minutos: 'O sol está quase de pé.',
    minuto: 'Amanhece.',
  },
};
/** Enquanto o mestre não marca a data. */
export const SEM_DATA: Record<Fase, string | null> = {
  vespera: 'O dia das indicações ainda não foi marcado.',
  indicacoes: 'Ainda não há data para fechar.',
  montagem: 'A votação começa quando a mesa estiver pronta.',
  votacao: 'Ainda não há data para fechar.',
  apuracao: 'A data da cerimônia ainda não foi marcada.',
  cerimonia: null, encerrado: null,
};

export interface Vigilia {
  fase: Fase;
  marco: Marco;
  em: number;
  /** Para onde a noite vai. */
  depois: Fase;
  faixa: Faixa;
  rotulo: string;
  frase: string | null;
}
export function vigiliaEm(agenda: Agenda | undefined, agora: number): Vigilia | null {
  const v = proximaVirada(agenda, agora);
  if (!v) return null;
  const fase = faseEm(agenda, agora);
  const faixa = faixaDe(v.em - agora);
  // Se a data do fim desta fase falta e a contagem é para outra, a frase falaria da coisa errada.
  const propria = MARCOS[FASES.indexOf(fase)] === v.marco;
  return {
    fase, marco: v.marco, em: v.em, depois: v.fase, faixa, rotulo: ROTULO[v.marco],
    frase: propria && fase !== 'encerrado' ? ESPERA[fase][faixa === 'instantes' ? 'minuto' : faixa] : null,
  };
}
/** Quando a próxima frase entra, para acordar só na hora. */
export const trocaDeFaixa = (falta: number): number => {
  const i = FAIXAS.findIndex(([, ate]) => falta <= ate);
  return i ? falta - FAIXAS[i - 1]![1] : falta;
};

/** O fim da cerimônia chega sem alarde: quem conta a noite ali é o palco. */
export const temContagemFinal = (marco: Marco) => marco !== 'cerimoniaFecha';

/** O céu anda dentro da fase e corre no último minuto. A virada faz o resto. */
export function caminhoDoCeu(agenda: Agenda | undefined, agora: number): { para: Hora; quanto: number } | null {
  const v = proximaVirada(agenda, agora);
  if (!v) return null;
  // Do escuro para o papel claro, meio caminho deixaria o texto sem contraste.
  const teto = v.fase === 'encerrado' ? 0.2 : 0.6;
  const corrida = v.fase === 'encerrado' ? 0 : 0.25 * Math.max(0, 1 - (v.em - agora) / MIN);
  return { para: HORA_DA_FASE[v.fase], quanto: teto * andamentoDaFase(agenda, agora) + corrida };
}
