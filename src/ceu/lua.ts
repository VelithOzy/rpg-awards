const GRAU = Math.PI / 180;
/** Meio-dia de 1 de janeiro de 2000 em tempo universal, a origem das séries abaixo. */
const J2000 = 946728000000;
const DIA = 86400000;
/** De uma lua nova à outra, em dias, na média. */
export const MES_SINODICO = 29.530588861;
const NOMES = ['lua nova', 'lua crescente', 'quarto crescente', 'crescente gibosa', 'lua cheia', 'minguante gibosa', 'quarto minguante', 'lua minguante'] as const;

/** A foice da hora do lobo: é personagem, não a lua do dia. Mingua, como toda lua que se vê antes do amanhecer. */
export const FASE_DO_LOBO = 0.24;

export interface FaseDaLua {
  /** Dias desde a lua nova, de 0 a 29.53. */
  idade: number;
  /** Fração do disco iluminada, de 0 a 1. */
  iluminada: number;
  crescente: boolean;
  nome: string;
}

/**
 * A lua de verdade num instante, sem rede: o ângulo entre ela e o sol pelos termos maiores de Meeus
 * (Astronomical Algorithms, cap. 48). A média do mês sinódico sozinha erra até meio dia; isto erra menos de uma hora.
 */
export function faseDaLua(ms: number): FaseDaLua {
  const seculos = (ms - J2000) / DIA / 36525;
  const media = 297.8501921 + 445267.1114034 * seculos;
  const d = media * GRAU;
  const sol = (357.5291092 + 35999.0502909 * seculos) * GRAU;
  const lua = (134.9633964 + 477198.8675055 * seculos) * GRAU;
  const alongada = media
    + 6.289 * Math.sin(lua) - 2.1 * Math.sin(sol) + 1.274 * Math.sin(2 * d - lua)
    + 0.658 * Math.sin(2 * d) + 0.214 * Math.sin(2 * lua) + 0.11 * Math.sin(d);
  const angulo = ((alongada % 360) + 360) % 360;
  return {
    idade: (angulo / 360) * MES_SINODICO,
    iluminada: (1 - Math.cos(angulo * GRAU)) / 2,
    crescente: angulo < 180,
    // Os quatro nomes de almanaque valem um dia para cada lado do instante exato.
    nome: NOMES[nomeDe(angulo)]!,
  };
}

const UM_DIA = 360 / MES_SINODICO;
function nomeDe(angulo: number): number {
  const quarto = Math.round(angulo / 90);
  return Math.abs(angulo - quarto * 90) <= UM_DIA ? (quarto % 4) * 2 : Math.floor(angulo / 90) * 2 + 1;
}
