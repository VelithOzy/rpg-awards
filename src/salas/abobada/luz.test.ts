import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerCor, misturar, vigiarCores } from './cores';
import { curva, passagem } from './curvas';

describe('cores do canvas', () => {
  it('lê o que o CSS escreve e o que o navegador devolve', () => {
    expect(lerCor(' #ff8000 ')).toEqual([255, 128, 0]);
    expect(lerCor('rgb(10, 20, 30)')).toEqual([10, 20, 30]);
    expect(lerCor('')).toEqual([255, 255, 255]);
  });

  it('mistura como o color-mix em oklab', () => {
    expect(misturar([255, 255, 255], [0, 0, 0], 0.5).map(Math.round)).toEqual([99, 99, 99]);
    expect(misturar([12, 90, 200], [255, 255, 255], 1).map(Math.round)).toEqual([12, 90, 200]);
  });

  describe('paleta', () => {
    const raiz = document.documentElement;
    beforeEach(() => raiz.style.setProperty('--luz', '#112233'));
    afterEach(() => {
      vi.restoreAllMocks();
      raiz.removeAttribute('style');
    });

    it('só pergunta ao navegador enquanto a hora passa', async () => {
      const paleta = vigiarCores();
      const t = performance.now();
      const antes = paleta.ler(t);
      paleta.ler(t + 60_000);
      const pergunta = vi.spyOn(window, 'getComputedStyle');
      expect(paleta.ler(t + 61_000)).toBe(paleta.ler(t + 62_000));
      expect(pergunta).not.toHaveBeenCalled();
      raiz.style.setProperty('--luz', '#445566');
      raiz.dataset.hora = 'noite';
      await Promise.resolve();
      expect(paleta.ler(performance.now()).luz).not.toBe(antes.luz);
      paleta.parar();
    });
  });
});

describe('passagem', () => {
  it('a curva começa em 0, termina em 1 e segue a do CSS', () => {
    const c = curva(0.42, 0, 0.58, 1);
    expect([c(0), c(1)]).toEqual([0, 1]);
    expect(c(0.5)).toBeCloseTo(0.5, 2);
  });

  it('muda de rumo de onde estiver, sem salto', () => {
    const v = passagem(0);
    v.ir(1, 0, 100);
    const meio = v.em(50);
    expect(meio).toBeGreaterThan(0.3);
    v.ir(0, 50, 100);
    expect(v.em(50)).toBeCloseTo(meio, 5);
    expect([v.passando(149), v.passando(150), v.em(150)]).toEqual([true, false, 0]);
  });
});
