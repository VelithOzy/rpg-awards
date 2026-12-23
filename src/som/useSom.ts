import { useSyncExternalStore } from 'react';
import type { Som } from './contrato';
import { som } from './index';

export interface EstadoSom {
  mudo: boolean;
  volume: Som['volume'];
  /** O som está ligado e saindo. Falso antes do primeiro gesto. */
  ativo: boolean;
}

let retrato: EstadoSom | null = null;
const fotografar = (): EstadoSom => {
  const { mudo, volume, ativo } = som;
  // Mesma referência enquanto nada mudou, como o React exige.
  if (!retrato || retrato.mudo !== mudo || retrato.volume !== volume || retrato.ativo !== ativo) retrato = { mudo, volume, ativo };
  return retrato;
};

/** Mudo, volumes e atividade do som, sempre atuais. Para mudar, use `som.definirMudo` e `som.definirVolume`. */
export const useSom = () => useSyncExternalStore(som.assinar, fotografar, fotografar);
