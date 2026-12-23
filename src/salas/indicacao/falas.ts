import type { Alvo, Arcano } from '@/nucleo/tipos';

/** Humor de mesa: o exemplo mostra o tom e que escrever de qualquer jeito serve. */
interface Fala {
  /** Exemplo no campo principal. Em 'dupla', a primeira ponta. */
  exemplo: string;
  outro?: string;
  /** Rótulo do motivo, quando "Por quê?" não é a melhor pergunta. */
  pergunta?: string;
  motivo: string;
}

const FALAS: Record<string, Fala> = {
  louco: { exemplo: 'O estalajadeiro que late de volta', pergunta: 'O que ele aprontou?', motivo: 'Vendeu a ponte. Duas vezes. Para a mesma pessoa.' },
  mago: { exemplo: 'Quem discursa antes de bater', pergunta: 'O que foi tão anime?', motivo: 'Perdoou o vilão no meio da iniciativa.' },
  sacerdotisa: { exemplo: 'Aquele silêncio. Vocês sabem qual.', motivo: 'Quem estava lá não precisa de explicação.' },
  imperatriz: { exemplo: 'A primeira que veio à cabeça', pergunta: 'Em defesa dela', motivo: 'Sem mais perguntas, meritíssimo.' },
  imperador: { exemplo: 'Quem vocês xingaram até no caminho de casa', pergunta: 'O que fez por merecer?', motivo: 'Interrompeu um descanso longo. De propósito.' },
  hierofante: { exemplo: 'O ferreiro que não tinha nem nome', pergunta: 'Como ele roubou a cena?', motivo: 'Era para vender uma corda. Foi padrinho de casamento.' },
  enamorados: { exemplo: 'O paladino', outro: 'A maldição dele', pergunta: 'Qual foi a cena?', motivo: 'Dividiram a última ração sem dizer nada.' },
  carro: { exemplo: 'O duelo em cima da carruagem', motivo: 'Teve gente rolando dado em pé.' },
  forca: { exemplo: 'Quem segurou a porta', motivo: 'Levou a campanha nas costas e ainda fez a ata.' },
  eremita: { exemplo: 'A luta parou e, de repente, era dez anos antes', motivo: 'Explicou tudo. E ainda serviu para achar a chave.' },
  roda: { exemplo: 'O mestre que inventou uma regra no meio do turno', pergunta: 'O que aconteceu?', motivo: 'Capivara de guerra, armadura completa. "Pode, ué."' },
  justica: { exemplo: 'O guarda do pedágio', pergunta: 'Qual é a acusação?', motivo: 'Cobrou duas vezes e sorriu nas duas.' },
  enforcado: { exemplo: 'O assassino que espirrou no esconderijo', pergunta: 'Qual foi o mico?', motivo: 'Caiu do telhado em cima do próprio plano.' },
  morte: { exemplo: 'Quem perdeu a luta para uma porta', pergunta: 'Como foi?', motivo: 'Era só uma escada. Eram três degraus.' },
  temperanca: { exemplo: 'O guia que conhecia um atalho', pergunta: 'Como ele ajudou?', motivo: 'Avisou os guardas que não tinha ninguém ali.' },
  diabo: { exemplo: 'Quem só senta no canto escuro da taverna', pergunta: 'Quão dark? Quão fantasy?', motivo: 'Disse "vocês não entenderiam". Ninguém tinha perguntado.' },
  torre: { exemplo: 'O plano que durou até a primeira porta', motivo: 'Entre a ideia e o incêndio foram quatro minutos.' },
  estrela: { exemplo: 'Quem mata o chefe antes da sua vez', pergunta: 'Quão apelão?', motivo: 'O mestre teve que dobrar a vida de todo mundo.' },
  lua: { exemplo: 'Quem precisou tomar uma água', pergunta: 'O que causou?', motivo: 'Três falhas críticas e um comentário do bardo.' },
  sol: { exemplo: 'O ferreiro que vive sem camisa e sem motivo', pergunta: 'Em sua defesa', motivo: 'A cena da forja. Só isso.' },
  julgamento: { exemplo: 'O chefe com 3 de vida, e nós com 2', motivo: 'Acabou a cura no segundo turno.' },
  mundo: { exemplo: 'A mesa que ninguém queria que acabasse', pergunta: 'O que ela teve?', motivo: 'Ainda sonho com aquela cidade.' },
};

const PADRAO: Fala = { exemplo: 'Do jeito que você lembrar', motivo: 'Uma frase já ajuda.' };
export const falaDe = (arcanoId: string): Fala => FALAS[arcanoId] ?? PADRAO;

const PERGUNTA: Record<Alvo, string> = {
  personagem: 'Qual personagem?',
  npc: 'Qual NPC?',
  figura: 'Quem?',
  dupla: 'Quem com quem?',
  jogador: 'Quem da mesa?',
  campanha: 'Qual campanha?',
  grupo: 'Qual grupo?',
  momento: 'O que aconteceu?',
};
export const perguntaDe = (arcano: Pick<Arcano, 'alvo'>) => PERGUNTA[arcano.alvo];
