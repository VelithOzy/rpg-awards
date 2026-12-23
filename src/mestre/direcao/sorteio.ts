import { apurar } from '@/nucleo/dados';
import type { Indicado, Revelado } from '@/nucleo/tipos';

/**
 * Ensaio: uma votação inventada para cada categoria, para não estragar a surpresa de quem dirige.
 * Os votos são sorteados e a conta é a de verdade, então quem vence é sempre quem somou mais.
 */
export function sortearRevelado(arcanoId: string, lista: Indicado[], pessoas: number, placar: boolean, sorte = Math.random): Omit<Revelado, 'em'> {
  const tentar = () => {
    // Cada carta com a sua fama: sem isso todo placar sairia parelho.
    const fama = lista.map((i) => ({ id: i.id, peso: 0.25 + sorte() }));
    const tirar = (de: typeof fama) => {
      let r = sorte() * de.reduce((s, x) => s + x.peso, 0);
      return (de.find((x) => (r -= x.peso) < 0) ?? de.at(-1))?.id;
    };
    const votos = Object.fromEntries(Array.from({ length: Math.max(1, pessoas) }, (_, k) => {
      const primeira = tirar(fama)!;
      const segunda = tirar(fama.filter((x) => x.id !== primeira));
      return [String(k), { [arcanoId]: { primeira, ...(segunda && { segunda }) } }];
    }));
    return apurar(arcanoId, lista, votos);
  };
  let a = tentar();
  // Empate acontece na vida, mas num ensaio cansa. Se insistir, todos os empatados levam.
  for (let k = 0; k < 12 && a.lideres.length > 1; k++) a = tentar();
  return { arcanoId, vencedores: Object.fromEntries(a.lideres.map((id) => [id, true as const])), ...(placar && { placar: a.placar, primeiras: a.primeiras }) };
}
