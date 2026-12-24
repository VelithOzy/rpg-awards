import { useEffect, useMemo, useRef } from 'react';
import { gravar, ler } from '@/casca/guardado';
import type { Arcano } from '@/nucleo/tipos';
import { som } from '@/som';
import { alturaNoCeu } from './canto';
import { criarOuvido } from './segredo';

const CHAVE = 'rpga:dragao:canto';
const DICA = ['Cinco estrelas, sem pressa: um salto, um passo atrás,', 'um salto menor, um passo atrás. E ele responde.'];
const DEPOIS = ['Você tocou, e ele respondeu.', 'Quem canta com o dragão nunca perde o norte.'];
/** Nota segurada este tanto, em ms, é nota tocada. Menos que isto, a mão só passava. */
const SEGURADA = 320;
/** Um respiro entre a última nota da pessoa e a primeira do dragão, em ms. */
const RESPIRO = 520;

/** Atravessa as visitas às cartas: quem toca clicando sai do mapa e volta. */
const ouvido = criarOuvido();

/** Escuta as estrelas tocadas e, no contorno certo, faz o dragão responder. `escrever` põe a dica na letra miúda do mapa. */
export function useSegredo(responder: (em: number) => { viagem: number; aoChegar: () => void }, escrever: (linhas: readonly string[]) => void) {
  const op = useRef({ responder, escrever });
  op.current = { responder, escrever };
  const relogios = useRef({ nota: 0, resposta: 0, chegada: 0 });
  useEffect(() => {
    op.current.escrever(ler(CHAVE) ? DEPOIS : DICA);
    const r = relogios.current;
    return () => Object.values(r).forEach(window.clearTimeout);
  }, []);
  return useMemo(() => {
    const ouvir = (a: Arcano) => {
      if (!som.ativo || !ouvido.ouvir(a.id, alturaNoCeu(a.lugar), performance.now())) return;
      relogios.current.resposta = window.setTimeout(() => {
        som.estrela('segredo', { altura: 0 });
        const { viagem, aoChegar } = op.current.responder(performance.now());
        relogios.current.chegada = window.setTimeout(aoChegar, viagem);
        gravar(CHAVE, '1');
        op.current.escrever(DEPOIS);
      }, RESPIRO);
    };
    return {
      segurar(a: Arcano) {
        clearTimeout(relogios.current.nota);
        relogios.current.nota = window.setTimeout(() => ouvir(a), SEGURADA);
      },
      largar: () => clearTimeout(relogios.current.nota),
      tocar: ouvir,
    };
  }, []);
}
