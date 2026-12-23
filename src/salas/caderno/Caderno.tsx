/*
 * LEIA docs/DESIGN.md, "a pré-indicação é um PERÍODO, não um processo", antes de escrever.
 * Vale mais que o briefing: a pessoa volta várias vezes em 2 ou 3 semanas, vê o que já indicou
 * nesta categoria e soma mais. Sem limite por padrão, sem avanço automático, sem "concluído".
 */

/**
 * Provisório. Dono: o módulo das salas de indicação e votação (src/salas/caderno/**).
 * Todas as minhas indicações do período, por categoria e data, com edição no lugar,
 * mais "Anotar rápido" (escreve primeiro, escolhe a categoria depois), exportado como
 * <AnotarRapido aberto aoFechar /> de src/salas/caderno/AnotarRapido.tsx para o mapa usar.
 */
export default function Caderno() {
  return <h1>Meu caderno</h1>;
}
