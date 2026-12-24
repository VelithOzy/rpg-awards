import { ceu, type EstadoCeu, useCeu } from '@/ceu/contrato';
import { MUNDO } from '@/dados/constelacao';

export interface Caixa { x: number; y: number; l: number; a: number }
type Quadro = Pick<EstadoCeu, 'camera' | 'margens' | 'veu' | 'energia' | 'eclipse' | 'eclipseEm' | 'astroEm' | 'caminho'>;

/**
 * A tela do ato, como o último quadro a deixou. Quem rege o céu não recebe o palco, e ler `innerWidth` no meio do quadro obriga
 * o navegador a refazer o estilo da página inteira: num celular fraco, dezenas de milissegundos por segundo.
 */
const tela = { largura: 0, altura: 0, dpr: 1 };
export const medirTela = (largura: number, altura: number, dpr: number) => void Object.assign(tela, { largura, altura, dpr });
/** Fora de cena, mede a janela na hora. */
export const telaDoAto = () => (tela.largura ? tela : { largura: innerWidth, altura: innerHeight, dpr: Math.min(2, devicePixelRatio || 1) });

/** Abaixo disto, na tela deitada, a legenda não cabe sob o dragão e vai para o lado. */
const RENTE = 520;

/**
 * O dragão inteiro na tela e o vão onde o título pousa, como a legenda de uma prancha gravada.
 * Deitado, o enquadre é o do mapa (src/salas/abobada/Abobada.tsx), e o vão é o que o corpo do dragão deixa embaixo.
 * Em pé, o dragão sobe e a legenda ocupa a metade de baixo.
 */
export function enquadrar(largura = innerWidth, altura = innerHeight): Enquadre {
  if (feito?.largura !== largura || feito.altura !== altura) feito = { largura, altura, enquadre: calcular(largura, altura) };
  return feito.enquadre;
}
interface Enquadre { ceu: Quadro; legenda: Caixa; deitado: boolean }
/** O mesmo a cena inteira, e pedido várias vezes por quadro. */
let feito: { largura: number; altura: number; enquadre: Enquadre } | null = null;
function calcular(largura: number, altura: number): Enquadre {
  const deitado = largura > altura;
  // No último minuto o céu já andou quase tudo até a hora nova. Na contagem ele recua à hora de agora, como quem toma fôlego, e a troca tem de onde cair.
  const calmo = { veu: 0, energia: 0.15, eclipse: 0, eclipseEm: null, caminho: null };
  const centro = { x: MUNDO.largura / 2, y: MUNDO.altura / 2 };
  if (!deitado) {
    return {
      deitado,
      // As estrelas vão de 90 a 1498: sem a sobra das pontas, o dragão ganha um dedo de largura.
      ceu: { ...calmo, camera: { x: 794, y: centro.y, zoom: 1.08 }, margens: { topo: 60, base: Math.round(altura * 0.44), lados: 14, direita: 0 }, astroEm: { x: 0.27, y: 0.18 } },
      legenda: { x: largura * 0.05, y: altura * 0.48, l: largura * 0.9, a: altura * 0.5 },
    };
  }
  if (altura <= RENTE) {
    const direita = Math.round(largura * 0.46);
    return {
      deitado,
      ceu: { ...calmo, camera: { ...centro, zoom: 1 }, margens: { topo: 24, base: 24, lados: 24, direita }, astroEm: { x: 0.2, y: 0.24 } },
      legenda: { x: largura - direita, y: altura * 0.08, l: direita - 28, a: altura * 0.84 },
    };
  }
  // Um fio diferente das do mapa: iguais, ele acharia que já pediu as dele e, ao soltar, voltariam as da sala anterior.
  const margens = { topo: 58.01, base: 34, lados: 30, direita: 0 };
  const escala = Math.min((largura - 2 * margens.lados) / MUNDO.largura, (altura - margens.topo - margens.base) / MUNDO.altura);
  const [meioX, meioY] = [largura / 2, (margens.topo + altura - margens.base) / 2];
  // No meio da tela, abaixo do ventre (y 590) e estreita o bastante para não tocar a cauda (x 260).
  const l = 2 * (centro.x - 260) * escala, x = meioX - l / 2, y = meioY + (590 - centro.y) * escala;
  return {
    deitado,
    ceu: { ...calmo, camera: { ...centro, zoom: 1 }, margens, astroEm: { x: 0.36, y: 0.2 } },
    legenda: { x, y, l, a: altura - (altura <= 780 ? 20 : 40) - y },
  };
}

type Tudo = Quadro & Pick<EstadoCeu, 'horaForcada'>;
export type Posse = { hora(h: EstadoCeu['horaForcada']): void; soltar(comoEstava: boolean): void };

/**
 * Enquanto a virada toca, o céu é dela. O que as salas pedirem por baixo (a câmera do mapa que montou, as margens do painel)
 * fica anotado e só vale quando ela solta, então nada se mexe no meio do ato.
 */
export function tomarOCeu(): Posse {
  const { camera, margens, veu, energia, eclipse, eclipseEm, astroEm, caminho, horaForcada } = useCeu.getState();
  const antes: Tudo = { camera, margens, veu, energia, eclipse, eclipseEm, astroEm, caminho, horaForcada };
  const pedido: Partial<Tudo> = {};
  let hora = horaForcada, solta = false;
  let devolver = () => {};
  /** Escreve por cima de quem manda: por um instante, ninguém manda. */
  const impor = () => {
    devolver();
    const { camera: c, ...resto } = enquadrar().ceu;
    ceu.ajustar({ ...resto, horaForcada: hora });
    ceu.mirar(c.x, c.y, c.zoom);
    devolver = ceu.tomar((p) => void Object.assign(pedido, p));
  };
  addEventListener('resize', impor);
  impor();
  return {
    hora(h) {
      if (solta || hora === h) return;
      hora = h;
      impor();
    },
    soltar(comoEstava) {
      if (solta) return;
      solta = true;
      devolver();
      removeEventListener('resize', impor);
      const { camera: c, ...resto } = { ...antes, ...pedido };
      ceu.ajustar(resto);
      // Deitado, o mapa já está neste enquadre: só viaja quem pediu outro lugar.
      if (comoEstava || pedido.camera) ceu.mirar(c.x, c.y, c.zoom);
    },
  };
}
