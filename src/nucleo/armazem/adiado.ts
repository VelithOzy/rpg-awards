import type { Armazem, Cancelar } from './tipos';

/**
 * Responde pelo armazém enquanto ele não chega: a porta aparece na hora, e o que ela escuta ou pede espera na fila.
 * Quem mandou esperar já sabe fazer isso, porque o banco de verdade também demora a responder.
 */
export function criarArmazemAdiado(modo: Armazem['modo'], chegada: Promise<Armazem>): Armazem {
  let real: Armazem | undefined;
  chegada.then((a) => (real = a), () => {});

  const quando = (assinar: (a: Armazem) => Cancelar): Cancelar => {
    if (real) return assinar(real);
    let cancelada = false;
    let soltar: Cancelar = () => {};
    // Se não chegar, quem avisa é src/main.tsx.
    chegada.then((a) => !cancelada && (soltar = assinar(a)), () => {});
    return () => {
      cancelada = true;
      soltar();
    };
  };
  return {
    modo,
    observar: (caminho, aoMudar, aoFalhar) => quando((a) => a.observar(caminho, aoMudar, aoFalhar)),
    observarConexao: (aoMudar) => quando((a) => a.observarConexao(aoMudar)),
    observarIdentidade: (aoMudar) => quando((a) => a.observarIdentidade(aoMudar)),
    ler: async (caminho) => (await chegada).ler(caminho),
    gravar: async (mudancas) => (await chegada).gravar(mudancas),
    aoDesconectar: async (caminho) => (await chegada).aoDesconectar(caminho),
    entrarAnonimo: async () => (await chegada).entrarAnonimo(),
    entrarComGoogle: async () => (await chegada).entrarComGoogle(),
    sair: async () => (await chegada).sair(),
    novoId: () => real?.novoId() ?? Date.now().toString(36) + Math.random().toString(36).slice(2, 12),
    agora: () => real?.agora() ?? Date.now(),
    carimbo: () => real?.carimbo() ?? { '.sv': 'timestamp' },
  };
}
