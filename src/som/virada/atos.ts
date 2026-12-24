import type { Hora } from '@/nucleo/tipos';
import type { NomeDoAto } from '@/virada/roteiro';
import { golpear } from './golpe';
import { altura, type Curva, type Expressao, type Pauta } from './pauta';

type Linha = readonly [batida: number, notas: string, dinamica: number];
/** Fica com as vozes de `a` até `b` (sem contar `b`) de um coral escrito inteiro. */
const vozes = (linhas: readonly Linha[], a: number, b = 9): Linha[] => linhas.map(([t, n, v]) => [t, n.split(' ').slice(a, b).join(' '), v]);
const partes = (t: string) => t.trim().split(/\s+/);
const sobe = (nota: string, oitavas: number) => nota.replace(/-?\d$/, (n) => String(Number(n) + oitavas));
const CRESCE: Curva = [[0, 0.35], [1, 1]];
const MORRE: Curva = [[0, 1], [0.3, 0.6], [1, 0.08]];

interface Motivo {
  melodia: string;
  baixo: string;
  /** Um acorde de miolo por nota, do grave ao agudo. */
  miolo: readonly string[];
  /** Quem canta: naipe, oitavas acima da melodia escrita, intensidade. */
  cantam: readonly (readonly [Parameters<Pauta['toca']>[0], number, number, Expressao?])[];
  /** Quem segura o miolo. */
  seguram: readonly (readonly [Parameters<Pauta['toca']>[0], number, number, number])[];
  v: number;
  /** O miolo se cala nesta batida, para outro acorde entrar sob a mesma nota. */
  cala?: number;
  /** Batidas da última nota. */
  final: number;
  timpano?: number;
}
/** O motivo do prêmio, nota por nota em cima das marcas do roteiro. */
function motivo(p: Pauta, m: Motivo) {
  const melodia = partes(m.melodia);
  const baixo = partes(m.baixo);
  const em = melodia.map((_, i) => p.marca('motivo', i));
  const fim = em.at(-1)! + m.final;
  melodia.forEach((nota, i) => {
    const ultima = i === melodia.length - 1;
    const dur = ultima ? m.final : em[i + 1]! - em[i]!;
    const curva: Curva = ultima ? MORRE : [[0, 1], [1, 0.82]];
    for (const [voz, oit, forca, e] of m.cantam) p.toca(voz, sobe(nota, oit), em[i]!, dur * 0.985, m.v * forca, { curva, ataque: 0.018, ...e });
    p.toca('baixos', baixo[i]!, em[i]!, dur, m.v * 0.85, { curva, ataque: 0.03, solta: 0.3, lado: 0 });
    if (m.timpano) p.toca('timpano', altura(baixo[i]!) < 38 ? sobe(baixo[i]!, 1) : baixo[i]!, em[i]!, dur, m.timpano * (i % 2 ? 0.7 : 1));
  });
  const linhas = m.miolo.map((n, i): Linha => [em[i]!, n, m.v * (0.86 + 0.035 * i)]);
  for (const [voz, a, b, forca] of m.seguram) {
    const antes = [...linhas.slice(0, -1), ...(m.cala ? [[m.cala, '', linhas.at(-2)![2]] as Linha] : [])];
    p.coral(voz, vozes(antes, a, b).map(([t, n, v]) => [t, n, v * forca]), em.at(-1)!, { ataque: 0.05, solta: 0.25 });
    p.toca(voz, vozes([linhas.at(-1)!], a, b)[0]![1], em.at(-1)!, m.final, m.v * forca, { curva: MORRE, ataque: 0.06, solta: 1.2 });
  }
  return { em, fim };
}

/** Vinte e três notas, da cauda ao olho. Quatro ondas, cada uma nascendo mais alto que a anterior; no fim, lá, fá sustenido, sol. */
const ESTRELAS = partes('D4 G4 A4 Bb4 G4 Bb4 C5 D5 F5 D5 Eb5 G5 F5 A5 Bb5 C6 D6 Eb6 F6 G6 A6 F#6 G6');

function acender(p: Pauta) {
  p.harmonia('0 Gm | 2 Gm9 | 4 Ebmaj7 | 6 Bb/D | 7 Cm7 | 8 F/A | 9 Bb | 10 Cm7/Eb | 11 D7 | 12 Gm | 13.5 Gm/Bb | 14 Cm7 | 15 Eb | 16 Gmadd9');
  golpear(p, 0, { baixo: 'G1', metais: 'G2 D3 G3 Bb3 D4', cordas: 'G3 D4 Bb4 D5 G5', coro: 'G3 D4 G4 Bb4', brilho: 'G6 D6 Bb5 A5 G5', peso: 0.94, dura: 1.5, resta: 0.05 });

  ESTRELAS.slice(0, -1).forEach((nota, i) => {
    const em = p.marca('estrela', i);
    const u = i / 22;
    const lado = Math.sin(i * 1.3) * 0.45;
    // Os apoios de cada onda pesam mais que as passagens.
    const peso = (i % 4 === 0 ? 1.1 : i % 2 ? 0.88 : 0.95) * (0.56 + 0.36 * u);
    p.toca('vidro', nota, em, 2.4, peso, { lado });
    p.toca('celesta', nota, em, 1.2, peso * 0.72, { lado: lado * 0.6 });
    p.toca('harpa', sobe(nota, i < 8 ? 0 : -1), em, 1.6, peso * 0.8, { lado: 0 });
    if (i > 13) p.toca('flauta', nota, em, i === 21 ? 0.95 : 0.24, 0.2 + 0.4 * u, { ataque: 0.02, solta: 0.12 });
  });
  // A outra mão responde entre uma estrela e outra.
  const mao: Linha[] = [
    [2, 'G2', 0.42], [2.75, 'D3', 0.26], [3.25, 'Bb3', 0.24], [4, 'Eb2', 0.42], [4.25, 'Bb2', 0.26], [4.75, 'G3', 0.24], [5.25, 'Bb3', 0.24], [5.75, 'D4', 0.22], [6, 'D3', 0.42],
    [6.25, 'Bb3', 0.26], [6.75, 'F4', 0.24], [7, 'C3', 0.42], [7.25, 'G3', 0.27], [7.75, 'Eb4', 0.26], [8, 'A2', 0.46], [8.25, 'F3', 0.3], [8.75, 'C4', 0.3], [9, 'Bb2', 0.5], [9.25, 'F3', 0.34],
    [10, 'Eb3', 0.54], [11, 'D3', 0.6], [11.25, 'A3', 0.44], [11.5, 'C4', 0.48], [11.625, 'F#4', 0.5], [11.75, 'A4', 0.54], [11.875, 'C5', 0.58],
  ];
  for (const [t, n, v] of mao) p.toca('harpa', n, t, 1.4, v, { lado: 0.15 });

  const arcos: Linha[] = [
    [4, 'Eb3 Bb3 D4 G4', 0.09], [6, 'D3 Bb3 D4 F4', 0.15], [7, 'C3 Bb3 Eb4 G4', 0.2], [8, 'A2 C4 F4 A4', 0.29], [9, 'Bb2 D4 F4 Bb4', 0.4], [10, 'Eb3 C4 G4 C5', 0.52], [11, 'D3 C4 A4 D5', 0.7],
  ];
  p.coral('celos', vozes(arcos, 0, 1), 11.9, { ataque: 0.35, solta: 0.2 });
  p.coral('violas', vozes(arcos, 1, 3), 11.9, { ataque: 0.35, solta: 0.2 });
  p.coral('violinos', vozes(arcos, 3), 11.9, { ataque: 0.35, solta: 0.2 });
  p.coral('baixos', arcos.slice(3).map(([t, n, v]) => [t, sobe(partes(n)[0]!, -1), v]), 11.9, { ataque: 0.15, solta: 0.2, lado: 0 });
  p.coral('coro', vozes(arcos.slice(3), 1).map(([t, n, v]) => [t, n, v * 0.8]), 11.9, { ataque: 0.4, solta: 0.25 });
  p.linha('trompa', 'A3:1 Bb3 C4 D4:.9', 8, [0.16, 0.56], { ataque: 0.12, curva: [[0, 0.75], [1, 1]] });
  p.rufo('timpano', 'D3', 10.2, 11.85, [0.05, 0.5]);
  p.ruido('puxada', 12, 0.5, { sala: 0.3, corte: 11000 });

  golpear(p, p.marca('motivo'), { baixo: 'G1', metais: 'G2 D3 G3 Bb3', cordas: 'G3 D4 Bb4 D5 G5', coro: 'G3 D4 Bb4', brilho: 'G6 D6 Bb5 G5', peso: 0.72, dura: 1.45, resta: 0.3 });
  const { em } = motivo(p, {
    melodia: 'G4 D5 C5 Eb5 D5', baixo: 'G2 Bb2 C3 Eb2 G2', miolo: ['D3 G3 Bb3 D4', 'D3 G3 Bb3 D4', 'Eb3 G3 Bb3 Eb4', 'G3 Bb3 Eb4 G4', 'D3 Bb3 D4 A4'],
    cantam: [['trompa', 0, 1], ['trompete', 0, 0.62], ['violinos', 1, 0.95], ['violinos', 0, 0.7, { lado: 0.1, dobra: true }], ['coroA', 0, 0.72], ['celesta', 2, 0.5], ['vidro', 1, 0.55]],
    seguram: [['trombone', 0, 2, 0.6], ['celos', 0, 2, 0.75], ['violas', 2, 4, 0.7]], v: 1.15, final: 4.6, timpano: 0.72,
  });
  // O que sobra é a primeira onda, ao longe, voltando para o chão.
  const z = em[4]!;
  p.linha('vidro', 'D6:.75 Bb5 A5 G5:1 D5:2', z + 1.25, [0.3, 0.14], { lado: 0.3 });
  p.linha('harpa', 'G2:.5 D3 Bb3 D4 A4 D5', z, [0.5, 0.2], { lado: -0.2 });
}

function recolher(p: Pauta) {
  p.harmonia('0 Em | 1.5 Em7 | 3.5 D69 | 5.5 A13 | 7.5 B7sus4 | 11 Em | 12.5 G | 13 D/F# | 14 A | 15 Em9');
  golpear(p, 0, { baixo: 'E2', metais: 'E2 B2 E3 B3', cordas: 'E3 B3 E4 B4 E5', coro: 'E3 B3 E4 G4', brilho: 'B6 G6 F#6 E6 B5', peso: 0.62, dura: 1.6, resta: 0.08 });

  // Mi menor, ré, lá: três ondas de quatro vozes. Cada voz entra, fica, e a torre de terças cresce sem se atritar.
  const VOZES = partes('E3 G3 B3 E4 D4 F#4 A4 B4 C#5 E5 F#5 B5');
  // Para onde cada uma se recolhe: um acorde só, de mão fechada.
  const TAMPA = partes('A3 A3 B3 E4 E4 F#4 F#4 A4 B4 B4 A4 E5');
  const fecha = p.marca('recolhe');
  VOZES.forEach((nota, i) => {
    const em = p.marca('luz', i);
    const dur = fecha - em;
    const anda = (altura(TAMPA[i]!) - altura(nota)) as number;
    const lado = (i % 2 ? 1 : -1) * (0.75 - i * 0.045);
    const parte = (7.6 - em) / dur;
    p.toca('coro', nota, em, dur, 0.34 + i * 0.008, {
      lado, ataque: 0.16, solta: 0.05, trilha: [[0, 0], [parte, 0], [1, anda]], curva: [[0, 1], [0.25, 0.62], [parte, 0.55], [1, 1.25]],
    });
    p.ruido('sussurro', em - 0.04, 0.13, { lado, ritmo: 0.86 + (i % 5) * 0.07, variante: i % 2, sala: 0.3, corte: 5200, dur: 0.75 });
    p.toca('caixinha', sobe(nota, 1), em, 1.6, 0.62 + 0.012 * i, { lado: lado * 0.35 });
    p.toca('harpa', nota, em, 1.6, 0.34, { lado: lado * 0.5 });
  });
  p.linha('pizz', 'E2:1 B2 D2 A2 A2 E3 B2:.5 F#3 B2 F#3', 1.5, [0.42, 0.6], { lado: 0.1 });
  p.coral('celos', [[1.5, 'E2 E3', 0.12], [3.5, 'D2 D3', 0.16], [5.5, 'A2 E3', 0.2], [7.5, 'B2 B3', 0.26]], fecha, { ataque: 0.4, solta: 0.06 });
  p.coral('violinos', [[7.5, 'F#5 B5', 0.08]], fecha, { ataque: 0.8, solta: 0.05, curva: CRESCE });
  // A corda da caixa: dentes cada vez mais juntos.
  for (let t = 7.5, passo = 0.42; t < fecha - 0.08; t += passo, passo = Math.max(0.09, passo * 0.86)) p.ruido('escapamento', t, 0.16 + (t - 7.5) * 0.06, { variante: Math.round(t * 7) % 2, lado: 0.2, ritmo: 1.15 + (t - 7.5) * 0.12, sala: 0.2 });
  p.ruido('puxada', fecha, 0.2, { corte: 7000, sala: 0.1 });

  p.ruido('tampa', fecha, 0.95, { sala: 0.12, corte: 6000 });
  p.toca('pizz', 'B2 F#3 B3 E4 A4', fecha, 0.3, 0.8, { solta: 0.2 });
  p.toca('timpano', 'B2', fecha, 0.3, 0.42, { solta: 0.3 });
  p.cortar(fecha + 0.14, 0.09, 0.12);
  p.ruido('escapamento', 10.4, 0.2, { lado: 0.1, sala: 0.3 });

  const { em } = motivo(p, {
    melodia: 'E3 B3 A3 C#4 B3', baixo: 'E2 G2 F#2 A2 E2', miolo: ['B3 E4 G4', 'B3 D4 G4', 'A3 D4 F#4', 'A3 C#4 E4', 'G3 D4 F#4'],
    cantam: [['violoncelo', 0, 1, { ataque: 0.07, solta: 0.35 }], ['celesta', 2, 0.92], ['caixinha', 2, 0.8], ['harpa', 1, 0.6]],
    seguram: [['violas', 0, 2, 0.34], ['violinos', 2, 3, 0.34], ['coro', 0, 3, 0.26]], v: 0.8, final: 4.4,
  });
  // A caixa perde a corda: as mesmas notas, cada vez mais separadas.
  const z = em[4]!;
  p.linha('caixinha', 'E5:.75 B5:.95 A5:1.2 F#5:1.6 B5:2', z + 1, [0.42, 0.16], { lado: -0.15 });
  p.ruido('escapamento', z + 5.4, 0.07, { sala: 0.5 });
}

function badalar(p: Pauta) {
  // O dó sustenido do sino pertence a todos os acordes; quem anda é o chão, cromático, de dó sustenido a sol sustenido.
  p.harmonia('0 C#m | 1 C#mmaj7/C | 2 C#m7/B | 3 A#m7b5 | 4 Amaj7 | 5 C#m/G# | 6 Gdim7 | 7 F#m7 | 8 A/E | 9 Dmaj9 | 10 G#7sus4 | 11 G#7 | 13 C#m | 14.5 C#m/E | 15 F#m7 | 16 D | 17 C#madd9');
  golpear(p, 0, { baixo: 'C#2', metais: 'C#2 G#2 C#3 E3', cordas: 'C#3 G#3 E4 G#4 C#5', coro: 'C#3 G#3 C#4 E4', brilho: 'G#6 E6 C#6 G#5', peso: 0.88, dura: 0.92, resta: 0.3 });

  for (let i = 0; i < 12; i++) {
    const em = p.marca('sino', i);
    const u = i / 11;
    // O último é outro sino, maior, na dominante.
    if (i === 11) p.toca('catedralMaior', 'G#2', em, 5, 1);
    else p.toca('catedral', 'C#3', em, 5, i ? 0.6 + 0.3 * u : 0.8, { lado: i % 2 ? 0.12 : -0.12 });
    if (i > 5) p.toca('sino', i === 11 ? 'G#4' : i % 2 ? 'C#5' : 'E4', em, 3, 0.2 + 0.25 * u, { lado: i % 2 ? 0.5 : -0.5 });
    p.toca('timpano', partes('C#3 C3 B2 A#2 A2 G#2 G2 F#2 E3 D3 G#2 G#2')[i]!, em, 1, 0.26 + 0.4 * u * u);
  }
  // O escapamento não se importa com nada disso.
  for (let t = 0.5; t < 20.6; t += 0.5) p.ruido('escapamento', t, t > 13 ? 0.17 * Math.max(0.25, 1 - (t - 13) / 9) : 0.17, { variante: (t * 2) % 2, lado: (t * 2) % 2 ? 0.4 : 0.28, sala: 0.35 });

  const chao = partes('C#2 C2 B1 A#1 A1 G#1 G1 F#1 E2 D2 G#1 G#1');
  p.coral('baixos', chao.slice(1).map((n, i): Linha => [i + 1, n, 0.34 + 0.045 * i]), 12.9, { ataque: 0.06, solta: 0.16, lado: 0 });
  p.coral('celos', chao.slice(1).map((n, i): Linha => [i + 1, sobe(n, 1), 0.24 + 0.045 * i]), 12.9, { ataque: 0.08, solta: 0.16 });
  chao.slice(1).forEach((n, i) => p.toca('pizz', sobe(n, 1), i + 1, 0.4, 0.4 + 0.03 * i, { dobra: true }));
  // Cinco compassos de véu parado em cima; o violoncelo sozinho sobe contra o baixo que desce.
  p.coral('violinos', [[1, 'E4 G#4', 0.1], [5, 'E4 G#4', 0.16]], 6, { ataque: 0.7, solta: 0.3 });
  p.linha('violoncelo', 'G#3:1.5 B3:.5 C#4:1 E4 G#4', 1, [0.4, 0.62], { liga: 0.05 });

  const coro: Linha[] = [
    [6, 'A#3 C#4 E4 A#4', 0.22], [7, 'A3 C#4 F#4 C#5', 0.32], [8, 'A3 C#4 E4 E5', 0.44], [9, 'A3 C#4 F#4 F#5', 0.58], [10, 'G#3 C#4 F#4 F#5', 0.7], [11, 'G#3 C4 F#4 D#5', 0.82],
  ];
  p.coral('coro', coro, 12.9, { ataque: 0.3, solta: 0.2 });
  p.coral('coroA', coro.slice(2).map(([t, n, v]) => [t, n, v * 0.8]), 12.9, { ataque: 0.25, solta: 0.2 });
  p.coral('violinos', vozes(coro, 2).map(([t, n, v]) => [t, n, v * 0.85]), 12.9, { ataque: 0.2, solta: 0.15 });
  p.coral('violas', vozes(coro, 0, 2).map(([t, n, v]) => [t, n, v * 0.8]), 12.9, { ataque: 0.2, solta: 0.15 });
  p.coral('trompa', vozes(coro.slice(3), 0, 3).map(([t, n, v]) => [t, n, v * 0.7]), 12.9, { ataque: 0.15, solta: 0.15 });
  p.rufo('timpano', 'G#2', 11.3, 12.85, [0.1, 0.62]);
  p.ruido('puxada', 13, 0.55, { sala: 0.3, corte: 10000 });

  golpear(p, p.marca('motivo'), { baixo: 'C#2', metais: 'C#2 G#2 C#3 E3', cordas: 'C#3 G#3 E4 G#4 C#5', coro: 'C#3 G#3 C#4 E4', brilho: 'G#6 E6 C#6', peso: 0.74, dura: 1.45, resta: 0.3 });
  const { em } = motivo(p, {
    melodia: 'C#3 G#3 F#3 A3 G#3', baixo: 'C#2 E2 F#1 D2 C#2', miolo: ['G#3 C#4 E4', 'G#3 C#4 E4', 'A3 C#4 E4', 'A3 D4 F#4', 'G#3 C#4 E4'],
    cantam: [['trombone', 0, 1], ['trompa', 1, 0.95], ['coroA', 1, 0.9], ['coro', 0, 0.8], ['violinos', 2, 0.6], ['celos', 0, 0.8], ['sino', 2, 0.55], ['harpa', 1, 0.7]],
    seguram: [['violas', 0, 3, 0.7], ['trombone', 0, 2, 0.4]], v: 1.15, final: 4.8, timpano: 0.7,
  });
  p.toca('catedral', 'C#3', em[0]!, 6, 0.7);
  p.toca('catedral', 'C#3', em[4]!, 6, 0.62);
  p.toca('violinos', 'D#5', em[4]!, 4.6, 0.32, { curva: MORRE, ataque: 0.5 });
}

function selar(p: Pauta) {
  p.harmonia('0 D5 | 1 Ebmaj7/D | 2.5 D5 | 4 Gm/D | 5.2 Eb/D | 6.4 Dm | 8.4 Dm | 11.5 D5 | 13.5 Gm/D | 14.5 Eb/D | 15.5 D5');
  golpear(p, 0, { baixo: 'D2', metais: 'D2 A2 D3 A3', cordas: 'D3 A3 D4 A4 D5', coro: 'D3 A3 D4', brilho: 'A6 F6 D6 A5', peso: 0.86, dura: 1.3, resta: 0.2 });
  // O fogo se fecha: o acorde frígio sobe por dentro e a cera chia.
  const lacre = p.marca('selo');
  p.coral('violas', [[1, 'G3 Bb3 Eb4', 0.2], [2, 'G3 Bb3 Eb4', 0.62]], lacre - 0.06, { ataque: 0.4, solta: 0.06, fora: true });
  p.toca('trompa', 'Eb3 Bb3', 1.2, lacre - 1.28, 0.5, { curva: CRESCE, ataque: 0.3, solta: 0.06, fora: true });
  p.toca('baixos', 'D2', 1, lacre - 1.04, 0.5, { curva: CRESCE, lado: 0 });
  p.rufo('timpano', 'D3', 1.1, lacre - 0.1, [0.08, 0.5]);
  p.ruido('chama', 0.9, 0.5, { corte: 6500, sala: 0.2, dur: 2.6 });

  p.ruido('carimbo', lacre, 1.25, { ritmo: 0.82, corte: 5200, sala: 0.4 });
  p.ruido('impacto', lacre, 0.8, { sala: 0.3, corte: 2600 });
  p.ruido('gongo', lacre, 0.34, { sala: 0.5, corte: 3000 });
  p.toca('timpano', 'D3', lacre, 2, 0.95);
  p.toca('sub', 'D2', lacre, 2, 0.8);
  p.toca('trombone', 'D2 A2', lacre, 0.9, 0.95, { curva: MORRE, ataque: 0.015, solta: 0.5 });
  p.toca('baixos', 'D2', lacre, 1.4, 0.9, { curva: MORRE, ataque: 0.012, solta: 0.6, lado: 0 });
  p.toca('coro', 'D3 A3', lacre, 1.6, 0.6, { curva: MORRE, ataque: 0.03, solta: 0.8 });

  // As estrelas ao contrário: as mesmas vinte e três notas, que em ré frígio são outra história. Cada uma apaga mais baixo e mais desafinada.
  const volta = [...ESTRELAS].reverse().map((n) => n.replace('F#', 'F'));
  volta.forEach((nota, i) => {
    const em = p.marca('apaga', i);
    const u = i / 22;
    const lado = Math.sin(i * 1.3) * 0.5;
    const cai: Curva = [[0, -0.08 * u], [1, -0.25 - 1.1 * u]];
    p.toca('vidro', nota, em, 0.9, 0.6 - 0.34 * u, { lado, solta: 0.9, trilha: cai });
    if (i % 3 !== 2) p.toca('celesta', nota, em, 0.5, 0.42 - 0.26 * u, { lado: -lado, solta: 0.6, trilha: cai });
    if (i % 2 === 0) p.toca('harpa', sobe(nota, -1), em, 0.7, 0.44 - 0.2 * u, { lado: 0, solta: 0.7 });
  });
  const some: Linha[] = [[4, 'D3 G3 Bb3 D4', 0.34], [5.2, 'D3 G3 Bb3 Eb4', 0.24], [6.4, 'D3 F3 A3 D4', 0.13]];
  p.coral('celos', vozes(some, 0, 2), 7.36, { ataque: 0.35, solta: 0.08 });
  p.coral('violas', vozes(some, 2), 7.36, { ataque: 0.35, solta: 0.08, fora: true });
  p.coral('baixos', [[4, 'D2', 0.34], [6.4, 'D2', 0.12]], 7.36, { ataque: 0.3, solta: 0.08, lado: 0 });
  p.cortar(p.marca('silencio'), 0.05, 0);

  const u = p.marca('uivo');
  const dura = p.peca.r.marcas.find((m) => m.tipo === 'uivo')!.ate! / p.peca.r.batida - u;
  // Sobe em arco, encosta no meio tom de cima, volta, e se desfaz para baixo.
  const arco: Curva = [[0, -7], [0.1, -5.2], [0.26, 0], [0.44, 0], [0.54, 1], [0.64, 1], [0.73, 0], [0.86, -0.5], [1, -5]];
  const folego: Curva = [[0, 0.25], [0.26, 0.85], [0.55, 1], [0.78, 0.62], [1, 0.12]];
  p.toca('uivo', 'A4', u, dura, 0.62, { trilha: arco, curva: folego, longe: 0.8, solta: 0.9, fora: true });
  p.toca('violoncelo', 'A3', u, dura, 0.36, { trilha: arco, curva: folego, longe: 0.35, ataque: 0.4, solta: 0.7, fora: true });
  // De outro morro, alguém responde.
  p.toca('uivo', 'F4', u + 1.5, dura * 0.72, 0.26, { trilha: [[0, -5], [0.3, 0], [0.62, 0], [1, -4]], curva: folego, longe: 1, lado: 0.7, fora: true });
  p.ruido('vento', u - 0.1, 0.1, { ritmo: 0.62, corte: 620, sala: 0.8, dur: 11.5 });
  p.toca('bordao', 'D2', u + 0.6, 10.6, 0.3, { curva: [[0, 0.2], [0.3, 0.8], [0.7, 1], [1, 0.3]], ataque: 1.6, solta: 1.6 });

  // O motivo quebrado: cada nota em outra mão, e a última quase não chega.
  const m = [0, 1, 2, 3, 4].map((i) => p.marca('motivo', i));
  const mel = partes('D3 A3 G3 Bb3 A3');
  const forca = [0.62, 0.46, 0.5, 0.4, 0.3];
  m.forEach((em, i) => {
    p.toca('harpa', mel[i]!, em, 2, forca[i]!, { lado: -0.3 + i * 0.12, longe: 0.4 });
    p.toca('vidro', sobe(mel[i]!, 2), em, 2.4, forca[i]! * 0.62, { lado: 0.35 - i * 0.15, longe: 0.5, trilha: i === 3 ? [[0, 0], [1, -0.4]] : undefined });
    if (i !== 1) p.toca('celesta', sobe(mel[i]!, 1), em, 1.2, forca[i]! * 0.5, { longe: 0.6 });
  });
  p.toca('timpano', 'D3', m[0]!, 2, 0.26, { longe: 0.4 });
  p.coral('celos', [[m[0]!, 'D3 A3', 0.1], [m[2]!, 'D3 Bb3', 0.14], [m[4]!, 'D3 A3', 0.08]], m[4]! + 3.4, { ataque: 0.7, solta: 1.2 });
  p.toca('armonica', 'Eb5', m[4]! + 1.4, 3, 0.13, { ataque: 1.3, solta: 1.6, longe: 0.6, fora: true });
}

function romper(p: Pauta) {
  p.harmonia('0 D5 | 1 Dm~eolio | 4 Bb~eolio | 6 C~eolio | 7 A7/C# | 8 D | 10 D | 11.5 D/F# | 12 G | 13 Em7 | 13.5 A9sus4 | 14 Dadd9');
  golpear(p, 0, { baixo: 'D2', metais: 'D2 A2 D3', cordas: 'D3 A3 D4 A4 D5', coro: 'D3 A3 D4', brilho: 'D6 A5 D5', peso: 0.78, dura: 1.6, resta: 0.12 });

  // O motor: arco curto e pizzicato, primeiro em colcheias, depois em semicolcheias.
  const figuras = ['', 'D3 A3 F3 A3', 'D3 A3 F3 A3', 'D3 A3 F3 A3', 'Bb2 F3 D4 F3', 'Bb2 F3 D4 F3', 'C3 G3 E4 G3', 'C#3 A3 E4 G3'];
  for (let b = 1; b < 8; b++) {
    const notas = partes(figuras[b]!);
    const vezes = b < 4 ? 2 : 4;
    for (let k = 0; k < vezes; k++) {
      const nota = notas[vezes === 2 ? (b % 2) * 2 + k : k]!;
      const v = (0.26 + 0.07 * b) * (k ? 0.74 : 1);
      p.toca('saltado', nota, b + k / vezes, 0.13, v, { lado: 0.25 });
      if (vezes === 2 || k % 2 === 0) p.toca('pizz', nota, b + k / vezes, 0.3, v * 0.9, { dobra: true });
      if (b > 4) p.toca('saltado', sobe(nota, 1), b + k / vezes, 0.13, v * 0.7, { lado: -0.3, dobra: true });
    }
    p.toca('timpano', b < 4 ? 'D3' : b < 6 ? 'Bb2' : b < 7 ? 'C3' : 'A2', b, 0.8, 0.2 + b * 0.055);
  }
  p.coral('baixos', [[1, 'D2', 0.24], [4, 'Bb1', 0.42], [6, 'C2', 0.6], [7, 'C#2', 0.72]], 7.94, { ataque: 0.1, solta: 0.12, lado: 0 });

  // O fogo: uma subida em cânone. Violoncelos na cauda, violinos um tempo depois, flautas chegando à cabeça.
  p.linha('celos', 'D3:.5 E3 F3 A3 Bb3 C4 D4 F4 E4 G4 A4 C#5', 2, [0.42, 0.8], { ataque: 0.05, solta: 0.12, liga: 0.05 });
  p.linha('violas', 'D3:.5 E3 F3 A3 Bb3 C4 D4 F4 E4 G4 A4 C#5', 2, [0.32, 0.7], { ataque: 0.05, solta: 0.12, liga: 0.05, dobra: true });
  p.linha('trompa', 'D3:.5 E3 F3 A3 Bb3 C4 D4 F4 E4 G4 A4 C#5', 2, [0.2, 0.62], { ataque: 0.04, solta: 0.1, liga: 0.03 });
  p.linha('violinos', 'D4:.5 E4 F4 A4 Bb4 C5 D5 E5 G5 A5', 3, [0.36, 0.86], { ataque: 0.05, solta: 0.12, liga: 0.05 });
  p.linha('flauta', 'D5:.5 F5 C5:.25 D5 E5 G5 A5 C#6 E6 G6', 5, [0.4, 0.8], { ataque: 0.02, solta: 0.08, liga: 0.02 });
  p.linha('violinos', 'C5:.25 D5 E5 G5 A5 C#6 E6 G6', 6, [0.4, 0.8], { ataque: 0.02, solta: 0.08, liga: 0.02, lado: 0.1 });
  p.linha('celesta', 'C6:.25 D6 E6 G6 A5 C#6 E6 G6', 6, [0.3, 0.6]);
  const coro: Linha[] = [[4, 'Bb3 D4 F4', 0.2], [6, 'C4 E4 G4', 0.4], [7, 'C#4 E4 A4', 0.62]];
  p.coral('coro', coro, 7.94, { ataque: 0.4, solta: 0.12 });
  p.coral('coroA', [[6, 'E4 G4 C5', 0.34], [7, 'E4 A4 C#5', 0.55]], 7.94, { ataque: 0.3, solta: 0.1 });
  p.coral('trombone', [[4, 'Bb2 F3', 0.24], [6, 'C3 G3', 0.42], [7, 'C#3 A3', 0.62]], 7.94, { ataque: 0.1, solta: 0.1 });
  p.toca('trompete', 'A4 C#5', 7, 0.92, 0.6, { curva: CRESCE, ataque: 0.08, solta: 0.07 });
  partes('A3 B3 C#4 D4 E4 F#4 G4 A4 B4 C#5 D5 E5 F#5 G5 A5 B5 C#6 D6 E6 G6').forEach((n, i) => p.toca('harpa', n, 7 + i * 0.047, 0.8, 0.3 + i * 0.018, { lado: -0.5 + i * 0.05 }));
  p.rufo('timpano', 'A2', 6.4, 7.9, [0.1, 0.7]);
  p.ruido('puxada', 8, 0.75, { sala: 0.3, corte: 12000 });

  // O olho.
  const olho = p.marca('olho');
  golpear(p, olho, {
    baixo: 'D2', metais: 'D2 A2 D3 F#3 A3', trompetes: 'F#4 A4 D5', cordas: 'D3 A3 D4 F#4 A4 D5 F#5', coro: 'D4 F#4 A4 D5', brilho: 'A6 F#6 D6 A5 F#5 D5', peso: 1, dura: 1.95, resta: 0.5,
  });
  p.toca('violinos', 'F#6 A6', olho, 1.95, 0.4, { curva: [[0, 0.5], [0.4, 1], [1, 0.8]], ataque: 0.08 });
  p.linha('trompa', 'A3:.5 D4 F#4:.9', olho + 0.5, [0.5, 0.75], { ataque: 0.05 });
  partes('D4 F#4 A4 D5 F#5 A5 D6 F#6 A6 F#6 D6 A5').forEach((n, i) => p.toca('harpa', n, olho + 0.5 + i * 0.125, 1, 0.5, { lado: -0.4 + i * 0.07 }));
  p.rufo('timpano', 'A2', olho + 1.1, olho + 1.92, [0.2, 0.62]);

  golpear(p, p.marca('motivo'), { baixo: 'D2', metais: 'D2 A2 D3 F#3', cordas: 'D3 A3 F#4 A4 D5', coro: 'D4 F#4 A4', brilho: 'A6 F#6 D6', peso: 0.74, dura: 1.45, resta: 0.4 });
  const { em } = motivo(p, {
    melodia: 'D4 A4 G4 B4 A4', baixo: 'D2 F#2 G2 E2 D2', miolo: ['A3 D4 F#4 A4', 'A3 D4 F#4 A4', 'B3 D4 G4 B4', 'B3 E4 G4 B4', 'A3 D4 F#4 E5'],
    cantam: [['trompete', 1, 0.78], ['trompa', 0, 1], ['violinos', 1, 0.9], ['violinos', 2, 0.55], ['coroA', 1, 0.7], ['coroA', 0, 0.6, { dobra: true }], ['celesta', 2, 0.6]],
    seguram: [['violas', 0, 2, 0.75], ['celos', 0, 1, 0.8], ['violinos', 2, 4, 0.55], ['trombone', 0, 1, 0.6]], v: 1.2, final: 5, timpano: 0.82,
  });
  // Meio compasso de dominante suspensa antes de pousar.
  p.toca('baixos', 'A1', em[3]! + 0.5, 0.48, 0.8, { ataque: 0.03, solta: 0.1, lado: 0 });
  p.toca('timpano', 'A2', em[3]! + 0.5, 0.5, 0.6);
  p.linha('harpa', 'D3:.25 A3 D4 F#4 A4 E5 F#5 A5 D6 E6 F#6 A6', em[4]!, [0.6, 0.3], { lado: -0.1 });
  p.linha('vidro', 'A6:.75 F#6 E6 D6:1 A5:2', em[4]! + 1.5, [0.36, 0.16], { lado: 0.3 });
}

function amanhecer(p: Pauta) {
  p.harmonia('0 G | 1 G | 2 A/G | 3 D/F# | 4 Em9 | 5 Bm7 | 6 A/C# | 7 Dadd9 | 8 G | 9.5 G/B | 10 A/C# | 11 Em7 | 12 G/D | 13 D7~jonio | 14 G');
  golpear(p, 0, { baixo: 'G1', metais: 'G2 D3 G3 B3', cordas: 'G3 D4 B4 D5 G5', coro: 'D4 G4 B4', brilho: 'D7 B6 G6 F#6 D6', peso: 0.78, dura: 1.3, resta: 0.1 });

  // O sol: uma subida só, sete acordes, sem um degrau para trás.
  const arcos: Linha[] = [
    [1, 'D4 G4 B4', 0.13], [2, 'E4 A4 C#5', 0.18], [3, 'D4 A4 D5', 0.25], [4, 'E4 B4 D5 F#5', 0.34], [5, 'F#4 B4 D5 F#5', 0.45], [6, 'E4 C#5 E5 A5', 0.58], [7, 'F#4 D5 E5 A5', 0.76],
  ];
  p.coral('violas', vozes(arcos, 0, 2), 7.95, { ataque: 0.3, solta: 0.15 });
  p.coral('violinos', vozes(arcos, 2), 7.95, { ataque: 0.3, solta: 0.15 });
  p.coral('coro', vozes(arcos.slice(2), 0, 3).map(([t, n, v]) => [t, n, v * 0.8]), 7.95, { ataque: 0.35, solta: 0.15 });
  p.coral('coroA', vozes(arcos.slice(5), 0, 4).map(([t, n, v]) => [t, n, v * 0.8]), 7.95, { ataque: 0.3, solta: 0.12 });
  const chao: Linha[] = [[1, 'G2', 0.2], [2, 'G2', 0.24], [3, 'F#2', 0.3], [4, 'E2', 0.36], [5, 'B1', 0.48], [6, 'C#2', 0.6], [7, 'D2', 0.76]];
  p.coral('baixos', chao, 7.95, { ataque: 0.12, solta: 0.12, lado: 0 });
  p.coral('celos', chao.map(([t, n, v]) => [t, sobe(n, 1), v * 0.8]), 7.95, { ataque: 0.15, solta: 0.12 });
  // Ondas de harpa: cada acorde sobe e volta.
  arcos.forEach(([t, n, v], b) => {
    const [a, c, d] = partes(n) as [string, string, string];
    [sobe(a, -1), sobe(c, -1), a, c, d, sobe(a, 1), d, c].forEach((nota, i) => p.toca('harpa', nota, t + i * 0.125, 0.9, 0.24 + v * 0.45 - (i % 4 ? 0.05 : 0), { lado: -0.5 + i * 0.1 }));
    if (b > 2) for (let k = 0; k < 4; k++) p.toca('saltado', [a, c, a, d][k]!, t + k / 4, 0.14, v * (k ? 0.6 : 0.85), { lado: -0.2, dobra: true });
    p.toca('timpano', sobe(partes(chao[b]![1])[0]!, altura(chao[b]![1]) < 41 ? 1 : 0), t, 0.9, 0.12 + v * 0.55);
  });
  // Pássaros, depois a linha das trompas que leva à tônica: ré, mi, fá sustenido, sol.
  p.linha('flauta', 'B5:.25 A5 B5 D6 C#6:.5 A5 D6:.25 A5 D6 F#6 E6:.5 B5', 1.25, [0.2, 0.4], { ataque: 0.03, solta: 0.15 });
  p.linha('trompa', 'D4:1 E4 F#4:.95', 5, [0.42, 0.8], { ataque: 0.07, curva: [[0, 0.8], [1, 1]] });
  p.linha('trombone', 'B2:1 C#3 D3:.95', 5, [0.3, 0.7], { ataque: 0.07, curva: [[0, 0.8], [1, 1]] });
  p.linha('celesta', 'F#6:.25 D6 B5 F#6 A6 E6 C#6 A5 D6 E6 F#6 A6', 5, [0.26, 0.6]);
  p.toca('trompete', 'A4 D5', 7, 0.92, 0.55, { curva: CRESCE, ataque: 0.1, solta: 0.07 });
  p.rufo('timpano', 'D3', 6.2, 7.9, [0.08, 0.72]);
  p.ruido('puxada', 8, 0.75, { sala: 0.3, corte: 12000 });

  golpear(p, p.marca('motivo'), { baixo: 'G1', metais: 'G2 D3 G3 B3', cordas: 'G3 D4 B4 D5 G5', coro: 'D4 G4 B4 D5', brilho: 'D7 B6 G6 D6', peso: 0.76, dura: 1.45, resta: 0.4 });
  const { em } = motivo(p, {
    melodia: 'G4 D5 C#5 E5 D5 G5', baixo: 'G2 B2 C#3 E2 D2 G1', miolo: ['D4 G4 B4', 'D4 G4 B4', 'E4 A4 E5', 'D4 G4 B4', 'D4 G4 B4', 'D4 G4 B4'],
    cantam: [['trompete', 0, 0.85], ['trompa', 0, 0.95], ['trompa', -1, 0.6, { dobra: true }], ['violinos', 1, 0.92], ['violinos', 0, 0.6, { dobra: true, lado: 0.1 }], ['coroA', 0, 0.82], ['celesta', 2, 0.55], ['flauta', 1, 0.5]],
    seguram: [['violas', 0, 2, 0.7], ['violinos', 2, 3, 0.5], ['coro', 0, 3, 0.55]], v: 1.2, final: 5.6, timpano: 0.85, cala: p.marca('motivo', 4) + 1,
  });
  // O lídio cede: o dó sustenido vira dó natural, sétima da dominante, que quer descer e desta vez desce.
  const cad = em[4]! + 1;
  p.toca('trombone', 'D3 C4', cad, 0.96, 0.62, { curva: CRESCE, ataque: 0.06, solta: 0.08 });
  p.toca('violas', 'F#4 C5', cad, 0.96, 0.7, { curva: CRESCE, ataque: 0.06, solta: 0.08 });
  p.linha('violinos', 'D5:.125 E5 F#5 G5 A5 B5 C6 D6', cad, [0.4, 0.9], { ataque: 0.015, solta: 0.06, liga: 0.02 });
  partes('D4 E4 F#4 G4 A4 B4 C5 D5 E5 F#5 G5 A5 B5 C6 D6 E6 F#6 A6').forEach((n, i) => p.toca('harpa', n, cad + i * 0.053, 0.8, 0.4 + i * 0.02, { lado: -0.5 + i * 0.055 }));
  p.rufo('timpano', 'D3', cad, cad + 0.95, [0.3, 0.8], [0.07, 0.055]);
  p.ruido('puxada', em[5]!, 0.6, { sala: 0.3, corte: 12000 });

  // Resolve.
  const z = em[5]!;
  golpear(p, z, { baixo: 'G1', metais: 'G2 D3 G3 B3 D4', trompetes: 'B4 D5', cordas: 'G3 D4 G4 B4 D5 G5 B5', coro: 'D4 G4 B4 D5', brilho: 'D7 B6 G6 D6', peso: 0.9, dura: 5, resta: 0.1 });
  for (const [t, n, v] of [[8, 'G3', 0.6], [12, 'D3', 0.6], [z, 'G2', 0.85], [z + 1, 'D3', 0.55], [z + 2, 'G3', 0.5], [z + 3, 'D3', 0.42], [z + 4, 'G3', 0.36], [z + 5, 'D3', 0.26]] as const) p.toca('catedralMaior', n, t, 4, v, { lado: t % 2 ? 0.35 : -0.35 });
  // Chuva de celesta: cai em cascatas cada vez mais ralas.
  const gotas = partes('D7 B6 A6 G6 B6 A6 F#6 D6 A6 G6 E6 B5 G6 D6 B5 A5 D6 B5 G5 D5 B5 A5 G5 D5');
  let t = z + 0.25;
  gotas.forEach((n, i) => {
    p.toca('celesta', n, t, 1.6, 0.56 - i * 0.016, { lado: Math.sin(i * 2.1) * 0.6 });
    if (i % 2 === 0) p.toca('vidro', sobe(n, i < 8 ? 0 : 1), t, 2, 0.36 - i * 0.009, { lado: Math.sin(i * 1.7) * -0.6 });
    t += 0.19 + i * 0.0085;
  });
}

/** O que cada hora ouve quando o mestre volta atrás: um acorde que pergunta, um que acolhe, e a frase entre os dois. */
const VOLTAS: Record<Hora, { cifras: readonly [string, string]; baixos: readonly [string, string]; acordes: readonly [string, string]; melodia: string }> = {
  vespera: { cifras: ['Gadd9', 'Dm9'], baixos: ['G2', 'D2'], acordes: ['D4 G4 B4', 'C4 F4 A4'], melodia: 'D4 A4 G4 B4 A4' },
  crepusculo: { cifras: ['Cm9', 'Gm9'], baixos: ['C3', 'G2'], acordes: ['G3 C4 G4', 'F3 Bb3 D4'], melodia: 'G4 D5 C5 Eb5 D5' },
  noite: { cifras: ['Aadd9', 'Em9'], baixos: ['A2', 'E2'], acordes: ['C#4 E4 A4', 'G3 D4 F#4'], melodia: 'E4 B4 A4 C#5 B4' },
  meianoite: { cifras: ['F#m9', 'C#m9'], baixos: ['F#2', 'C#2'], acordes: ['F#3 C#4 E4', 'G#3 B3 E4'], melodia: 'C#4 G#4 F#4 A4 G#4' },
  lobo: { cifras: ['Gm9', 'D5'], baixos: ['G2', 'D2'], acordes: ['D4 G4', 'D4 A4'], melodia: 'D4 A4 G4 Bb4 A4' },
  aurora: { cifras: ['Gadd9', 'Dadd9'], baixos: ['G2', 'D2'], acordes: ['D4 G4 B4', 'D4 E4 F#4'], melodia: 'D4 A4 G4 B4 A4' },
  dia: { cifras: ['Em7', 'Gadd9'], baixos: ['E2', 'G2'], acordes: ['D4 G4 B4', 'D4 A4 B4'], melodia: 'G4 D5 C#5 E5 D5' },
};
function voltar(p: Pauta) {
  const v = VOLTAS[p.peca.r.hora];
  const m = [0, 1, 2, 3, 4].map((i) => p.marca('motivo', i));
  const pousa = m[4]!;
  p.harmonia(`0 ${v.cifras[0]} | ${pousa} ${v.cifras[1]}`);
  p.toca('timpano', v.baixos[0], 0, 2, 0.3);
  p.toca('feltro', v.baixos[0], 0, 3, 0.62);
  p.toca('harpa', v.acordes[0], 0, 3, 0.42);
  p.toca('sino', sobe(v.baixos[0], 1), 0, 3, 0.36);
  p.toca('feltro', v.baixos[1], pousa, 3, 0.56);
  p.toca('harpa', v.acordes[1], pousa, 3, 0.36);
  p.toca('violas', v.acordes[0], 0, pousa, 0.3, { curva: [[0, 0.7], [0.5, 1], [1, 0.6]], ataque: 0.25 });
  p.toca('violas', v.acordes[1], pousa, 2.4, 0.28, { curva: MORRE, ataque: 0.3, solta: 0.8 });
  p.toca('baixos', v.baixos[0], 0, pousa, 0.26, { ataque: 0.2, lado: 0 });
  p.toca('baixos', v.baixos[1], pousa, 2.4, 0.26, { curva: MORRE, ataque: 0.2, solta: 0.8, lado: 0 });
  partes(v.melodia).forEach((n, i) => {
    const dur = (m[i + 1] ?? pousa + 2.6) - m[i]!;
    p.toca('feltro', n, m[i]!, dur, 0.6 - (i === 4 ? 0.12 : 0));
    p.toca('celesta', sobe(n, 1), m[i]!, dur, 0.34);
    p.toca('violoncelo', sobe(n, -1), m[i]!, dur * 0.98, 0.4, { curva: i === 4 ? MORRE : undefined, ataque: 0.09 });
  });
}

export const ATOS: Record<NomeDoAto, { compor: (p: Pauta) => void; sala: number; nivel: number }> = {
  acender: { compor: acender, sala: 4.6, nivel: 0.27 },
  recolher: { compor: recolher, sala: 4.6, nivel: 0.36 },
  badalar: { compor: badalar, sala: 6.2, nivel: 0.3 },
  selar: { compor: selar, sala: 5.6, nivel: 0.39 },
  romper: { compor: romper, sala: 4.6, nivel: 0.3 },
  amanhecer: { compor: amanhecer, sala: 5, nivel: 0.27 },
  voltar: { compor: voltar, sala: 4.6, nivel: 0.62 },
};
