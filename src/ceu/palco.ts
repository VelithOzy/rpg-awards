/** Chega por `import()`: junta o céu, as partículas e o plano B. */
import type { Hora } from '@/nucleo/tipos';
import { criarMotor } from './motor';
import { criarParticulas } from './particulas';
import { criarReserva } from './reserva';

export function montarPalco(caixa: HTMLElement, frente: HTMLElement, hora: Hora, reduzido: boolean) {
  const nova = (classe: string, dentro: HTMLElement) => {
    const c = document.createElement('canvas');
    c.className = classe;
    dentro.append(c);
    return c;
  };
  let tela = nova('ceu-tela', caixa);
  const aoPintar = () => (tela.dataset.pronto = '');
  let motor: { definirHora(h: Hora): void; parar(): void };
  let webgl = true;
  try {
    motor = criarMotor(tela, { hora, reduzido, aoPintar });
  } catch {
    webgl = false;
    tela.remove();
    tela = nova('ceu-tela', caixa);
    motor = criarReserva(tela, { hora, aoPintar });
  }
  const particulas = webgl ? criarParticulas(() => nova('ceu-particulas-tela', frente), reduzido) : null;
  return {
    definirHora: (h: Hora) => motor.definirHora(h),
    parar() {
      motor.parar();
      particulas?.parar();
      for (const c of [tela, ...frente.querySelectorAll('canvas')]) {
        // Devolve a memória da placa já; o navegador só guarda uns 16 contextos.
        if (webgl) c.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
        c.remove();
      }
    },
  };
}
