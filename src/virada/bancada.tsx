/**
 * Só em desenvolvimento (`npm run dev`, /bancada.html): roda uma virada fora do site, em qualquer segundo.
 *   await virada.em('indicacoes', 4.2)     congela no segundo 4.2 da chegada das indicações
 *   virada.tocar('indicacoes', -3)         roda de -3 em diante, com som se houver gesto antes
 */
import '@fontsource-variable/grenze-gotisch';
import '@/estilo/tokens.css';
import '@/estilo/base.css';
import { createRoot } from 'react-dom/client';
import { Ceu } from '@/ceu/Ceu';
import { ceu } from '@/ceu/contrato';
import { type Fase, FASES } from '@/nucleo/tipos';
import { prepararArmazem } from '@/nucleo/armazem';
import { ligarSomNoPrimeiroGesto, som } from '@/som';
import { encenar } from './encenar';
import { enquadrar } from './enquadre';
import { escreverRoteiro } from './roteiro';

const tela = document.createElement('canvas');
tela.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:5;pointer-events:none';
document.documentElement.dataset.virada = '';
let parar = () => {};
let calar = () => {};
const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const quadros = async (n: number) => {
  for (let i = 0; i < n; i++) await new Promise((ok) => requestAnimationFrame(ok));
};

function montar(para: Fase, relogio: () => number, deFase: Fase = FASES[Math.max(0, FASES.indexOf(para) - 1)]!) {
  const r = escreverRoteiro(deFase, para);
  parar();
  calar();
  // O mesmo enquadre e o mesmo vão do título que o site usa (src/virada/Virada.tsx).
  const { camera, ...resto } = enquadrar().ceu;
  ceu.ajustar({ ...resto, horaForcada: r.horaDe });
  ceu.mirar(camera.x, camera.y, camera.zoom, 'corte');
  // Uma virada já inteira corta para a hora de antes; sem isso ela chegaria em três segundos, e a foto sairia misturada.
  ceu.reger({ vira: { para: r.horaDe, modo: 'onda', x: 0.5, y: 0.5, quanto: 1 } });
  document.documentElement.dataset.hora = r.horaDe;
  return { r, ligar: () => void (parar = encenar(tela, r, { relogio, lugares: new Set(Array.from({ length: 23 }, (_, i) => i)), miolo: () => enquadrar().legenda, aoFalhar: (e) => console.error(e) })) };
}
/** As cores do CSS trocam no zero, como no site. */
const trocarCores = (hora: string) => void (document.documentElement.dataset.hora = hora);

export const virada = {
  async em(para: Fase, t: number, deFase?: Fase) {
    let agora = Math.min(t, -0.01);
    const { r, ligar } = montar(para, () => agora, deFase);
    await esperar(400);
    ligar();
    await quadros(3);
    if (t >= 0) {
      trocarCores(r.hora);
      agora = 0;
      await quadros(2);
    }
    agora = t;
    await esperar(700);
    return r;
  },
  async tocar(para: Fase, de = -10, deFase?: Fase) {
    let zero = Infinity;
    const { r, ligar } = montar(para, () => (performance.now() - zero) / 1000, deFase);
    await Promise.all([som.prepararVirada(r), esperar(400)]);
    zero = performance.now() - de * 1000;
    ligar();
    calar = som.virada(r, zero);
    setTimeout(() => trocarCores(r.hora), Math.max(0, -de * 1000));
    return r;
  },
  parar() {
    parar();
    calar();
  },
};
(window as unknown as { virada: typeof virada }).virada = virada;

void prepararArmazem().then(() => {
  createRoot(document.getElementById('raiz')!).render(<Ceu />);
  document.body.append(tela);
  ligarSomNoPrimeiroGesto();
});
