import { beforeEach, describe, expect, it, vi } from 'vitest';

// O jsdom não tem AudioContext: é o mesmo caso de um navegador sem Web Audio.
beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
const carregar = () => import('./index');

describe('som', () => {
  it('sem Web Audio, nada quebra e nada toca', async () => {
    const { som, ligarSomNoPrimeiroGesto } = await carregar();
    const parar = ligarSomNoPrimeiroGesto();
    expect(ligarSomNoPrimeiroGesto()).toBe(parar);
    window.dispatchEvent(new Event('click'));
    await som.iniciar();
    som.ambiente('meianoite');
    som.tocar('selar');
    expect(som.ativo).toBe(false);
    parar();
  });
  it('lembra volume e mudo na próxima visita, dentro de 0 a 1', async () => {
    const { som } = await carregar();
    const avisos = vi.fn();
    const parar = som.assinar(avisos);
    som.definirVolume({ musica: 3, geral: -1 });
    som.definirMudo(true);
    expect(avisos).toHaveBeenCalledTimes(2);
    parar();
    som.definirVolume({ efeitos: 0.3 });
    expect(avisos).toHaveBeenCalledTimes(2);

    vi.resetModules();
    const outra = (await carregar()).som;
    expect(outra.mudo).toBe(true);
    expect(outra.volume).toEqual({ geral: 0, musica: 1, efeitos: 0.3 });
  });
  it('preferência estragada volta ao padrão', async () => {
    localStorage.setItem('rpga:som', '{"volume":{"geral":"alto"},"mudo":"sim"}');
    const { som } = await carregar();
    expect(som.mudo).toBe(false);
    expect(som.volume).toEqual({ geral: 0.8, musica: 0.6, efeitos: 0.8 });
    localStorage.setItem('rpga:som', 'não é json');
    vi.resetModules();
    expect((await carregar()).som.volume.geral).toBe(0.8);
  });
});
