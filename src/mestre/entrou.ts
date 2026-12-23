import { useMemo } from 'react';
import { C } from '@/nucleo/caminhos';
import { useSessao } from '@/nucleo/sessao';
import { useNo } from '@/nucleo/useNo';

/** O convite de cada pessoa e quando ela entrou por ele pela última vez. */
export function useQuemEntrou() {
  const convites = useNo<Record<string, { jogadorId: string }>>(C.convites).valor;
  const sessoes = useNo<Record<string, { jogadorId: string; codigo: string; em: number }>>(`${C.edicao}/sessoes`).valor;
  const uid = useSessao((s) => s.uid);
  return useMemo(() => {
    const codigos = new Map(Object.entries(convites ?? {}).map(([codigo, c]) => [c.jogadorId, codigo]));
    const entrou = new Map<string, number>();
    /** Convite aberto na conta do mestre: não quer dizer que a pessoa entrou. */
    let meu: string | undefined;
    // Sessão de convite trocado não vale mais.
    for (const [quem, s] of Object.entries(sessoes ?? {})) if (codigos.get(s.jogadorId) === s.codigo) if (quem === uid) meu = s.jogadorId; else entrou.set(s.jogadorId, Math.max(entrou.get(s.jogadorId) ?? 0, s.em));
    return { codigos, entrou, meu };
  }, [convites, sessoes, uid]);
}
