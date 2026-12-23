import { fabricar, type Receita } from './oficina';

// Sintetiza fora da linha principal: uma textura custa uns 30 ms, o que derrubaria quadros da carta.
self.onmessage = (e: MessageEvent<{ id: number; receita: Receita; taxa: number }>) => {
  const { id, receita, taxa } = e.data;
  const a = fabricar(receita, taxa);
  self.postMessage({ id, ...a }, { transfer: a.canais.map((c) => c.buffer) });
};
