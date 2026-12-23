/** O bilhete que se dobra em três, encolhe e sai como cometa. Fica por cima da tela, fora do React. */
import { ceu } from '@/ceu/contrato';
import type { Tintas } from '@/nucleo/tipos';

export interface Dobradura {
  /** O papel terminou de se dobrar. */
  dobrada: Promise<void>;
  /** Gravou: some num cometa até a estrela. Resolve quando ele chega. */
  lancar: (para: { x: number; y: number }) => Promise<void>;
  /** Não gravou: abre de novo e devolve a folha. */
  desdobrar: () => Promise<void>;
}

const MOLA = 'cubic-bezier(0.3, 0.7, 0.2, 1)';
export const VOO = 720;

export function dobrar(folha: HTMLElement, texto: string, motivo: string | undefined, tintas: Tintas): Dobradura {
  const r = folha.getBoundingClientRect();
  const largura = Math.min(r.width, 520);
  const altura = Math.min(Math.max(r.height, 180), 330);
  const caixa = document.createElement('div');
  caixa.className = 'dobra papel';
  caixa.setAttribute('aria-hidden', 'true');
  Object.assign(caixa.style, { width: `${largura}px`, height: `${altura}px`, left: `${r.left + (r.width - largura) / 2}px`, top: `${Math.max(8, Math.min(r.top + (r.height - altura) / 2, innerHeight - altura - 8))}px` });
  caixa.style.setProperty('--papel', tintas.papel);
  caixa.style.setProperty('--tinta', tintas.tinta);
  caixa.style.setProperty('--realce', tintas.realce);
  const paineis = [0, 1, 2].map((n) => {
    const p = document.createElement('div');
    p.className = 'dobra-painel';
    p.style.top = `${(n * 100) / 3}%`;
    p.style.transformOrigin = n === 0 ? '50% 100%' : '50% 0';
    p.style.zIndex = String(n === 1 ? 1 : 2);
    const frente = document.createElement('div');
    frente.className = 'dobra-frente';
    const miolo = document.createElement('div');
    miolo.className = 'dobra-miolo';
    miolo.style.height = `${altura}px`;
    miolo.style.top = `${(-n * altura) / 3}px`;
    const t = document.createElement('p');
    t.textContent = texto;
    miolo.append(t);
    if (motivo) {
      const m = document.createElement('small');
      m.textContent = motivo;
      miolo.append(m);
    }
    frente.append(miolo);
    const costas = document.createElement('div');
    costas.className = 'dobra-costas';
    p.append(frente, costas);
    caixa.append(p);
    return p;
  });
  document.body.append(caixa);

  const anims = [
    caixa.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, fill: 'both' }),
    paineis[2]!.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(179deg)' }], { duration: 250, delay: 90, easing: MOLA, fill: 'both' }),
    paineis[0]!.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-179.500deg)' }], { duration: 250, delay: 220, easing: MOLA, fill: 'both' }),
    caixa.animate([{ transform: 'none' }, { transform: 'scale(0.86) rotate(-1.5deg)' }], { duration: 470, easing: MOLA, fill: 'both' }),
  ];
  const fim = (a: Animation) => a.finished.then(() => {}, () => {});
  return {
    dobrada: Promise.all(anims.map(fim)).then(() => {}),
    async lancar(para) {
      const x = r.left + r.width / 2;
      const y = parseFloat(caixa.style.top) + altura / 2;
      const some = caixa.animate(
        [{ transform: 'scale(0.86) rotate(-1.5deg)', opacity: 1 }, { transform: 'translateY(-18px) scale(0.1) rotate(-38deg)', opacity: 1, offset: 0.9 }, { transform: 'translateY(-20px) scale(0.04) rotate(-46deg)', opacity: 0 }],
        { duration: 250, easing: 'cubic-bezier(0.5, 0, 0.8, 0.6)', fill: 'forwards' },
      );
      await fim(some);
      caixa.remove();
      ceu.efeito({ tipo: 'cometa', de: { x, y: y - 18 }, para, cor: tintas.papel, ms: VOO });
      await new Promise((ok) => setTimeout(ok, VOO));
    },
    async desdobrar() {
      for (const a of anims) a.reverse();
      await Promise.all(anims.map(fim));
      caixa.remove();
    },
  };
}
