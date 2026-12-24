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
  const tinta = copiar(de), noLugar = copiar(de);
  /** O que pediram, e se uma virada está por cima do pedido. */
  let pedida = inicial, tomada = false;
  /** Quanto a hora tinha andado quando mandaram o céu recuar. Zero: ninguém mandou. */
  let recuo = 0;

  function partir() {
    de = copiar(tinta);
    andado = 0;
    passagem = 0;
  }
  function mudar(h: Hora) {
    pedida = h;
    if (tomada || h === hora) return;
    partir();
    hora = rumo = h;
  }
  /** No recuo a lua não atravessa o céu de volta: apaga onde está e reacende onde estava. */
  function reacenderLua() {
    const falta = andado / recuo, meio = 0.55;
    misturar(PALETAS[hora], PALETAS[rumo], falta > meio ? recuo : 0, noLugar);
    tinta.luaX = noLugar.luaX;
    tinta.luaY = noLugar.luaY;
    tinta.luaRaio = noLugar.luaRaio;
    tinta.luaBrilho = noLugar.luaBrilho * suave(falta > meio ? (falta - meio) / (1 - meio) : 1 - falta / meio);
  }
  return {
    /** Sempre o mesmo objeto; muda por dentro. */
    tinta,
    mudar,
    /** A virada manda: a hora inteira, já. Com `antes` e `quanto`, só essa parte do caminho a partir daquelas tintas. */
    tomar(h: Hora, antes?: Paleta, quanto = 1) {
      tomada = true;
      hora = rumo = h;
      andado = 0;
      passagem = 1;
      novo = false;
      misturar(antes ?? PALETAS[h], PALETAS[h], quanto, tinta);
    },
    /** Fim da virada: vale de novo o que pediram. Se for a mesma hora, nada se mexe. */
    devolver() {
      tomada = false;
      mudar(pedida);
    },
    /** Anda `dt` segundos. Devolve `true` enquanto a mudança está à vista, que pede quadros cheios. */
    andar(dt: number, { horaForcada, caminho }: Pick<EstadoCeu, 'horaForcada' | 'caminho'>, pressa: number): boolean {
      const vai = horaForcada ? null : caminho;
      if (vai && vai.para !== rumo) {
        if (andado) partir();
        rumo = vai.para;
      }
      const quanto = vai?.quanto ?? 0;
      if (vai || andado < 1e-3) recuo = 0;
      else recuo ||= andado;
      const antes = andado;
      // Quem abre o site já encontra o céu no ponto certo.
      andado = novo || Math.abs(quanto - andado) < 1e-4 ? quanto : andado + (quanto - andado) * (1 - Math.exp(-0.5 * pressa * dt));
      const passando = passagem < 1;
      if (passando) passagem = Math.min(1, passagem + (dt / PASSAGEM) * pressa);
      if (novo || passando || andado !== antes) {
        misturar(PALETAS[hora], PALETAS[rumo], andado, destino);
        misturar(de, destino, suave(passagem), tinta);
        if (recuo > 0.05 && !passando) reacenderLua();
      }
      // Espiar a cor antes do primeiro quadro (dt zero) não gasta a estreia.
      if (dt) novo = false;
      return passando || Math.abs(quanto - andado) > 2e-3;
    },
  };
}
