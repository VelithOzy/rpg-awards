import { useCallback, useEffect, useRef, useState } from 'react';
import { armazem } from '@/nucleo/armazem';
import { ErroDoClaude, type Gasto, lerComClaude, type Progresso, useChave } from './claude';
import { ErroDeResposta, lerResposta, type RespostaLida } from './colar';
import { compor, comporLocal, type Dados, type Escopo, recortar } from './ler';
import type { Entrada, Leitura } from './modelo';

export interface Feito { leitura: Leitura; aviso?: string }

/** Um leitor por escopo. Entrega a leitura já conferida; quem decide onde guardar é a tela. */
export function useLeitor(escopo: Escopo, tudo: Entrada, leitura: Leitura | null, aoLer: (f: Feito) => void) {
  const [progresso, setProgresso] = useState<Progresso | null>(null);
  const [erro, setErro] = useState<{ texto: string; onde: 'local' | 'claude' | 'colar'; chave?: boolean } | null>(null);
  const [gasto, setGasto] = useState<Gasto | null>(null);
  const corte = useRef<AbortController | null>(null);
  useEffect(() => () => corte.current?.abort(), []);
  const agora = useRef({ escopo, tudo, leitura, aoLer });
  agora.current = { escopo, tudo, leitura, aoLer };

  const dados = (fonte: Dados['fonte'], modelo?: string): Dados => ({ id: armazem().novoId(), fonte, em: armazem().agora(), ...(modelo && { modelo }) });
  const tentar = useCallback((onde: 'local' | 'claude' | 'colar', f: () => Feito) => {
    try {
      setErro(null);
      agora.current.aoLer(f());
    } catch (e) {
      if (!(e instanceof ErroDeResposta)) console.error(e);
      setErro({ onde, texto: (e as Error).message });
    }
  }, []);

  const local = () => tentar('local', () => ({ leitura: comporLocal(escopo, tudo, leitura, dados('local')) }));
  const colar = (texto: string, naMao?: RespostaLida['pedido']) => tentar('colar', () => {
    const lida = lerResposta(texto, tudo, leitura ?? undefined, naMao);
    return { leitura: compor(escopo, lida.proposta, tudo, leitura, dados('colado')), aviso: lida.aviso };
  });
  const claude = async () => {
    const c = (corte.current = new AbortController());
    setErro(null);
    setGasto(null);
    setProgresso({ fase: 'lendo', feitas: 0, total: recortar(escopo, tudo, leitura).indicacoes.length, parte: 1, partes: 1 });
    try {
      const r = await lerComClaude(recortar(escopo, tudo, leitura), {
        chave: useChave.getState().chave, sinal: c.signal, aoProgredir: setProgresso, leitura: escopo.tipo === 'novas' && leitura ? leitura : undefined,
      });
      setGasto(r.gasto);
      // Uma leitura demora: o que valeu é o estado de agora, com o que chegou e mudou no meio.
      const { escopo: e, tudo: t, leitura: l } = agora.current;
      tentar('claude', () => ({ leitura: compor(e, r.proposta, t, l, dados('claude', r.modelo)), aviso: r.falha && `${r.falha.message} O que faltou ler ficou a conferir.` }));
    } catch (e) {
      const f = e instanceof ErroDoClaude ? e : null;
      if (f?.tipo !== 'cancelado') setErro({ onde: 'claude', texto: f?.message ?? 'Algo deu errado na leitura. Tente de novo.', chave: f?.tipo === 'chave' });
    } finally {
      corte.current = null;
      setProgresso(null);
    }
  };
  return { progresso, erro, gasto, local, colar, claude, cancelar: () => corte.current?.abort() };
}
export type Leitor = ReturnType<typeof useLeitor>;
