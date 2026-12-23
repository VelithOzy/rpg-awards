/**
 * O estado da mesa do Oráculo, fora do React: trocar de seção não perde o "desfazer",
 * e a gravação agendada acontece mesmo se a tela já fechou.
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { api } from '@/nucleo/api';
import { C } from '@/nucleo/caminhos';
import { useElenco, useLeituras, useTodasIndicacoes, useTodosArcanos } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import type { Indicacao } from '@/nucleo/tipos';
import { useNo } from '@/nucleo/useNo';
import { avisar } from '@/ui';
import { reconciliar } from './conferir';
import { garantir } from './ler';
import type { Entrada, Leitura } from './modelo';

interface Passo { leitura: Leitura; rotulo: string; /** O que foi gravado fora da leitura (indicados criados). */ volta?: () => Promise<unknown> }
interface Estado {
  /** Leitura aberta; null é a mais recente. */
  id: string | null;
  /** Mudança que o banco ainda não devolveu. */
  rascunho: Leitura | null;
  passado: Passo[];
  gravacao: 'guardada' | 'guardando' | 'falhou';
}
export const useAtelie = create<Estado>(() => ({ id: null, rascunho: null, passado: [], gravacao: 'guardada' }));

let relogio: ReturnType<typeof setTimeout> | undefined;
let vez = 0;
async function gravar() {
  clearTimeout(relogio);
  relogio = undefined;
  const { rascunho } = useAtelie.getState();
  if (!rascunho) return;
  const minha = ++vez;
  try {
    await api.salvarLeitura(rascunho);
    // Só larga o rascunho se nada mudou enquanto gravava.
    if (minha === vez && !relogio) useAtelie.setState({ rascunho: null, gravacao: 'guardada' });
  } catch (e) {
    console.error(e);
    if (minha !== vez) return;
    useAtelie.setState({ gravacao: 'falhou' });
    avisar({ tipo: 'erro', chave: 'oraculo', duracao: 0, texto: 'A leitura não foi guardada. Suas mudanças continuam nesta aba.', acao: { rotulo: 'Tentar de novo', aoTocar: () => void gravar() } });
  }
}
function por(leitura: Leitura) {
  useAtelie.setState({ rascunho: leitura, id: leitura.id, gravacao: 'guardando' });
  clearTimeout(relogio);
  relogio = setTimeout(() => void gravar(), 500);
}
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (relogio) void gravar(); });

export const atelie = {
  abrir: (id: string | null) => {
    if (relogio) void gravar();
    useAtelie.setState({ id, passado: [], rascunho: null });
  },
  /** Leitura nova, inteira: vira a aberta. */
  comecar: (leitura: Leitura) => {
    if (relogio) void gravar();
    useAtelie.setState({ passado: [] });
    por(leitura);
    return gravar();
  },
  mudar(de: Leitura, para: Leitura, indicacoes: Indicacao[], rotulo: string, volta?: Passo['volta']): boolean {
    if (para === de) return false;
    try {
      por(garantir(para, indicacoes));
    } catch (e) {
      avisar({ tipo: 'erro', texto: (e as Error).message });
      return false;
    }
    useAtelie.setState((s) => ({ passado: [...s.passado.slice(-49), { leitura: de, rotulo, volta }] }));
    return true;
  },
  async desfazer() {
    const { passado } = useAtelie.getState();
    const passo = passado.at(-1);
    if (!passo) return;
    try {
      await passo.volta?.();
    } catch {
      return void avisar({ tipo: 'erro', texto: 'Não consegui desfazer. Confira a conexão e tente de novo.' });
    }
    useAtelie.setState({ passado: passado.slice(0, -1) });
    por(passo.leitura);
    avisar({ chave: 'oraculo', texto: `Desfeito: ${passo.rotulo}` });
  },
};

/** Tudo o que a tela lê. `leitura` já vem reconciliada com as indicações de agora. */
export function useMesaDoOraculo() {
  const todos = useTodosArcanos();
  const elenco = useElenco();
  const indicacoes = useTodasIndicacoes();
  const no = useNo(C.todasIndicacoes);
  const noLeituras = useNo(C.leituras);
  const todas = useLeituras() as Leitura[];
  // O roteiro da noite mora no mesmo nó (ver src/mestre/direcao/estado.ts).
  const leituras = useMemo(() => todas.filter((l) => l.arcanos), [todas]);
  const { id, rascunho, passado, gravacao } = useAtelie();
  const entrada = useMemo((): Entrada => ({
    // Onde as campanhas já concorrem não há o que agrupar. Categoria desligada que já tem indicações continua na mesa: sumir com ela perderia o que foi agrupado.
    arcanos: todos.filter((a) => (a.ativo && !jaDefinida(a)) || indicacoes.some((i) => i.arcanoId === a.id)), indicacoes, elenco,
  }), [todos, indicacoes, elenco]);
  const guardada = rascunho ?? leituras.find((l) => l.id === id) ?? leituras[0] ?? null;
  // Sem as indicações carregadas, reconciliar esvaziaria a leitura inteira.
  const carregando = no.carregando || Boolean(no.erro) || noLeituras.carregando;
  const leitura = useMemo(() => (guardada && !carregando ? reconciliar(guardada, indicacoes) : null), [guardada, indicacoes, carregando]);
  return { entrada, arcanos: todos, leitura, leituras, carregando, passado, gravacao };
}
