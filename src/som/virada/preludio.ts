import type { NomeDoAto } from '@/virada/roteiro';
import { altura, type Pauta } from './pauta';

/**
 * A contagem. Dez degraus, um por segundo, saindo do ré frígio do suspense: o baixo sobe por graus até a dominante do tom novo
 * e as cordas se abrem de um uníssono. Cada linha: cifra, baixo, cordas do grave ao agudo.
 */
type Degrau = readonly [cifra: string, baixo: string, cordas: string];
const ESCADAS: Record<Exclude<NomeDoAto, 'voltar'>, readonly Degrau[]> = {
  // Para sol menor: o lá com dó sustenido é a dominante da dominante.
  acender: [
    ['D5', 'D2', 'D4'], ['Ebmaj7', 'Eb2', 'D4 G4'], ['Dm/F', 'F2', 'D4 A4'], ['Gm', 'G2', 'D4 G4 Bb4'], ['F/A', 'A2', 'C4 F4 A4 C5'],
    ['Bb', 'Bb2', 'D4 F4 Bb4 D5'], ['Cm7', 'C3', 'Eb4 G4 Bb4 Eb5'], ['A7/C#', 'C#3', 'E4 G4 A4 E5 A5'], ['D9sus4', 'D2', 'E4 G4 C5 E5 G5'], ['D7b9', 'D2', 'F#4 A4 C5 Eb5 F#5 C6'],
  ],
  recolher: [
    ['D5', 'D2', 'D4'], ['Ebmaj7', 'Eb2', 'D4 G4'], ['Dm/F', 'F2', 'D4 A4'], ['D/F#', 'F#2', 'D4 A4 D5'], ['G', 'G2', 'D4 G4 B4 D5'],
    ['Am7', 'A2', 'E4 G4 C5 E5'], ['F#7/A#', 'A#2', 'E4 F#4 C#5 E5'], ['B7sus4', 'B2', 'E4 F#4 B4 E5 A5'], ['B9sus4', 'B1', 'E4 A4 C#5 E5 A5'], ['B9', 'B1', 'D#4 A4 C#5 F#5 A5 C#6'],
  ],
  // O caminho mais longe: de ré a sol sustenido, um trítono inteiro.
  badalar: [
    ['D5', 'D2', 'D4'], ['Ebmaj7', 'Eb2', 'D4 G4'], ['Em', 'E2', 'E4 G4'], ['Am/E', 'E2', 'E4 A4 C5'], ['F#m', 'F#2', 'F#4 A4 C#5'],
    ['Bm/F#', 'F#2', 'F#4 B4 D5 F#5'], ['Gdim7', 'G2', 'E4 A#4 C#5 G5'], ['G#7sus4', 'G#2', 'F#4 G#4 C#5 F#5 G#5'], ['C#m/G#', 'G#1', 'E4 G#4 C#5 E5 G#5'], ['G#7b9', 'G#1', 'F#4 A4 C5 D#5 F#5 C6'],
  ],
  selar: [
    ['D5', 'D2', 'D4'], ['Ebmaj7', 'Eb2', 'D4 G4'], ['Dm/F', 'F2', 'D4 A4'], ['Gm', 'G2', 'D4 G4 Bb4'], ['Ab', 'Ab2', 'Eb4 Ab4 C5'],
    ['Am7b5', 'A2', 'Eb4 G4 C5 Eb5'], ['Bbm', 'Bb2', 'F4 Bb4 Db5 F5'], ['A7sus4', 'A2', 'E4 A4 D5 E5 A5'], ['A7b9sus4', 'A1', 'E4 Bb4 D5 E5 G5'], ['A7b9', 'A1', 'E4 Bb4 C#5 E5 G5 Bb5'],
  ],
  // Do escuro ao claro: a partir do quarto segundo, só acordes maiores, subindo.
  romper: [
    ['D5', 'D2', 'D4'], ['Ebmaj7', 'Eb2', 'D4 G4'], ['Dm/F', 'F2', 'D4 A4'], ['Gm', 'G2', 'D4 G4 Bb4'], ['F/A', 'A2', 'C4 F4 A4 C5'],
    ['Bb', 'Bb2', 'D4 F4 Bb4 D5'], ['G/B', 'B2', 'D4 G4 B4 D5'], ['A7/C#', 'C#3', 'E4 G4 A4 E5 A5'], ['A9sus4', 'A2', 'E4 G4 B4 D5 G5'], ['A9', 'A1', 'E4 G4 C#5 E5 G5 B5'],
  ],
  amanhecer: [
    ['D5', 'D2', 'D4'], ['Ebmaj7', 'Eb2', 'D4 G4'], ['C/E', 'E2', 'E4 G4'], ['D/F#', 'F#2', 'D4 A4 D5'], ['G', 'G2', 'D4 G4 B4 D5'],
    ['D/A', 'A2', 'D4 F#4 A4 D5'], ['G/B', 'B2', 'D4 G4 B4 D5 G5'], ['A7/C#', 'C#3', 'E4 G4 A4 E5 A5'], ['Em7/D', 'D2', 'E4 G4 B4 E5 G5'], ['D9', 'D2', 'F#4 A4 C5 E5 A5 D6'],
  ],
};

/** O respiro entre o último degrau e o golpe. */
const RESPIRO = 0.5;
/** Do primeiro ao décimo degrau. */
const FORCA = [0.42, 0.44, 0.47, 0.5, 0.54, 0.59, 0.65, 0.73, 0.83, 0.96];
/** Quanto metal e tambor cada chegada aceita. */
const PESO: Partial<Record<NomeDoAto, number>> = { recolher: 0.72 };

const oitava = (nota: string, d: number) => nota.replace(/-?\d$/, (n) => String(Number(n) + d));

export function escreverPreludio(p: Pauta) {
  const { ato, preludio } = p.peca.r;
  if (preludio < 1.5) return;
  if (ato === 'voltar') return suspirar(p, Math.min(preludio, 3));
  const q = p.segundos();
  const peso = PESO[ato] ?? 1;
  const inteiro = preludio >= ESCADAS[ato].length;
  const escada = inteiro ? ESCADAS[ato] : ESCADAS[ato].slice(-Math.max(2, Math.floor(preludio)));
  const n = escada.length;
  const forca = inteiro ? FORCA : FORCA.slice(-n).map((f, i) => f * [0.55, 0.8, 1].at(i - n)!);
  const fim = -RESPIRO * (inteiro ? 1 : 0.7);
  const em = (i: number) => i - n;
  const cordas = (i: number) => escada[i]![2].split(' ');

  q.harmonia(escada.map(([cifra], i) => `${em(i)} ${cifra}`).join(' | '));

  // Os arcos: uma nota que se divide. O agudo de cada degrau é dos primeiros; o resto, das violas para baixo.
  q.coral('violas', escada.map((_, i) => [em(i), cordas(i).slice(0, 3).join(' '), forca[i]! * 0.8]), fim, { ataque: 0.3, solta: 0.12 });
  const altos = escada.map((_, i) => i).filter((i) => cordas(i).length > 3);
  q.coral('violinos', altos.map((i) => [em(i), cordas(i).slice(3).join(' '), forca[i]! * 0.9]), fim, { ataque: 0.25, solta: 0.1 });
  // Baixo: contrabaixos na fundamental; os celos chegam na oitava quando a escada já andou.
  q.coral('baixos', escada.map(([, b], i) => [em(i), b, forca[i]! * 0.95]), fim, { ataque: 0.09, solta: 0.14, lado: 0 });
  q.coral('celos', escada.flatMap(([, b], i) => (i >= n - 7 ? [[em(i), b.endsWith('1') ? `${oitava(b, 1)} ${oitava(b, 2)}` : `${b} ${oitava(b, 1)}`, forca[i]! * 0.72] as const] : [])), fim, { ataque: 0.12, solta: 0.12 });

  // O degrau: tímpano e um pulso surdo, no segundo exato de cada número.
  const pele = (i: number) => {
    const b = escada[i]![1];
    return b.endsWith('1') ? oitava(b, 1) : b.endsWith('3') ? oitava(b, -1) : b;
  };
  escada.forEach((_, i) => {
    q.toca('timpano', pele(i), em(i), 1.2, forca[i]! * 0.85 * peso);
    q.toca('pulso', pele(i), em(i), 0.5, 0.25 + forca[i]! * 0.5);
    // Coração por baixo: o segundo tempo do passo, cada vez mais perto.
    if (i >= n - 8 && i < n - 3) q.toca('timpano', pele(i), em(i) + 0.5, 0.5, forca[i]! * 0.4 * peso);
  });
  // Pizzicato que apressa: dois por segundo, depois quatro, com as notas do acorde.
  for (let i = Math.max(0, n - 6); i < n; i++) {
    const vezes = i < n - 4 ? 2 : 4;
    const notas = cordas(i);
    for (let k = 0; k < vezes; k++) {
      const t = em(i) + k / vezes;
      if (t > fim - 0.05) break;
      const nota = notas[(k * 2 + i) % notas.length]!;
      if (i < n - 2) q.toca('pizz', oitava(nota, -1), t, 0.2, forca[i]! * (k ? 0.55 : 0.8), { lado: k % 2 ? 0.3 : -0.1 });
      q.toca('saltado', oitava(nota, -1), t, 0.11, forca[i]! * (k ? 0.5 : 0.75), { dobra: true });
    }
  }
  // Coro de boca fechada a partir do seis; no um, a boca abre.
  const coro = escada.map((_, i) => i).filter((i) => i >= n - 6);
  q.coral('coro', coro.map((i) => [em(i), cordas(i).slice(0, 4).join(' '), forca[i]! * 0.62]), fim, { ataque: 0.5, solta: 0.1 });
  q.toca('coroA', cordas(n - 1).slice(1).join(' '), -1, 1 + fim, 0.5 * peso, { curva: [[0, 0.3], [1, 1]], ataque: 0.3, solta: 0.08 });

  // Trompas em uma linha que sobe por dentro do acorde.
  if (n >= 5) for (let i = n - 5; i < n; i++) q.toca('trompa', cordas(i)[1]!, em(i), i === n - 1 ? 1 + fim : 0.98, forca[i]! * 0.62 * peso, { curva: [[0, 0.6], [1, 1]], ataque: 0.1 });
  else q.toca('trompa', cordas(n - 1)[1]!, -1, 1 + fim, 0.5 * peso, { curva: [[0, 0.35], [1, 1]], ataque: 0.2 });
  q.toca('trombone', cordas(n - 1).slice(0, 2).map((x) => oitava(x, -1)).join(' '), -1, 1 + fim, 0.62 * peso, { curva: [[0, 0.3], [1, 1]], ataque: 0.12, solta: 0.08 });
  if (peso === 1) q.toca('trompete', cordas(n - 1).slice(2, 4).join(' '), -1, 1 + fim, 0.55, { curva: [[0, 0.2], [1, 1]], ataque: 0.2, solta: 0.07 });

  // Os três últimos: trinado no alto e rufo que empurra.
  const topo = cordas(n - 1).at(-1)!;
  const [t2, t1] = [cordas(n - 3).at(-1)!, cordas(n - 2).at(-1)!];
  for (const [i, nota, v] of [[n - 3, t2, 0.2], [n - 2, t1, 0.3], [n - 1, topo, 0.42]] as const) {
    q.toca('violinos', oitava(nota, altura(nota) < 82 ? 1 : 0), em(i), i === n - 1 ? 1 + fim : 1, v, { trilo: 1, curva: [[0, 0.7], [1, 1]], ataque: 0.12, solta: 0.07, lado: -0.2, fora: true });
  }
  q.rufo('timpano', pele(n - 3), -2.5, -2, [0.1 * peso, 0.16 * peso]);
  q.rufo('timpano', pele(n - 1), -2, fim, [0.16 * peso, 0.62 * peso]);

  // Harmônicos: vidro bem alto, um por degrau, e um fio de harmônica que nunca para.
  escada.forEach((_, i) => {
    const nota = cordas(i).at(-1)!;
    q.toca('vidro', oitava(nota, altura(nota) < 72 ? 2 : 1), em(i), 0.9, 0.14 + forca[i]! * 0.22, { lado: i % 2 ? 0.45 : -0.45 });
  });
  if (inteiro) q.coral('armonica', [[-9, 'D6', 0.16], [-6, 'D6', 0.2]], -4, { lado: 0, ataque: 1.4, solta: 1.2, fora: true });
  else {
    // Quem chega depois não ouviu a contagem: um arpejo de harpa abre a porta.
    cordas(0).forEach((x, i) => q.toca('harpa', x, em(0) + 0.02 + i * 0.07, 1.4, 0.4 + i * 0.03));
    q.toca('sino', oitava(escada[0]![1], 1), em(0), 2, 0.3);
  }
  // O respiro: tudo se cala, sobra um fio de sala, e o prato puxa o ar.
  q.cortar(fim, 0.07, 0.16);
  q.ruido('puxada', 0, 0.62 * peso, { sala: 0.2, corte: 11000, atravessa: true });
}

/** Desfazer uma fase: nada de contagem. Um acorde que se inclina e uma harpa. */
function suspirar(p: Pauta, dura: number) {
  const q = p.segundos();
  q.harmonia(`${-dura} D5`);
  q.coral('violas', [[-dura, 'D3 A3 D4', 0.05], [-1, 'D3 A3 D4', 0.24]], -0.1, { ataque: 1, solta: 0.6 });
  q.linha('harpa', 'D4:.34 A4 D5 A5', -1.5, [0.2, 0.32], { lado: -0.2 });
}
