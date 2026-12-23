export type NomeDeSala = 'portal' | 'ceu' | 'arcano' | 'caderno' | 'cerimonia' | 'salao' | 'mestre' | 'nenhuma';

export interface Rota {
  sala: NomeDeSala;
  arcanoId?: string;
  /** Muda quando a sala muda. Dentro da mesa do mestre, as seções não contam. */
  chave: string;
}

export function lerRota(local: string): Rota {
  const [primeira = '', segunda] = local.split('?')[0]!.split('/').filter(Boolean);
  if (primeira === '' || primeira === 'c') return { sala: 'portal', chave: 'portal' };
  if (primeira === 'arcano' && segunda) return { sala: 'arcano', arcanoId: segunda, chave: `arcano-${segunda}` };
  if (primeira === 'ceu' || primeira === 'caderno' || primeira === 'cerimonia' || primeira === 'salao' || primeira === 'mestre')
    return { sala: primeira, chave: primeira };
  return { sala: 'nenhuma', chave: 'nenhuma' };
}
