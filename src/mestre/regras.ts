import { create } from 'zustand';

/** As regras publicadas no Firebase são de antes desta versão do site. */
export const useRegras = create(() => ({ velhas: false }));

/** A recusa do banco, dita para quem pode resolver. */
export const motivoDaRecusa = () =>
  useRegras.getState().velhas
    ? 'Não gravei: o banco ainda usa as regras antigas. Publique as novas pelo aviso no topo da página e tente de novo.'
    : 'O banco recusou. Recarregue a página e confira se esta conta ainda é a do mestre.';
