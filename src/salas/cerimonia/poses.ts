/**
 * A coreografia das cartas dos indicados, como contas puras: dado o instante, onde cada carta está.
 * Px a partir do centro do palco; `escala` relativa à largura-base da carta.
 */
import type { Indicado } from '@/nucleo/tipos';

export interface Pose { x: number; y: number; giro: number; escala: number; luz: number; z: number; /** Quanto do disco do eclipse a encobre: 0 passa na frente, 1 passa atrás. */ tapa?: number }
export interface Mesa { w: number; h: number; emPe: boolean; n: number }

const RAZAO = 12 / 7;
export const prender = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** 0 a 1 entre dois instantes, com partida e chegada macias. */
export const passagem = (t: number, de: number, ate: number) => {
  const k = prender((t - de) / (ate - de));
  return k * k * (3 - 2 * k);
};
/** Chega depressa e pousa devagar. */
const pouso = (t: number, de: number, dura: number) => 1 - (1 - prender((t - de) / dura)) ** 3.2;
export function misturar(a: Pose, b: Pose, k: number): Pose {
  const m = (p: number, q: number) => p + (q - p) * k;
  return { x: m(a.x, b.x), y: m(a.y, b.y), giro: m(a.giro, b.giro), escala: m(a.escala, b.escala), luz: m(a.luz, b.luz), tapa: m(a.tapa ?? 0, b.tapa ?? 0), z: k < 0.5 ? a.z : b.z };
}
const pedaco = (a: number, b: number) => (((a * 73 + b * 131 + 17) * 2654435761) % 1000) / 1000;

/** Largura da carta como ela é desenhada; todo tamanho menor vem da escala. */
export const larguraBase = ({ w, h, emPe }: Medidas) => Math.round(emPe ? Math.min(w * 0.6, (h * 0.46) / RAZAO) : Math.min((h * 0.72) / RAZAO, w * 0.27));
type Medidas = Pick<Mesa, 'w' | 'h' | 'emPe'>;
/** O --u de cerimonia.css. */
export const unidade = ({ w, h, emPe }: Medidas) => (emPe ? Math.min(w * 0.0212, h * 0.012) : Math.min(w / 100, (h * 1.7778) / 100));
/** O que a barra de reações ocupa no pé, em px: ela não encolhe com o palco. */
export const BARRA = 66;
/** Celular deitado: não há altura para empilhar carta, nome e cartinhas. */
export const baixo = ({ h, emPe }: Medidas) => !emPe && h < 560;
/** Menor corpo que se lê num celular deitado. */
export const PISO = 15;

// ---------- os indicados, um a um ----------
export const ENTRADA = 1.1;
/** Quanto depois de sair do maço a carta vira. */
export const VIRA_EM = 0.55;
/** Tempo de cada um em destaque: o bastante para ler em voz alta. */
export const leituraDe = (i: Pick<Indicado, 'nome' | 'detalhe'>) => prender(3.2 + (i.detalhe?.length ?? 0) * 0.036 + i.nome.length * 0.02, 4.2, 9);
/** Início do destaque de cada um; o último número é quando todos se juntam. */
export function iniciosDe(indicados: Pick<Indicado, 'nome' | 'detalhe'>[]): number[] {
  const s = [ENTRADA];
  for (const i of indicados) s.push(s.at(-1)! + leituraDe(i));
  return s;
}

/** Lugar de cada indicado quando estão todos à vista. `alto` é a altura da carta; `coluna`, a largura do texto. */
export function lugarNaFila(i: number, m: Mesa) {
  const { w, h, emPe, n } = m;
  if (emPe) {
    const topo = h * 0.225;
    const util = h * 0.655;
    const linha = Math.min(util / n, h * 0.165);
    const y0 = topo + (util - linha * n) / 2;
    const alto = Math.min(linha * 0.88, w * 0.36);
    const largo = alto / RAZAO;
    return { x: w * 0.06 + largo / 2 - w / 2, y: y0 + linha * (i + 0.5) - h / 2, alto, largo, coluna: w * 0.88 - largo - w * 0.045, linha };
  }
  const passo = Math.min((w * 0.94) / n, h * 0.47);
  const largo = Math.min(passo * 0.82, (h * 0.5) / RAZAO);
  const alto = largo * RAZAO;
  // Cartas menores descem um pouco: o conjunto com o texto fica no meio.
  const topo = h * 0.165 + (h * 0.5 - alto) * 0.22;
  return { x: (i - (n - 1) / 2) * passo, y: topo + alto / 2 - h / 2, alto, largo, coluna: passo * 0.9, linha: 0 };
}

export function posesDosIndicados(t: number, i: number, inicios: number[], m: Mesa): Pose {
  const { w, h, emPe, n } = m;
  const c = larguraBase(m);
  const fora: Pose = { x: w * 0.12, y: h * 0.86, giro: 24, escala: 0.7, luz: 1, z: 50 };
  const destaque: Pose = emPe
    ? { x: 0, y: -h * 0.095, giro: -1.2, escala: (h * 0.41) / (c * RAZAO), luz: 1, z: 80 }
    : { x: -w * 0.235, y: h * 0.015, giro: -2, escala: (h * 0.62) / (c * RAZAO), luz: 1, z: 80 };
  const alto = h * 0.13;
  const espera: Pose = emPe
    ? { x: -w * 0.5 - 4 + i * w * 0.012, y: -h * 0.1 + (i - n / 2) * 9, giro: -9 - i * 2, escala: 0.62, luz: 0.9, z: 20 + i }
    : { x: (i - (n - 1) / 2) * Math.min(alto * 0.78, (w * 0.6) / n), y: h * 0.415, giro: (i - (n - 1) / 2) * 1.4, escala: alto / (c * RAZAO), luz: 0.8, z: 20 + i };
  const l = lugarNaFila(i, m);
  const fila: Pose = { x: l.x, y: l.y, giro: 0, escala: l.largo / c, luz: 1, z: 30 + i };

  const chega = inicios[i]!;
  const passa = inicios[i + 1]!;
  const junta = inicios[n]! + (i === n - 1 ? 0 : 0.12 + i * 0.07);
  if (t < chega) return fora;
  let p = misturar(fora, destaque, pouso(t, chega, 0.95));
  p.z = 80;
  if (i < n - 1) p = misturar(p, espera, passagem(t, passa, passa + 0.75));
  return misturar(p, fila, passagem(t, junta, junta + 1));
}

// ---------- o suspense ----------
export const FECHAM = 1.15;
export const JUNTAM = 2.05;
export const EMBARALHOU = 4.9;
export const RODA = 6.4;
const CORTES = 4;

/** Centro e raio do eclipse, em fração da janela (o céu pede assim). */
export const eclipseDe = (m: Medidas) => (m.emPe ? { x: 0.5, y: 0.4, raio: 0.25 } : { x: 0.5, y: 0.43, raio: 0.185 });

/** O disco do eclipse recortado na carta que passa atrás dele, nas medidas da própria carta. */
export function recorteDoDisco(p: Pose, m: Mesa): string {
  const e = eclipseDe(m);
  const raio = e.raio * Math.min(m.w, m.h) * (p.tapa ?? 0);
  const c = larguraBase(m);
  const [dx, dy] = [(e.x - 0.5) * m.w - p.x, (e.y - 0.5) * m.h - p.y];
  if (raio < 1 || Math.hypot(dx, dy) > raio + c * p.escala) return '';
  const g = (-p.giro * Math.PI) / 180;
  const x = (dx * Math.cos(g) - dy * Math.sin(g)) / p.escala + c / 2;
  const y = (dx * Math.sin(g) + dy * Math.cos(g)) / p.escala + (c * RAZAO) / 2;
  const r = raio / p.escala;
  return `radial-gradient(circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, transparent ${(r - 1).toFixed(1)}px, #000 ${r.toFixed(1)}px)`;
}

/** A volta acelera por vinte segundos e depois respira: nunca para, nunca vira borrão. */
export function anguloDaRoda(t: number): number {
  const [v0, v1, T] = [0.34, 0.92, 20];
  if (t < T) return v0 * t + ((v1 - v0) * t * t) / (2 * T);
  const s = t - T;
  return ((v0 + v1) * T) / 2 + v1 * s - 0.25 * (s - Math.sin(s * 0.42) / 0.42);
}

/** Instantes do coração, em segundos desde o começo do suspense. */
export const BATIDAS: number[] = (() => {
  const b: number[] = [];
  let t = 2.6;
  while (t < 1800) {
    b.push(t);
    const subida = passagem(t, 4, 30);
    // Depois da subida, o coração aperta e afrouxa em ondas de uns 24 s.
    const onda = t > 30 ? (1 - Math.cos((t - 30) * 0.26)) / 2 : 0;
    t += 1.2 - 0.58 * subida + 0.2 * onda;
  }
  return b;
})();
export function batidaEm(t: number): number {
  let [a, z] = [0, BATIDAS.length];
  while (a < z) {
    const k = (a + z) >> 1;
    if (BATIDAS[k]! <= t) a = k + 1;
    else z = k;
  }
  return a - 1;
}

function poseNoMaco(i: number, m: Mesa): Pose {
  const e = eclipseDe(m);
  return { x: (m.n - i) * -1.2, y: (e.y - 0.5) * m.h + (m.n - i) * -1.6 + m.h * 0.02, giro: ((i * 37) % 5) - 2, escala: (m.emPe ? 0.62 : 0.56), luz: 1, z: 40 + i };
}

function poseEmbaralhando(t: number, i: number, m: Mesa): Pose {
  const base = poseNoMaco(i, m);
  const dura = (EMBARALHOU - JUNTAM) / CORTES;
  const corte = Math.floor((t - JUNTAM) / dura);
  if (corte < 0 || corte >= CORTES) return base;
  const k = (t - JUNTAM) / dura - corte;
  // Com duas cartas ou mais, cada corte manda parte para cada lado.
  const lado = (i + corte) % 2 ? 1 : -1;
  const arco = Math.sin(Math.PI * k);
  const c = larguraBase(m) * base.escala;
  return {
    ...base,
    x: base.x + lado * arco * c * (0.62 + pedaco(i, corte) * 0.3), y: base.y - arco * c * 0.12 * (lado > 0 ? 1 : -0.4),
    giro: base.giro + lado * arco * (8 + pedaco(corte, i) * 7), z: 40 + ((i * 3 + (k > 0.5 ? corte + 1 : corte) * 5) % m.n),
  };
}

/** As cartas em volta do eclipse, como planetas: a da frente cruza o disco. */
function poseNaRoda(t: number, i: number, m: Mesa): Pose {
  const { w, h, emPe, n } = m;
  const c = larguraBase(m);
  const e = eclipseDe(m);
  const cy = (e.y - 0.5) * h;
  const a = anguloDaRoda(Math.max(0, t - EMBARALHOU)) + (i * 2 * Math.PI) / n;
  const frente = Math.cos(a);
  const perto = (frente + 1) / 2;
  const x = Math.sin(a) * (emPe ? w * 0.36 : Math.min(w * 0.33, h * 0.62));
  const altoFrente = (emPe ? h * 0.25 : h * 0.37) / (c * RAZAO);
  // A batida mais recente levanta a carta que está passando na frente.
  const b = batidaEm(t);
  const pulso = b >= 0 ? Math.exp(-(t - BATIDAS[b]!) * 5.5) * prender(frente) ** 6 : 0;
  return {
    x, y: cy + frente * h * (emPe ? 0.1 : 0.115) + Math.sin(t * 1.3 + i * 2) * h * 0.004,
    giro: -Math.sin(a) * 7, escala: altoFrente * (0.5 + 0.5 * perto ** 1.4) * (1 + pulso * 0.07),
    luz: 1, tapa: frente < 0 ? 1 : 0, z: frente < 0 ? 10 + Math.round(perto * 40) : 40 + Math.round(perto * 40),
  };
}

export function posesDoSuspense(t: number, i: number, m: Mesa): Pose {
  if (t >= RODA + 0.6) return poseNaRoda(t, i, m);
  const l = lugarNaFila(i, m);
  const fila: Pose = { x: l.x, y: l.y, giro: 0, escala: l.largo / larguraBase(m), luz: 1, z: 30 + i };
  const p = misturar(fila, poseEmbaralhando(t, i, m), passagem(t, FECHAM + i * 0.04, JUNTAM));
  return misturar(p, poseNaRoda(t, i, m), passagem(t, EMBARALHOU + i * 0.06, RODA));
}

// ---------- a revelação ----------
export const ROMPE = 2.1;
/** Quando a vencedora sai do centro e dá lugar ao nome. */
export const ABRE = 3.5;
export const NOME = 3.9;
export const PLACAR = 7.2;
/** O placar entra bem depois do nome: ele, a origem e a história já foram lidos. */
export const CONTAGEM = 8.6;

export interface Papel { vence: boolean; ordem: number; quantas: number; comPlacar: boolean }

const CARTA_AO_CONTAR = 0.25;
/** Altura de uma linha do placar, em corpos de letra: nome em cima, barra embaixo. */
export const LINHA = 2.35;
/** Onde ficam o nome e o placar enquanto a conta corre, em px do palco. `linhas` é quantos indicados aparecem. */
export function quadroDaContagem(m: Mesa, linhas: number) {
  const { w, h, emPe } = m;
  const u = unidade(m);
  const titulo = Math.max(PISO, u * (emPe ? 1.95 : 1.75));
  const [esquerda, largura] = emPe ? [w * 0.06, w * 0.88] : [w * 0.505, w * 0.45];
  const pe = Math.max(BARRA, h * (emPe ? 0.105 : 0.085));
  // Deitado, o nome fica com 30% da altura; num celular a letra não desce do piso enquanto ele ainda tiver 16%.
  const cabe = (nome: number) => (h * (0.925 - nome) - pe - titulo * 1.9) / (linhas * LINHA);
  const corpo = emPe ? Math.min(u * 2.15, (h * (linhas > 5 ? 0.33 : 0.262)) / (linhas * LINHA))
    : Math.min(Math.max(PISO, Math.min(u * Math.min(2.1, 8.75 / linhas), cabe(0.301))), cabe(0.16));
  const topo = h - pe - corpo * LINHA * linhas - titulo * 1.9;
  return {
    placar: { esquerda, largura, pe, topo, corpo, titulo },
    nome: { esquerda, largura, topo: h * (emPe ? 0.085 + CARTA_AO_CONTAR + 0.022 : 0.045), fim: topo - h * 0.03 },
  };
}

/** `contando`: a carta cede espaço ao placar. Sozinha e deitada, ela já está de lado e não precisa. */
export function poseVencedora(ordem: number, quantas: number, m: Mesa, contando = false): Pose {
  const { w, h, emPe } = m;
  const c = larguraBase(m);
  const meio = ordem - (quantas - 1) / 2;
  if (quantas > 1 ? contando || baixo(m) : contando && emPe) {
    const largo = emPe ? Math.min((h * CARTA_AO_CONTAR) / RAZAO, (w * 0.86) / quantas) : Math.min((h * 0.56) / RAZAO, (w * 0.42) / quantas);
    return { x: meio * largo * 1.1 - (emPe ? 0 : w * 0.25), y: emPe ? h * (0.085 + CARTA_AO_CONTAR / 2 - 0.5) : 0, giro: meio * 1.5, escala: largo / c, luz: 1, z: 90 };
  }
  if (quantas === 1) {
    return emPe ? { x: 0, y: -h * 0.165, giro: 0, escala: (h * 0.4) / (c * RAZAO), luz: 1, z: 90 } : { x: -w * 0.265, y: h * 0.005, giro: 0, escala: 1, luz: 1, z: 90 };
  }
  const largo = emPe ? Math.min(w * 0.4, (w * 0.86) / quantas) : Math.min((h * 0.5) / RAZAO, (w * 0.86) / (quantas * 1.6));
  const vao = emPe ? 1.12 : 1.6;
  return { x: meio * largo * vao, y: -h * (emPe ? 0.12 : 0.125), giro: meio * 1.5, escala: largo / c, luz: 1, z: 90 };
}

/** Sem placar, quem não levou volta pequeno, ao pé do nome: também esteve na mesa. Só onde a carta ainda se lê. */
const ALTO_AO_PE = 0.15;
const Y_AO_PE = 0.355;
export const perdedoresAoPe = (m: Mesa, quantas: number, comPlacar: boolean) => !comPlacar && !m.emPe && !baixo(m) && quantas === 1 && m.n > 1;
/** Quanto do pé do palco o nome e a história deixam livre, em px. */
export const peDaHistoria = (m: Mesa, quantas: number, comPlacar: boolean) => (perdedoresAoPe(m, quantas, comPlacar) ? m.h * (0.5 - Y_AO_PE + ALTO_AO_PE / 2 + 0.02) : BARRA);

export function posesDaRevelacao(t: number, i: number, papel: Papel, m: Mesa): Pose {
  const { w, h, emPe, n } = m;
  const c = larguraBase(m);
  const { vence, ordem, quantas } = papel;
  const e = eclipseDe(m);
  const cy = (e.y - 0.5) * h;
  if (vence) {
    const meio = ordem - (quantas - 1) / 2;
    const alto = quantas > 1 ? (emPe ? 0.3 : 0.44) : emPe ? 0.42 : 0.6;
    const escala = (h * alto) / (c * RAZAO);
    // Treme cada vez mais até romper, e o golpe a empurra para perto.
    const forca = passagem(t, 0.9, ROMPE) * (t < ROMPE ? 1 : 0);
    const golpe = t >= ROMPE ? Math.exp(-(t - ROMPE) * 3.4) * 0.12 : 0;
    const centro: Pose = {
      x: meio * escala * c * 1.16 + Math.sin(t * 61) * forca * 3.2, y: cy + h * 0.045 + Math.cos(t * 53) * forca * 2.6,
      giro: Math.sin(t * 47) * forca * 0.9, escala: escala * (1 + passagem(t, 0.9, ROMPE) * 0.05 + golpe), luz: 1, z: 90,
    };
    const daRoda = misturar(poseNaRoda(9 + t, i, m), centro, passagem(t, 0, 1.15));
    const p = misturar(daRoda, poseVencedora(ordem, quantas, m), passagem(t, ABRE, ABRE + 1.15));
    return { ...(papel.comPlacar ? misturar(p, poseVencedora(ordem, quantas, m, true), passagem(t, CONTAGEM - 0.2, CONTAGEM + 0.8)) : p), z: 90 };
  }
  const naRoda = poseNaRoda(9 + t, i, m);
  const longe: Pose = { x: naRoda.x * 2.1 || w * 0.6, y: cy + h * 0.1, giro: naRoda.giro * 4, escala: naRoda.escala * 0.7, luz: 0, z: 10 };
  const p = misturar(naRoda, longe, passagem(t, 0, 0.95));
  if (t < PLACAR - 1 || !perdedoresAoPe(m, quantas, papel.comPlacar)) return p;
  const alto = h * ALTO_AO_PE;
  const perdedores = n - quantas;
  const vao = Math.min(alto * 0.72, (w * 0.42) / Math.max(1, perdedores));
  const ao: Pose = { x: w * 0.02 + (ordem + 0.5) * vao, y: h * Y_AO_PE, giro: 0, escala: alto / (c * RAZAO), luz: 1, z: 20 + ordem };
  return misturar({ ...ao, y: h * 0.42, luz: 0 }, ao, passagem(t, PLACAR - 0.8 + ordem * 0.08, PLACAR + ordem * 0.08));
}
