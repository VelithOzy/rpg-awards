import { criarVariador, PREMIO, PREMIO_COMPLETO, type Tema, variar } from './motivo';
import type { Camada, Compasso, Evento, Partitura, Secao, Voz } from './partitura';
import { criarSorteio } from './sorteio';
import { type Acorde, baixoDoAcorde, classe, classesDoAcorde, conduzir, notaDoGrau, notasNaFaixa } from './teoria';

export interface Compositor {
  proximoCompasso(): Compasso;
}

/** Notas que começam aqui dentro contam como apoio e precisam caber no acorde. */
const FORTE = 0.01;

export function criarCompositor(p: Partitura, semente: number): Compositor {
  const s = criarSorteio(semente);
  const proximaVariacao = criarVariador(s);
  const vozesAntes: Record<string, number[] | null> = {};
  let prontos: Compasso[] = [];
  let secaoAtual = -(p.introducao?.length ?? 0);
  let ultimaNota: number | null = null;

  const comporSecao = (indice: number) => {
    const passagem = Math.floor(indice / p.forma.length);
    const secao: Secao = indice < 0 ? p.introducao![p.introducao!.length + indice]! : p.forma[indice % p.forma.length]!;
    const prog = p.progressoes[secao.prog]!;
    const acordeDo: Acorde[] = prog.flatMap((a) => Array.from({ length: a.c }, () => a));
    const total = acordeDo.length;
    const compassos = acordeDo.map((acorde, i): Compasso => {
      // Respira no fim da seção: o último compasso alarga um pouco.
      const batida = (60 / p.bpm) * (i === total - 1 ? 1.05 : 1);
      return { eventos: [], batidas: p.batidas, batida, segundos: batida * p.batidas, acorde, secao: indice };
    });
    const din = (c: number) => secao.din[0] + ((secao.din[1] - secao.din[0]) * c) / Math.max(1, total - 1);

    const por = (batidaDaSecao: number, e: Omit<Evento, 'batida' | 'lado'> & { lado?: number }, solto = 0.012) => {
      const b = Math.max(0, batidaDaSecao);
      const c = Math.min(total - 1, Math.floor(b / p.batidas + 1e-6));
      const vel = Math.max(0.03, Math.min(1, e.vel * din(b / p.batidas) * (1 + s.sino() * 0.1)));
      const humano = (s.sino() * solto * p.bpm) / 60;
      compassos[c]!.eventos.push({ lado: 0, ...e, vel, batida: Math.max(0, b - c * p.batidas + humano) });
    };

    // Ao repetir a forma, algumas camadas descansam para a textura não ser sempre a mesma.
    const nomes = Object.keys(secao.com);
    const cala = passagem > 0 && nomes.length > 2 && s.chance(0.35)
      ? s.um(nomes.filter((n) => p.camadas[n]!.tipo === 'arpejo' || p.camadas[n]!.tipo === 'brilho').concat(''))
      : '';

    for (const nome of nomes) {
      if (nome === cala) continue;
      const camada = p.camadas[nome];
      if (!camada) throw new Error(`Camada desconhecida: ${nome}`);
      porCamada(nome, camada, secao.com[nome]!, prog, total, por);
    }
    for (const f of secao.frases ?? []) {
      // Na repetição, uma frase ou outra vira silêncio. O motivo do prêmio nunca falta.
      if (passagem > 0 && typeof f.tema === 'number' && f.c > 0 && s.chance(0.18)) continue;
      const voz = p.vozes[((f.voz ?? 0) + (f.fixa ? 0 : passagem)) % p.vozes.length]!;
      cantar(f, voz, acordeDo, total, por);
    }
    for (const c of compassos) c.eventos.sort((a, b) => a.batida - b.batida);
    return compassos;
  };

  type Por = (b: number, e: Omit<Evento, 'batida' | 'lado'> & { lado?: number }, solto?: number) => void;

  const porCamada = (nome: string, k: Camada, nivel: number, prog: readonly Acorde[], total: number, por: Por) => {
    const vel = k.vel * nivel;
    const { batidas } = p;
    if (k.tipo === 'golpes') {
      for (let c = 0; c < total; c++) {
        for (const [b, v] of k.padrao) por(c * batidas + b, { inst: k.inst, nota: p.tonica + k.semitons, dur: 1, vel: vel * v }, 0.004);
      }
      return;
    }
    if (k.tipo === 'acumulo') {
      const passo = total / k.semitons.length;
      const desloca = s.um([0, 0, 2, -2, 5]);
      k.semitons.forEach((st, i) => {
        const inicio = i * passo * batidas;
        por(inicio, {
          inst: k.inst, nota: p.tonica + st + (i ? desloca : 0), dur: total * batidas - inicio,
          vel: vel * (0.55 + (0.45 * i) / k.semitons.length), lado: i ? (i % 2 ? -0.5 : 0.5) : 0,
        });
      });
      return;
    }

    let c = 0;
    const figura = k.tipo === 'arpejo' ? [s.um(k.figuras), s.um(k.figuras)] : [];
    for (const a of prog) {
      const inicio = c * batidas;
      const dur = a.c * batidas;
      const classes = classesDoAcorde(p.tonica, p.modo, a);
      if (k.tipo === 'colchao') {
        const notas = conduzir(vozesAntes[nome] ?? null, classes, k.faixa, k.vozes);
        // No fim da seção o colchão solta antes: a música toma fôlego e a sala responde.
        const folego = c + a.c === total ? Math.min(1.5, dur * 0.25) : 0;
        vozesAntes[nome] = notas;
        notas.forEach((nota, i) => {
          const abertura = notas.length > 1 ? (i / (notas.length - 1)) * 2 - 1 : 0;
          // As vozes não entram todas juntas: a de baixo puxa.
          por(inicio + i * 0.12, { inst: k.inst, nota, dur: dur - folego, vel, lado: abertura * 0.45 }, 0.05);
        });
      } else if (k.tipo === 'baixo') {
        const nota = baixoDoAcorde(p.tonica, p.modo, a, k.alvo);
        if (!k.toques) por(inicio, { inst: k.inst, nota, dur, vel }, 0.01);
        else {
          for (let i = 0; i < a.c; i++) {
            k.toques.forEach((b, j) => por(inicio + i * batidas + b, { inst: k.inst, nota, dur: 2, vel: vel * (j ? 0.72 : 1) }));
          }
        }
      } else if (k.tipo === 'arpejo') {
        const notas = notasNaFaixa(classes, k.faixa);
        const passos = Math.round(batidas / k.passo);
        for (let i = 0; i < a.c; i++) {
          const fig = figura[(c + i) % 4 < 2 ? 0 : 1]!;
          const fechando = c + i === total - 1;
          for (let j = 0; j < passos; j++) {
            const indice = fig[j % fig.length]!;
            if (indice < 0 || (j && !s.chance(fechando ? k.chance * 0.6 : k.chance))) continue;
            const nota = notas[Math.min(notas.length - 1, indice)]!;
            const acento = j === 0 ? 1 : (j * k.passo) % 1 === 0 ? 0.78 : 0.62;
            por(inicio + i * batidas + j * k.passo, {
              inst: k.inst, nota, dur: k.passo * 3, vel: vel * acento, lado: (indice / notas.length) * 0.7 - 0.35,
            });
          }
        }
      } else {
        for (let i = 0; i < a.c; i++) {
          if (!s.chance(k.chance)) continue;
          const nota = s.um(notasNaFaixa(classes, k.faixa));
          const b = inicio + (i + 0.5 * s.inteiro(1, 2 * batidas - 1) / batidas) * batidas;
          por(b, { inst: k.inst, nota, dur: 2, vel: vel * s.entre(0.6, 1), lado: s.entre(-0.7, 0.7) }, 0.03);
        }
      }
      c += a.c;
    }
  };

  const cantar = (f: NonNullable<Secao['frases']>[number], voz: Voz, acordeDo: Acorde[], total: number, por: Por) => {
    const premio = f.tema === 'premio' || f.tema === 'completo';
    const esticar = premio ? (p.ritmoPremio ?? 1) : 1;
    const base: Tema = f.tema === 'premio' ? PREMIO : f.tema === 'completo' ? PREMIO_COMPLETO : p.temas[f.tema as number]!;
    // O motivo só varia no toque; o desenho fica, para ser reconhecido.
    const t = premio ? base : variar(base, proximaVariacao(), s);
    const inicio = f.c * p.batidas;
    const fim = total * p.batidas;
    const acordeEm = (b: number) => acordeDo[Math.min(total - 1, Math.floor(b / p.batidas + 1e-6))]!;

    // A âncora é a nota do acorde que melhor continua a frase anterior dentro da voz.
    const meio = (voz.faixa[0] + voz.faixa[1]) / 2;
    const abre = acordeEm(inicio);
    const extremos = t.g.filter((g): g is number => g != null);
    const centro = (Math.max(...extremos) + Math.min(...extremos)) / 2;
    let ancora = 0;
    if (!premio) {
      const alvo = ultimaNota == null ? meio : meio * 0.6 + Math.max(voz.faixa[0], Math.min(voz.faixa[1], ultimaNota)) * 0.4;
      let custo = Infinity;
      const primeiro = extremos[0] ?? 0;
      for (let g = -21; g <= 21; g++) {
        const nota = notaDoGrau(p.tonica, abre.modo ?? p.modo, g + primeiro);
        if (!classesDoAcorde(p.tonica, p.modo, abre).includes(classe(nota))) continue;
        const cst = Math.abs(notaDoGrau(p.tonica, p.modo, Math.round(g + centro)) - alvo);
        if (cst < custo) [custo, ancora] = [cst, g];
      }
    }

    let b = inicio;
    let antes: number | null = null;
    const n = t.g.length;
    const lado = s.entre(-0.18, 0.18);
    t.g.forEach((g, i) => {
      const d = t.d[i]! * esticar;
      const agora = b;
      b += d;
      if (g == null || agora >= fim) return;
      const acorde = acordeEm(agora);
      let nota = premio
        ? notaDoGrau(p.tonica + 12 * (f.oitava ?? 0), acorde.modo ?? p.modo, g)
        : notaDoGrau(p.tonica, acorde.modo ?? p.modo, ancora + g);
      const apoio = agora % p.batidas < FORTE || d >= 1.5 || i === n - 1;
      if (!premio && apoio) nota = encaixar(nota, classesDoAcorde(p.tonica, p.modo, acorde), antes);
      while (!premio && nota > voz.faixa[1]) nota -= 12;
      while (!premio && nota < voz.faixa[0]) nota += 12;
      antes = nota;
      // Arco da frase: cresce até dois terços e descansa no fim.
      const x = n > 1 ? i / (n - 1) : 0;
      const arco = 0.78 + 0.3 * Math.sin(Math.PI * Math.min(1, x * 0.75 + 0.12)) - (i === n - 1 ? 0.14 : 0);
      por(agora + 0.015, { inst: voz.inst, nota, dur: Math.min(d, fim - agora), vel: voz.vel * (f.nivel ?? 1) * arco, lado }, 0.018);
    });
    ultimaNota = antes ?? ultimaNota;
  };

  return {
    proximoCompasso() {
      if (!prontos.length) prontos = comporSecao(secaoAtual++);
      return prontos.shift()!;
    },
  };
}

/** Leva a nota à vizinha que pertence ao acorde, preferindo seguir a direção do desenho. */
function encaixar(nota: number, classes: readonly number[], antes: number | null): number {
  if (classes.includes(classe(nota))) return nota;
  const rumo = antes == null || nota >= antes ? 1 : -1;
  for (const d of [1, 2, 3]) {
    for (const lado of [rumo, -rumo]) if (classes.includes(classe(nota + d * lado))) return nota + d * lado;
  }
  return nota;
}
