/**
 * Lista leve para o seletor da demonstração. Fica fora de `demo.ts` para que
 * o Portal possa usá-la sem carregar a semente inteira.
 */
export interface JogadorDemo {
  jogadorId: string;
  nome: string;
  nobreza: string;
  /** Também serve em `#/c/{codigo}`. */
  codigo: string;
}

export const JOGADORES_DEMO: JogadorDemo[] = [
  { jogadorId: 'ligia', nome: 'Lígia Moreno', nobreza: 'Duquesa Lígia da Casa Penumbra', codigo: 'LIGIA2027' },
  { jogadorId: 'bia', nome: 'Bia Valadares', nobreza: 'Marquesa Beatriz da Casa Trovoada', codigo: 'BIA2027' },
  { jogadorId: 'caju', nome: 'Caju', nobreza: 'Visconde Caju da Casa Dois Uns', codigo: 'CAJU2027' },
  { jogadorId: 'dudu', nome: 'Dudu Pacheco', nobreza: 'Barão Eduardo da Casa Pão de Queijo', codigo: 'DUDU2027' },
  { jogadorId: 'iris', nome: 'Íris Távora', nobreza: 'Infanta Íris da Casa Rodapé', codigo: 'IRIS2027' },
  { jogadorId: 'nando', nome: 'Nando Serrat', nobreza: 'Arquiduque Fernando da Casa Queda Livre', codigo: 'NANDO2027' },
  { jogadorId: 'tomas', nome: 'Tomás Quintela', nobreza: 'Lorde Tomás da Casa Remarcação', codigo: 'TOMAS2027' },
];

/** O "eu" padrão: já votou em 8 das 20 categorias. A identidade é `demo-ligia`. */
export const EU_DEMO = 'ligia';
export const MESTRE_DEMO = 'demo-mestre';
/** uid da sessão semeada para cada jogador. */
export const uidDemo = (jogadorId: string) => `demo-${jogadorId}`;
