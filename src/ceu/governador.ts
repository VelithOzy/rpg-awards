import type { Folego } from '@/ui/folego';
import { ULTIMO } from './niveis';

/** O que se viu em pouco mais de um segundo de quadros. */
export interface Janela {
  /** ms entre dois quadros: a mediana, que ignora o tranco solto. */
  quadro: number;
  /** Quanto do quadro a thread principal passou ocupada, de 0 a 1. */
  ocupada: number;
  /** Quanto do segundo a placa passou desenhando o céu. 0 onde não dá para medir. */
  carga: number;
  /** Parte dos quadros que a placa ainda não tinha terminado quando chegou a vez do seguinte. */
  atraso: number;
}

const LENTO = 22, LIVRE = 18.5; // ms: abaixo de 45 quadros por segundo, e perto dos 60
/** Janelas livres seguidas para o céu melhorar, e para o aparelho ganhar fôlego. */
const PARA_SUBIR = 7, PARA_RESPIRAR = 16;
/** Piorar tão perto de ter melhorado quer dizer que a melhora não coube. */
const ARREPENDIMENTO = 8;

/**
 * Decide o nível do céu e o fôlego do aparelho. Página lenta por causa do processador não rebaixa o céu, que não ajudaria:
 * tira o fôlego. Placa cansada rebaixa os dois, alternados. Desce em um ou dois segundos, sobe em um minuto parado, ou bem antes em uso, e não insiste.
 */
export function criarGovernador(inicio: { nivel: number; folego: Folego }) {
  let { nivel, folego } = inicio;
  let livres = 0, apertos = 0, subidas = 0, desdeASubida = Infinity, desceuFolego = false;

  function descer(quem: 'processador' | 'placa', muito: boolean, preso: boolean) {
    livres = 0;
    if (desdeASubida < ARREPENDIMENTO) subidas = Infinity;
    const soFolego = quem === 'processador' || nivel === ULTIMO || (nivel === 2 && folego === 2);
    if (!soFolego) nivel = Math.min(ULTIMO, nivel + (muito ? 2 : 1));
    else if (folego && !preso) {
      folego--;
      desceuFolego = true;
    } else if (quem === 'placa') nivel = Math.min(ULTIMO, nivel + 1);
  }

  return {
    get nivel() {
      return nivel;
    },
    get folego() {
      return folego;
    },
    /** `preso`: há uma cena em curso, e o enfeite da página não muda no meio dela. Devolve se algo mudou. */
    julgar({ quadro, ocupada, carga, atraso }: Janela, preso: boolean): boolean {
      const antes = nivel, tinha = folego;
      desdeASubida++;
      const lento = quadro > LENTO;
      // Um sinal só não prova nada: em descanso a placa anda devagar porque pode, e com o processador no limite o aviso dela também atrasa.
      const sobrando = ocupada < 0.6;
      const placa = (carga > 0.65 && (atraso > 0.25 || (lento && sobrando))) || (lento && atraso > 0.5 && (sobrando || carga > 0.3));
      if (placa) {
        apertos = 0;
        descer('placa', carga > 1.2 || quadro > 60, preso);
      } else if (lento && !sobrando) {
        // Uma janela ruim é só a sala abrindo.
        if (++apertos >= 2) {
          apertos = 0;
          descer('processador', false, preso);
        }
      } else {
        apertos = 0;
        if (quadro > LIVRE || carga > 0.3 || atraso > 0.1) livres = 0;
        else if (!preso) livres++;
        if (nivel > 0 && livres >= PARA_SUBIR && subidas < 2) {
          nivel--;
          subidas++;
          livres = desdeASubida = 0;
        } else if (folego < 2 && nivel < 2 && livres >= PARA_RESPIRAR && !desceuFolego) {
          folego++;
          // Um degrau por visita.
          desceuFolego = true;
          livres = 0;
        }
      }
      return nivel !== antes || folego !== tinha;
    },
  };
}
