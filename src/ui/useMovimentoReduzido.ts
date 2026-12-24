import { useSyncExternalStore } from 'react';
import { assinarMovimento, movimentoReduzido } from './movimento';

export const useMovimentoReduzido = (): boolean => useSyncExternalStore(assinarMovimento, movimentoReduzido, () => false);
