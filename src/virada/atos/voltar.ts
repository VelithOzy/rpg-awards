import { POLO } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import { type CriarAto, golpe, type PalcoDoAto, passo, prender } from '../ato';
import { marcasDe } from '../roteiro';
import { brilho, dragaoDoMapa, risco, rosa } from './comum';

const VOLTA = Math.PI * 2;
/** Quanto o céu toma de impulso antes de rebobinar, em radianos. */
const IMPULSO = 0.95;
/** Segundos em que o tempo anda para trás. */
const RECUO = 3.6;

/** O mestre desfez uma fase: o céu prende o fôlego, o rastro das estrelas gira ao contrário e a hora antiga volta. Sem festa. */
export const voltar: CriarAto = (r) => {
  const motivo = marcasDe(r, 'motivo').map((m) => m.em);
  const P = r.preludio;
  /** O que já se andou para trás, de 0 a 1. */
  const recuou = (t: number) => passo(t, 0, RECUO);

  return {
    virar: { modo: 'fecha', ms: 2600, ...POLO },

    reger: (t) => ({
      // Vai um pouco adiante, devagar, e volta por onde veio: acaba exatamente onde estava.
      volta: IMPULSO * passo(t, -Math.min(P, 5), 0) * (1 - recuou(t)),
      rastro: 0.75 * passo(t, -Math.min(P, 5), -0.2) * (1 - passo(t, RECUO * 0.55, RECUO + 0.4)),
      sombra: 0.4 * passo(t, -Math.min(P, 4), -0.2) * (1 - passo(t, 0.4, 2.8)),
      clarao: 0.24 * golpe(t, 0, 0.08, 0.3),
      luzEm: POLO,
      ondas: t < 0 ? [] : [{ ...POLO, raio: 0.9 * (1 - prender(t / 1.6)), forca: 0.6 * (1 - passo(t, 0.9, 1.6)) }],
    }),

    desenhar(t, p) {
      // Cada nota corre da cabeça para a cauda, no sentido de quem desfaz.
      const nota = (n: number) => 0.6 * motivo.reduce((s, em) => s + golpe(t, em + (ESTRELAS.length - 1 - n) * 0.02, 0.07, 0.28), 0);
      dragaoDoMapa(p, 1 - 0.75 * passo(t, -Math.min(P, 4), -0.3) * (1 - passo(t, 0.8, RECUO)), (n) => Math.min(1, nota(n)));
      mostrador(t, p);
    },
  };

  /** Um mostrador só de traços, com um ponteiro que desanda uma volta inteira e apaga os minutos por onde passa. */
  function mostrador(t: number, p: PalcoDoAto) {
    const vem = passo(t, -0.12, 0.25), some = 1 - passo(t, RECUO - 1, RECUO);
    if (vem <= 0 || some <= 0) return;
    const { g, cores } = p, x = POLO.x * p.largura, y = POLO.y * p.altura;
    const raio = Math.min(p.altura * 0.165, p.largura * 0.3), k = raio / 190;
    const angulo = -VOLTA * recuou(t);
    g.save();
    g.translate(x, y);
    g.fillStyle = cores.metal;
    for (let i = 0; i < 60; i++) {
      // O minuto se apaga quando o ponteiro o desfaz.
      const passou = prender((-angulo - (VOLTA * (60 - i)) / 60) * 5 + 0.5), longo = i % 5 ? 0.045 : 0.1;
      if (passou >= 1 && i) continue;
      const a = (i / 60) * VOLTA, [s, c] = [Math.sin(a), -Math.cos(a)];
      g.globalAlpha = 0.85 * vem * some * (1 - passou);
      risco(g, [{ x: s * raio * (1 - longo), y: c * raio * (1 - longo) }, { x: s * raio, y: c * raio }], (i % 5 ? 1.6 : 3.4) * k, () => 1);
    }
    g.rotate(angulo);
    const alfa = vem * some;
    g.fillStyle = cores.luz;
    g.globalAlpha = alfa;
    risco(g, [{ x: 0, y: raio * 0.16 }, { x: 0, y: -raio * 0.4 }, { x: 0, y: -raio * 0.97 }], 8 * k, (v) => (v < 0.6 ? 0.35 + v : (1 - v) * 2.3));
    // O rastro do ponteiro fica à direita dele: o tempo anda para trás.
    g.strokeStyle = cores.luz;
    for (let j = 0; j < 14; j++) {
      g.globalAlpha = 0.5 * alfa * (1 - j / 14) ** 2;
      g.lineWidth = 2.6 * k;
      g.beginPath();
      g.arc(0, 0, raio * 0.97, -Math.PI / 2 + j * 0.05, -Math.PI / 2 + (j + 1) * 0.05);
      g.stroke();
    }
    brilho(g, 0, -raio * 0.97, 26 * k, cores.luz, 0.8 * alfa);
    rosa(g, 0, -raio * 0.78, 20 * k, cores.texto, cores.metal, alfa);
    rosa(g, 0, 0, 24 * k, cores.texto, cores.metal, alfa, -angulo);
    g.restore();
  }
};
