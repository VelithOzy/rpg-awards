export const EDICAO = '2027';
const raiz = `edicoes/${EDICAO}`;

export const CARTA_ABERTA = 'carta-do-dia';

/** Todos os caminhos do banco, num lugar só. */
export const C = {
  /** Só as regras desta versão deixam ler: serve para saber se as publicadas estão em dia. Suba junto com database.rules.json. */
  versaoDasRegras: 'versao/6',
  edicao: raiz,
  admin: (uid: string) => `admins/${uid}`,
  config: `${raiz}/config`,
  agenda: `${raiz}/config/agenda`,
  arcanos: `${raiz}/arcanos`,
  arcano: (id: string) => `${raiz}/arcanos/${id}`,
  elenco: `${raiz}/elenco`,
  itemElenco: (id: string) => `${raiz}/elenco/${id}`,
  /** Quem do Elenco já foi indicado em cada categoria. Nunca por quem. */
  citados: `${raiz}/citados`,
  citadosDe: (arcanoId: string) => `${raiz}/citados/${arcanoId}`,
  citado: (arcanoId: string, id: string) => `${raiz}/citados/${arcanoId}/${id}`,
  /** As cenas indicadas em cada categoria, para a mesa escolher. Só texto e campanha, nunca quem. */
  cenas: `${raiz}/cenas`,
  cenasDe: (arcanoId: string) => `${raiz}/cenas/${arcanoId}`,
  cena: (arcanoId: string, id: string) => `${raiz}/cenas/${arcanoId}/${id}`,
  jogadores: `${raiz}/jogadores`,
  jogador: (id: string) => `${raiz}/jogadores/${id}`,
  convites: `${raiz}/convites`,
  convite: (codigo: string) => `${raiz}/convites/${codigo}`,
  sessao: (uid: string) => `${raiz}/sessoes/${uid}`,
  todasIndicacoes: `${raiz}/indicacoes`,
  indicacoesDe: (jogadorId: string) => `${raiz}/indicacoes/${jogadorId}`,
  indicacao: (jogadorId: string, arcanoId: string, id: string) =>
    `${raiz}/indicacoes/${jogadorId}/${arcanoId}/${id}`,
  todosIndicados: `${raiz}/indicados`,
  indicadosDe: (arcanoId: string) => `${raiz}/indicados/${arcanoId}`,
  indicado: (arcanoId: string, id: string) => `${raiz}/indicados/${arcanoId}/${id}`,
  midia: (id: string) => `${raiz}/midias/${id}`,
  todosVotos: `${raiz}/votos`,
  votosDe: (jogadorId: string) => `${raiz}/votos/${jogadorId}`,
  voto: (jogadorId: string, arcanoId: string) => `${raiz}/votos/${jogadorId}/${arcanoId}`,
  palco: `${raiz}/cerimonia/palco`,
  revelados: `${raiz}/cerimonia/revelados`,
  revelado: (arcanoId: string) => `${raiz}/cerimonia/revelados/${arcanoId}`,
  presencas: `${raiz}/cerimonia/presenca`,
  presencasDe: (jogadorId: string) => `${raiz}/cerimonia/presenca/${jogadorId}`,
  presenca: (jogadorId: string, conexao: string) => `${raiz}/cerimonia/presenca/${jogadorId}/${conexao}`,
  /** A hora em que a pessoa abriu a carta do dia. Mora com as presenças porque as regras já deixam: cada um grava a sua, a mesa lê. */
  cartaAberta: (jogadorId: string) => `${raiz}/cerimonia/presenca/${jogadorId}/${CARTA_ABERTA}`,
  reacoes: `${raiz}/cerimonia/reacoes`,
  reacao: (jogadorId: string) => `${raiz}/cerimonia/reacoes/${jogadorId}`,
  leituras: `${raiz}/oraculo`,
  leitura: (id: string) => `${raiz}/oraculo/${id}`,
} as const;
