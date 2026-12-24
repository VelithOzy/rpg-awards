import type { Janela } from './governador';

/** Pouco mais de um segundo, e quadros bastantes para a mediana dizer alguma coisa. */
const DURACAO = 1500, MINIMO = 12;
/** Com a página parada, descansa isto entre duas contas: contar pede todos os quadros da tela. */
const DESCANSO = 8000;

/** Conta os quadros e, a cada janela, diz de quanto em quanto tempo eles vieram, quanto a thread principal trabalhou em cada um, e quantos ms faz da janela anterior. */
export function criarCronista(aoFechar: (j: Pick<Janela, 'quadro' | 'ocupada'>, ms: number) => void) {
  const duracoes: number[] = [];
  let anterior = 0, inicio = 0, fechou = 0, descansaAte = 0, quadroEm = 0, ocupadaMs = 0, ocupadas = 0;
  // Um recado posto no quadro só é entregue quando acaba o trabalho dele, com estilo, layout e pintura.
  const recado = new MessageChannel();
  recado.port1.onmessage = () => {
    ocupadaMs += performance.now() - quadroEm;
    ocupadas++;
  };
  function zerar(agora: number) {
    inicio = agora;
    duracoes.length = ocupadaMs = ocupadas = 0;
  }
  return {
    /** Devolve se quer ver também o próximo. */
    quadro(agora: number, quieto = false): boolean {
      const d = agora - anterior;
      anterior = agora;
      if (agora < descansaAte && quieto) return false;
      // Fim do descanso, aba voltando ou depurador: este intervalo não conta.
      if (descansaAte || d > 900 || d <= 0) {
        if (!descansaAte) fechou = agora;
        descansaAte = 0;
        zerar(agora);
        return true;
      }
      const n = duracoes.push(d), ms = agora - inicio;
      if (n % 4 === 0) {
        quadroEm = agora;
        recado.port2.postMessage(0);
      }
      if (ms < DURACAO || n < MINIMO) return true;
      const quadro = duracoes.sort((a, b) => a - b)[n >> 1]!;
      const ocupada = ocupadas ? Math.min(1, ocupadaMs / ocupadas / quadro) : 0;
      zerar(agora);
      descansaAte = agora + DESCANSO;
      aoFechar({ quadro, ocupada }, agora - fechou);
      fechou = agora;
      return true;
    },
    parar: () => recado.port1.close(),
  };
}
