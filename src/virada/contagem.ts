import { POLO } from '@/ceu/contrato';
import { aoLargar, type PalcoDoAto, passo, prender } from './ato';
import { brilho, rosa } from './atos/comum';

/** O número mora no centro do astrolábio. */
const CENTRO = POLO;
const VOLTA = Math.PI * 2;
/** Quanto cresce o corpo dos três últimos números. */
const CORPO: Record<number, number> = { 3: 1.22, 2: 1.45, 1: 1.75 };
/** O algarismo já pintado. Escrever a letra em cada quadro, com a escala mudando, custava uns 10 ms por quadro logo depois do zero. */
interface Algarismo { chave: string; tela: HTMLCanvasElement; lado: number }
let pintado: Algarismo | null = null;
let anterior: Algarismo | null = null;
aoLargar(() => (pintado = anterior = null));

/** Centra o desenho do algarismo, não a linha: o 1 e o 4 da Grenze Gotisch não têm a mesma altura. */
function pintar(texto: string, corpo: number, fonte: string, cor: string, dpr: number): Algarismo {
  const chave = `${texto} ${corpo.toFixed(1)} ${cor} ${dpr}`;
  if (pintado?.chave === chave) return pintado;
  if (anterior?.chave === chave) return anterior;
  const tela = document.createElement('canvas');
  const lado = Math.ceil(corpo * 1.5);
  tela.width = tela.height = Math.ceil(lado * dpr);
  const g = tela.getContext('2d')!;
  g.scale(dpr, dpr);
  g.font = `480 ${corpo.toFixed(1)}px ${fonte}`;
  g.textAlign = 'center';
  g.fillStyle = cor;
  const m = g.measureText(texto);
  g.fillText(texto, lado / 2, lado / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  // Ficam dois: o que entra e o que sai.
  anterior = pintado;
  return (pintado = { chave, tela, lado });
}

/**
 * De dez a um dentro do astrolábio: um arco se fecha um passo por segundo e deixa uma estrela em cada passo.
 * Função pura de `t`, como os atos. No zero, o anel estoura e entrega a cena.
 */
export function desenharContagem(t: number, p: PalcoDoAto, op: { preludio: number; batida: number; quieto: boolean; fonte: string; dpr: number }) {
  const { g, cores } = p;
  const { preludio, dpr } = op;
  if (t < -preludio || t > 0.9) return;
  const [x, y] = [p.largura * CENTRO.x, p.altura * CENTRO.y];
  const R = Math.min(p.largura * 0.36, p.altura * 0.25);
  const chega = passo(t, -preludio, -preludio + 0.9);
  const sai = 1 - passo(t, 0, 0.75);
  const alfa = chega * sai;
  const n = Math.min(preludio, Math.max(1, Math.ceil(-t)));
  // Quanto do segundo já passou.
  const u = t < 0 ? 1 - (-t - (n - 1)) : 1;
  const estouro = op.quieto ? 1 : 1 + 1.5 * (1 - (1 - prender(t / 0.75)) ** 3);
  const raio = R * estouro * (op.quieto ? 1 : 0.94 + 0.06 * chega);

  g.save();
  g.translate(x, y);
  g.lineCap = 'round';

  // Um fundo macio, para o número ler sobre qualquer hora.
  brilho(g, 0, 0, R * 1.9, cores.fundo, 0.62 * alfa);

  // ---------- o anel ----------
  const traco = Math.max(1, R * 0.007);
  g.strokeStyle = cores.metal;
  g.lineWidth = traco;
  g.globalAlpha = 0.5 * alfa;
  for (const k of [1, 1.09]) {
    g.beginPath();
    g.arc(0, 0, raio * k, 0, VOLTA);
    g.stroke();
  }
  const graus = preludio * 6;
  for (let i = 0; i < graus; i++) {
    const a = (i / graus) * VOLTA, [s, c] = [Math.sin(a), -Math.cos(a)];
    const dentro = i % 6 ? 1.055 : 1.02;
    g.beginPath();
    g.moveTo(s * raio * dentro, c * raio * dentro);
    g.lineTo(s * raio * 1.09, c * raio * 1.09);
    g.stroke();
  }

  // ---------- o arco ----------
  // Dá o passo no golpe do segundo e descansa até o próximo.
  const andou = t < 0 ? (preludio - n + (op.quieto ? 1 : 1 - (1 - prender(u / 0.55)) ** 4)) / preludio : 1;
  const ponta = andou * VOLTA;
  g.strokeStyle = cores.luz;
  g.globalAlpha = alfa;
  g.lineWidth = traco * 3.2;
  g.beginPath();
  g.arc(0, 0, raio, -Math.PI / 2, -Math.PI / 2 + ponta);
  g.stroke();
  const feitos = t < 0 ? preludio - n : preludio;
  for (let i = 1; i <= feitos; i++) {
    const a = (i / preludio) * VOLTA;
    rosa(g, Math.sin(a) * raio, -Math.cos(a) * raio, R * 0.052, cores.luz, cores.metal, alfa);
  }
  if (t < 0) {
    const [px, py] = [Math.sin(ponta) * raio, -Math.cos(ponta) * raio];
    brilho(g, px, py, R * 0.3, cores.luz, alfa * (0.5 + 0.4 * 2 ** (-u / 0.2)));
    rosa(g, px, py, R * 0.095, cores.luz, cores.metal, alfa, op.quieto ? 0 : t * 0.8);
  }

  // ---------- o eco de cada golpe ----------
  if (!op.quieto && t < 0) {
    const forca = (n <= 3 ? 0.75 : 0.42) * (1 - u) ** 2 * alfa;
    g.strokeStyle = cores.luz;
    g.lineWidth = traco * (1 + 2 * (1 - u));
    g.globalAlpha = forca;
    g.beginPath();
    g.arc(0, 0, raio * (1.09 + 0.5 * (1 - (1 - u) ** 3)), 0, VOLTA);
    g.stroke();
  }

  // ---------- o número ----------
  const escrever = (qual: number, quanto: number, escala: number) => {
    if (quanto <= 0.004) return;
    const { tela, lado } = pintar(String(qual), R * 1.12 * (CORPO[qual] ?? 1), op.fonte, cores.luz, dpr);
    g.globalAlpha = quanto;
    g.drawImage(tela, (-lado * escala) / 2, (-lado * escala) / 2, lado * escala, lado * escala);
  };
  if (t < 0) {
    const respira = op.quieto ? 1 : 1 + 0.018 * Math.cos((t / op.batida) * VOLTA);
    const golpe = op.quieto ? 0 : 0.2 * 2 ** (-u / 0.07);
    brilho(g, 0, 0, R * 1.15, cores.luz, (0.1 + 0.3 * 2 ** (-u / 0.22)) * alfa);
    // O número que sai abre caminho para o que entra.
    if (n < preludio) escrever(n + 1, alfa * (1 - prender(u / 0.24)) * 0.45, op.quieto ? 1 : 1 + 0.34 * u);
    escrever(n, alfa * passo(u, 0, op.quieto ? 0.3 : 0.09), respira * (1 + golpe));
  } else {
    // O um se desfaz em luz junto com o anel.
    escrever(1, sai ** 2, op.quieto ? 1 : 1 + 1.1 * prender(t / 0.75));
  }
  g.restore();
}
