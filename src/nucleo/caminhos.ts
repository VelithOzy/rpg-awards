export const EDICAO = '2027';
const raiz = `edicoes/${EDICAO}`;

/** Todos os caminhos do banco, num lugar só. */
export const C = {
  /** Só as regras desta versão deixam ler: serve para saber se as publicadas estão em dia. Suba junto com database.rules.json. */
  versaoDasRegras: 'versao/3',
  edicao: raiz,
  admin: (uid: string) => `admins/${uid}`,
  config: `${raiz}/config`,
  agenda: `${raiz}/config/agenda`,
  arcanos: `${raiz}/arcanos`,
  arcano: (id: string) => `${raiz}/arcanos/${id}`,
  elenco: `${raiz}/elenco`,
  itemElenco: (id: string) => `${raiz}/elenco/${id}`,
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
  reacoes: `${raiz}/cerimonia/reacoes`,
  reacao: (jogadorId: string) => `${raiz}/cerimonia/reacoes/${jogadorId}`,
  leituras: `${raiz}/oraculo`,
  leitura: (id: string) => `${raiz}/oraculo/${id}`,
} as const;
