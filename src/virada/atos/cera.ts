import { acaso, aoLargar } from '../ato';

/**
 * O lacre da virada, em relevo de verdade: a altura da cera ponto a ponto e uma luz rasante por cima. O mesmo d20 com a
 * estrela dos lacres do site (src/carta/arte/lacre.svg), que ampliado até tomar o céu viraria um adesivo.
 */
const LADO = 480;
/** Cede a vez à tela quando já trabalhou bastante. */
type Respirar = () => Promise<void> | undefined;
const VOLTA = Math.PI * 2;
/** Raio da borda da cera e do disco prensado, em fração de meio lado. */
const BORDA = 0.9, DISCO = 0.66;
export const RAIO_DA_CERA = BORDA;

type Lacre = { poca: HTMLCanvasElement; quente: HTMLCanvasElement; fria: HTMLCanvasElement };
let feito: Lacre | null = null;

type Rampa = readonly (readonly [number, number, number])[];
/** Do fundo do sulco ao brilho: cera fria, e cera que acabou de sair do fogo. */
const FRIA: Rampa = [[34, 4, 12], [104, 14, 30], [172, 32, 46], [226, 92, 84], [255, 214, 198]];
const QUENTE: Rampa = [[196, 38, 12], [236, 74, 18], [255, 128, 36], [255, 196, 92], [255, 246, 214]];

function desenharSigilo(): Uint8ClampedArray {
  const c = document.createElement('canvas');
  c.width = c.height = LADO;
  const g = c.getContext('2d', { willReadFrequently: true })!, R = LADO / 2;
  g.translate(R, R);
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineJoin = g.lineCap = 'round';
  const u = (R * DISCO) / 60;
  // O aro, com uma estrela para cada categoria.
  g.lineWidth = 1.1 * u;
  for (const r of [56.5, 46.5]) {
    g.beginPath();
    g.arc(0, 0, r * u, 0, VOLTA);
    g.stroke();
  }
  for (let i = 0; i < 23; i++) {
    const a = (i / 23) * VOLTA;
    g.save();
    g.rotate(a);
    g.translate(0, -51.5 * u);
    g.beginPath();
    for (let k = 0; k < 8; k++) g.lineTo(Math.cos((k / 8) * VOLTA) * (k % 2 ? 1.1 : 3.7) * u, Math.sin((k / 8) * VOLTA) * (k % 2 ? 1.1 : 3.7) * u);
    g.fill();
    g.restore();
  }
  // O dado: as mesmas arestas do lacre pequeno, com as faces de fora em meia altura.
  const v = (x: number, y: number) => [(x - 100) * 0.93 * u, (y - 100) * 0.93 * u] as const;
  const hexagono = [v(100, 55), v(139, 77.5), v(139, 122.5), v(100, 145), v(61, 122.5), v(61, 77.5)], dentro = [v(100, 70), v(126, 115), v(74, 115)];
  const linha = (...p: (readonly [number, number])[]) => {
    g.beginPath();
    p.forEach(([x, y]) => g.lineTo(x, y));
  };
  g.fillStyle = '#444';
  linha(...hexagono);
  g.closePath();
  g.fill();
  g.lineWidth = 3 * u;
  g.stroke();
  g.lineWidth = 1.7 * u;
  const [a, b, d] = dentro as [readonly [number, number], readonly [number, number], readonly [number, number]];
  for (const [x, y] of [[a, 0], [a, 1], [a, 5], [b, 1], [b, 2], [b, 3], [d, 3], [d, 4], [d, 5]] as const) {
    linha(x, hexagono[y]!);
    g.stroke();
  }
  g.fillStyle = '#777';
  linha(a, b, d);
  g.closePath();
  g.fill();
  g.stroke();
  // A estrela no lugar do número.
  g.fillStyle = '#fff';
  g.translate(0, 0.5 * u);
  g.beginPath();
  for (let k = 0; k < 16; k++) {
    const r = (k % 2 ? 4.2 : k % 4 ? 9 : 17) * u, t = (k / 16) * VOLTA - Math.PI / 2;
    g.lineTo(Math.cos(t) * r, Math.sin(t) * r);
  }
  g.fill();
  return g.getImageData(0, 0, LADO, LADO).data;
}
/** Amacia no lugar, duas passadas de caixa: `ctx.filter` não existe em todo navegador. */
async function amaciar(h: Float32Array, raio: number, respirar: Respirar) {
  const linha = new Float32Array(LADO);
  for (let n = 0; n < 2; n++) {
    for (const [passo, salto] of [[1, LADO], [LADO, 1]] as const) {
      for (let j = 0; j < LADO; j++) {
        if (j % 16 === 0) await respirar();
        const o = j * salto;
        let soma = 0;
        for (let i = -raio; i <= raio; i++) soma += h[o + Math.max(0, i) * passo]!;
        for (let i = 0; i < LADO; i++) {
          linha[i] = soma / (2 * raio + 1);
          soma += h[o + Math.min(LADO - 1, i + raio + 1) * passo]! - h[o + Math.max(0, i - raio) * passo]!;
        }
        for (let i = 0; i < LADO; i++) h[o + i * passo] = linha[i]!;
      }
    }
  }
}
async function pintar(h: Float32Array, alfa: Float32Array, rampas: Rampa[], respirar: Respirar): Promise<HTMLCanvasElement[]> {
  const macia = Float32Array.from(h);
  await amaciar(macia, 9, respirar);
  const imagens = rampas.map(() => new ImageData(LADO, LADO));
  const [lx, ly, lz] = [-0.5, -0.66, 0.56];
  // Meio caminho entre a luz e quem olha, para o brilho molhado.
  const m = Math.hypot(lx, ly, lz + 1), [mx, my, mz] = [lx / m, ly / m, (lz + 1) / m];
  for (let y = 1; y < LADO - 1; y++) {
    await respirar();
    for (let x = 1; x < LADO - 1; x++) {
      const i = y * LADO + x;
      if (alfa[i]! <= 0) continue;
      const dx = (h[i + 1]! - h[i - 1]!) * 34, dy = (h[i + LADO]! - h[i - LADO]!) * 34, n = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const luz = Math.max(0, (-dx * lx - dy * ly + lz) * n), molhado = Math.max(0, (-dx * mx - dy * my + mz) * n) ** 46;
      const sulco = (h[i]! - macia[i]!) * 3.4;
      const tom = Math.min(0.999, Math.max(0, luz * 0.86 + sulco * 0.5 - 0.02) * 0.82 + molhado * 0.55);
      for (let k = 0; k < rampas.length; k++) {
        const rampa = rampas[k]!, t = tom * (rampa.length - 1), c = Math.floor(t), f = t - c, p = rampa[c]!, q = rampa[c + 1]!, d = imagens[k]!.data;
        for (let e = 0; e < 3; e++) d[i * 4 + e] = p[e]! + (q[e]! - p[e]!) * f;
        d[i * 4 + 3] = alfa[i]! * 255;
      }
    }
  }
  return imagens.map((im) => {
    const c = document.createElement('canvas');
    c.width = c.height = LADO;
    c.getContext('2d')!.putImageData(im, 0, 0);
    return c;
  });
}

/** Quanto se trabalha de cada vez, em ms: a contagem está na tela e não pode engasgar. */
const FATIA = 5;
async function gravar(): Promise<void> {
  let desde = performance.now();
  const respirar = () => {
    if (performance.now() - desde < FATIA) return;
    return new Promise<void>((ok) => setTimeout(() => {
      desde = performance.now();
      ok();
    }));
  };
  const sigilo = desenharSigilo(), R = LADO / 2;
  await respirar();
  const relevo = new Float32Array(LADO * LADO);
  for (let i = 0; i < relevo.length; i++) relevo[i] = (sigilo[i * 4]! * sigilo[i * 4 + 3]!) / 65025;
  await amaciar(relevo, 1, respirar);
  const h = new Float32Array(LADO * LADO), poca = new Float32Array(LADO * LADO), alfa = new Float32Array(LADO * LADO);
  for (let y = 0; y < LADO; y++) {
    await respirar();
    for (let x = 0; x < LADO; x++) {
      const i = y * LADO + x, dx = (x - R) / R, dy = (y - R) / R, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const fora = BORDA + 0.034 * Math.sin(a * 3 + 1) + 0.028 * Math.sin(a * 5 + 2.1) + 0.016 * Math.sin(a * 9 + 0.6);
      alfa[i] = Math.min(1, Math.max(0, (fora - r) * R * 0.9));
      if (!alfa[i]) continue;
      poca[i] = Math.sqrt(1 - Math.min(1, r / fora) ** 3.2) * 0.9 + 0.035 * Math.sin(dx * 9 + dy * 4) * Math.sin(dy * 8 - dx * 3);
      const k = (r - DISCO) / (fora - DISCO);
      // A cera que o sinete empurrou faz um beiço alto em volta do disco.
      h[i] = k > 0 ? 0.56 + 0.5 * Math.sin(Math.PI * Math.min(1, 0.16 + k * 0.84)) ** 0.8 * (0.9 + 0.1 * Math.sin(a * 7 + 3)) - 0.3 * k * k : 0.42 + 0.03 * Math.sin(r * 11);
    }
  }
  await amaciar(h, 3, respirar);
  await amaciar(poca, 6, respirar);
  for (let i = 0; i < h.length; i++) h[i] = h[i]! + relevo[i]! * 0.3 + (acaso(i) - 0.5) * 0.004;
  const [quente, fria] = await pintar(h, alfa, [QUENTE, FRIA], respirar);
  const [mole] = await pintar(poca, alfa, [QUENTE], respirar);
  feito = { poca: mole!, quente: quente!, fria: fria! };
}
let gravando: Promise<void> | null = null;
/** Funde e carimba: a poça antes do golpe, e o lacre quente e frio. Chame ao criar o ato; fica pronto em meio segundo. */
export const prepararLacre = () => (gravando ??= gravar());
export const lacre = () => feito;
aoLargar(() => (feito = gravando = null));
