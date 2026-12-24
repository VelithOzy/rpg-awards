import { ceu, paraTela } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import { som } from '@/som';

const YS = ESTRELAS.map((e) => e.y);
const [TETO, CHAO] = [Math.min(...YS), Math.max(...YS)];

/** 0 a 1: da ponta da cauda ao olho. É a altura da nota que a estrela canta. */
export const alturaNoCeu = (lugar: number) => (CHAO - ESTRELAS[lugar]!.y) / (CHAO - TETO);

/** A estrela canta do lado da tela em que está. */
export function cantar(gesto: 'passar' | 'tocar', lugar: number) {
  const vp = ceu.viewport();
  const { x } = paraTela(ceu.cameraAtual(), vp, ESTRELAS[lugar]!);
  som.estrela(gesto, { altura: alturaNoCeu(lugar), lado: Math.max(-1, Math.min(1, (x / vp.largura) * 2 - 1)) });
}
