import type { Som } from './contrato';

export type { Ambiente, Efeito, OpcoesEfeito, Som } from './contrato';

/** Provisório: o módulo de som substitui. */
export const som: Som = {
  iniciar: async () => {},
  ambiente: () => {},
  tocar: () => {},
  volume: { geral: 0.8, musica: 0.6, efeitos: 0.8 },
  definirVolume: () => {},
  mudo: false,
  definirMudo: () => {},
  assinar: () => () => {},
  ativo: false,
};
