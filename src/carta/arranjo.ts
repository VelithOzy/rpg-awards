/** Contas do leque, sem DOM. Tudo em px a partir do centro do palco. */
export type Forma = 'fileira' | 'leque' | 'carrossel';
export interface Pose { x: number; y: number; giro: number; escala: number; z: number; luz: number }

const VAO = 0.14;
const RAZAO = 12 / 7;

export function escolherForma(n: number, w: number, h: number, maxima: number): Forma {
  const cabe = (w * 0.94) / (n + VAO * (n - 1));
  if (cabe >= Math.min(maxima, 172) || n <= 2) return 'fileira';
  return w >= 640 && h >= 240 ? 'leque' : 'carrossel';
}

/** Quanto o leque de mão ocupa para cima e para baixo do centro, em larguras de carta. */
function alcanceDoLeque(n: number) {
  const meio = (n - 1) / 2;
  const a = (meio * abertura(n) * Math.PI) / 180;
  return { acima: (6 / 7) * 1.08 + 0.12, abaixo: meio * meio * 0.0165 + (6 / 7) * Math.cos(a) + 0.5 * Math.sin(a) };
}
/** Graus entre uma carta e a vizinha. */
const abertura = (n: number) => Math.min(4.6, 30 / Math.max(1, n - 1));

export function larguraDaCarta(forma: Forma, n: number, w: number, h: number, maxima: number): number {
  const porAltura = (sobra: number) => ((h - sobra) / RAZAO) * 0.96;
  const c =
    forma === 'fileira' ? Math.min((w * 0.94) / (n + VAO * (n - 1)), porAltura(36))
      : forma === 'leque' ? Math.min((h * 0.97) / (alcanceDoLeque(n).acima + alcanceDoLeque(n).abaixo), w * 0.27)
        // Palco baixo: a folga em volta da carta encolhe antes da carta.
        : Math.min(porAltura(h < 340 ? 44 : 66), w * 0.66);
  return Math.max(64, Math.min(maxima, c));
}

const limitar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Maço no centro, com a altura de cada carta aparente. */
export const poseNoMaco = (i: number, n: number, forma: Forma): Pose => ({
  x: (n - i) * -0.7, y: (n - i) * -1.1 + (forma === 'leque' ? 10 : 0), giro: ((i * 37) % 5) - 2, escala: forma === 'carrossel' ? 0.62 : 0.86, z: n - i, luz: 1,
});

/**
 * @param foco posição em destaque; fracionária durante o arrasto no carrossel. -1 é nenhuma.
 * @param sobre carta sob o ponteiro.
 * @param aberta no carrossel, false mostra todas num leque de mão antes de abrir a fila.
 */
export function pose(
  i: number, n: number, forma: Forma, c: number, w: number, foco: number, sobre: number, aberta: boolean,
): Pose {
  const meio = i - (n - 1) / 2;
  if (forma === 'fileira') {
    const passo = c * (1 + VAO);
    const alta = i === foco ? 1 : 0;
    return {
      x: meio * passo, y: meio * meio * c * 0.008 - alta * c * 0.07 - (i === sobre ? c * 0.025 : 0),
      giro: alta ? 0 : meio * 0.9, escala: alta ? 1.045 : 1, z: alta ? 40 : 10 + i, luz: 1,
    };
  }
  if (forma === 'carrossel' && aberta) {
    const d = i - foco;
    const a = Math.abs(d);
    const s = Math.sign(d);
    return {
      x: s * (c * 0.76 * Math.min(a, 1) + c * 0.3 * Math.max(0, a - 1)), y: Math.min(a, 2) * c * 0.045,
      giro: limitar(d, -1.6, 1.6) * 4.5, escala: 1 - 0.15 * Math.min(a, 1) - 0.07 * limitar(a - 1, 0, 2),
      z: 100 - Math.round(a * 10), luz: 1 - 0.32 * limitar(a - 1.6, 0, 2),
    };
  }
  // Leque de mão: cartas num arco de circunferência, a de destaque sobe e abre espaço.
  const k = forma === 'carrossel' ? 0.44 : 1;
  const cc = c * k;
  const passo = Math.min(cc * 0.86, (w * 0.95 - cc * 1.12) / Math.max(1, n - 1));
  const { acima, abaixo } = alcanceDoLeque(n);
  const base = ((acima - abaixo) / 2) * cc;
  const ativa = foco >= 0 ? Math.round(foco) : sobre;
  const destaque = i === ativa;
  const abre = ativa >= 0 && !destaque ? (Math.sign(i - ativa) * cc * 0.2) / Math.abs(i - ativa) : 0;
  return {
    x: meio * passo + abre, y: base + (destaque && forma === 'leque' ? -cc * 0.1 : meio * meio * cc * 0.0165) + (i === sobre && !destaque ? -cc * 0.06 : 0),
    giro: destaque ? 0 : meio * abertura(n), escala: k * (destaque ? 1.08 : 1), z: destaque ? 90 : 10 + i, luz: 1,
  };
}

/** Fim da cena: vencedoras no centro, as outras recuam para trás. */
export function poseFinal(i: number, n: number, vence: boolean, ordem: number, quantas: number, c: number, w: number, h: number): Pose {
  if (vence) {
    const cabe = Math.min(1.16, (h * 0.94) / (c * RAZAO), (w * 0.94) / (c * (quantas * 1.12)));
    return { x: (ordem - (quantas - 1) / 2) * c * 1.12 * cabe, y: 0, giro: 0, escala: cabe, z: 90, luz: 1 };
  }
  const meio = i - (n - 1) / 2;
  const alcance = Math.max(0, w * 0.5 - c * 0.42);
  return {
    x: (meio / Math.max(1, (n - 1) / 2)) * alcance, y: c * 0.16 + Math.abs(meio) * 3, giro: meio * 3, escala: 0.72, z: 20 - Math.round(Math.abs(meio)), luz: 0.85,
  };
}
