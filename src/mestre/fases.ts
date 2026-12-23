import type { Fase } from '@/nucleo/tipos';

/** O que cada fase é para o mestre, e o que os jogadores sentem quando ela começa. */
export const FASE: Record<Fase, { nome: string; hora: string; resumo: string; muda: string }> = {
  vespera: { nome: 'Véspera', hora: 'Fim de tarde', resumo: 'Ninguém indica nem vota.', muda: 'Os jogadores veem o céu fechado e a contagem até as indicações.' },
  indicacoes: { nome: 'Indicações', hora: 'Crepúsculo', resumo: 'Os jogadores anotam quando quiserem.', muda: 'Os jogadores passam a anotar indicações em todas as categorias, quantas vezes quiserem, até você fechar.' },
  montagem: { nome: 'Montagem', hora: 'Noite', resumo: 'Você monta a votação.', muda: 'As indicações fecham. Os jogadores veem o que indicaram e a contagem até a votação, enquanto você escolhe os indicados.' },
  votacao: { nome: 'Votação', hora: 'Meia-noite', resumo: 'Duas escolhas por categoria, trocáveis.', muda: 'Os indicados aparecem para todos e cada um escolhe a 1ª e a 2ª carta de cada categoria. Ninguém mais indica.' },
  apuracao: { nome: 'Apuração', hora: 'Hora do lobo', resumo: 'Votos fechados, só você vê.', muda: 'Os votos fecham como estão. Os jogadores esperam; ninguém vê resultado.' },
  cerimonia: { nome: 'Cerimônia', hora: 'Aurora', resumo: 'Todos na mesma cena, ao vivo.', muda: 'Os jogadores são chamados para a cerimônia e veem a cena que você comandar.' },
  encerrado: { nome: 'Vencedores', hora: 'Dia', resumo: 'O salão fica aberto.', muda: 'Amanhece: o salão abre com os vencedores já revelados na cerimônia.' },
};
