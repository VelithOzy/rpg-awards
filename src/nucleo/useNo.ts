import { useCallback, useSyncExternalStore } from 'react';
import { armazem } from './armazem';

export interface EstadoNo<T> {
  valor: T | null;
  carregando: boolean;
  erro: Error | null;
}

interface Entrada {
  estado: EstadoNo<unknown>;
  ouvintes: Set<() => void>;
  cancelar: () => void;
  relogio?: ReturnType<typeof setTimeout>;
  adeus?: ReturnType<typeof setTimeout>;
}

const VAZIO: EstadoNo<never> = { valor: null, carregando: false, erro: null };
const CARREGANDO: EstadoNo<never> = { valor: null, carregando: true, erro: null };
const entradas = new Map<string, Entrada>();

/** O Realtime Database derruba o ouvinte quando nega leitura; aqui ele volta sozinho. */
const TENTAR_DE_NOVO = 3000;

function ligar(caminho: string, e: Entrada) {
  e.cancelar();
  e.cancelar = armazem().observar(
    caminho,
    (valor) => {
      e.estado = { valor, carregando: false, erro: null };
      e.ouvintes.forEach((o) => o());
    },
    (erro) => {
      e.estado = { valor: null, carregando: false, erro };
      e.ouvintes.forEach((o) => o());
      clearTimeout(e.relogio);
      e.relogio = setTimeout(() => ligar(caminho, e), TENTAR_DE_NOVO);
    },
  );
}

function assinar(caminho: string, ouvinte: () => void) {
  let e = entradas.get(caminho);
  if (!e) {
    e = { estado: CARREGANDO, ouvintes: new Set(), cancelar: () => {} };
    entradas.set(caminho, e);
    ligar(caminho, e);
  }
  const atual = e;
  clearTimeout(atual.adeus);
  atual.ouvintes.add(ouvinte);
  return () => {
    atual.ouvintes.delete(ouvinte);
    if (atual.ouvintes.size) return;
    // Segura um pouco: trocar de tela não derruba e refaz a mesma escuta.
    atual.adeus = setTimeout(() => {
      clearTimeout(atual.relogio);
      atual.cancelar();
      entradas.delete(caminho);
    }, 5000);
  };
}

/** Refaz agora as escutas negadas. Chamado quando a sessão ou a fase muda. */
export function religarNegados() {
  for (const [caminho, e] of entradas) if (e.estado.erro) ligar(caminho, e);
}

/** Zera o cache: ao sair ou trocar de pessoa, nada da anterior fica na tela. */
export function religarTudo() {
  for (const [caminho, e] of entradas) {
    e.estado = CARREGANDO;
    ligar(caminho, e);
    e.ouvintes.forEach((o) => o());
  }
}

/** Escuta um caminho do banco. `null` não escuta nada. */
export function useNo<T>(caminho: string | null): EstadoNo<T> {
  const sub = useCallback((o: () => void) => (caminho ? assinar(caminho, o) : () => {}), [caminho]);
  const foto = useCallback(
    () => (caminho ? (entradas.get(caminho)?.estado ?? CARREGANDO) : VAZIO) as EstadoNo<T>,
    [caminho],
  );
  return useSyncExternalStore(sub, foto, foto);
}
