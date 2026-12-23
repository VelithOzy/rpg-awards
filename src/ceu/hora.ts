import type { Hora } from '@/nucleo/tipos';
import type { EstadoCeu } from './contrato';
import { copiar, misturar, type Paleta, PALETAS } from './paletas';

const PASSAGEM = 3.2; // s entre duas horas
const suave = (t: number) => t * t * (3 - 2 * t);

/** As tintas do céu agora: a hora, o que ela já andou para a seguinte, e a passagem entre duas. */
export function criarHora(inicial: Hora) {
  let hora = inicial, rumo = inicial, andado = 0, passagem = 1, novo = true;
  let de: Paleta = PALETAS[inicial];
  const destino = copiar(de);
  const tinta = copiar(de);

  function partir() {
    de = copiar(tinta);
    andado = 0;
    passagem = 0;
  }
  return {
    /** Sempre o mesmo objeto; muda por dentro. */
    tinta,
    mudar(h: Hora) {
      if (h === hora) return;
      partir();
      hora = rumo = h;
    },
    /** Anda `dt` segundos. Devolve `true` enquanto a mudança está à vista, que pede quadros cheios. */
    andar(dt: number, { horaForcada, caminho }: Pick<EstadoCeu, 'horaForcada' | 'caminho'>, pressa: number): boolean {
      const vai = horaForcada ? null : caminho;
      if (vai && vai.para !== rumo) {
        if (andado) partir();
        rumo = vai.para;
      }
      const quanto = vai?.quanto ?? 0;
      const antes = andado;
      // Quem abre o site já encontra o céu no ponto certo.
      andado = novo || Math.abs(quanto - andado) < 1e-4 ? quanto : andado + (quanto - andado) * (1 - Math.exp(-0.5 * pressa * dt));
      const passando = passagem < 1;
      if (passando) passagem = Math.min(1, passagem + (dt / PASSAGEM) * pressa);
      if (novo || passando || andado !== antes) {
        misturar(PALETAS[hora], PALETAS[rumo], andado, destino);
        misturar(de, destino, suave(passagem), tinta);
      }
      novo = false;
      return passando || Math.abs(quanto - andado) > 2e-3;
    },
  };
}
