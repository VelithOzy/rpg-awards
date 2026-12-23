import { fabricar, type Receita } from './oficina';

// Sintetiza fora da linha principal: uma textura custa uns 30 ms, o que derrubaria quadros da carta.
self.onmessage = (e: MessageEvent<{ receita: Receita; taxa: number }>) => {
  const a = fabricar(e.data.receita, e.data.taxa);
  self.postMessage(a, { transfer: a.canais.map((c) => c.buffer) });
};
