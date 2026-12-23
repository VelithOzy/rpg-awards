/** Texto pela metade, guardado neste aparelho até ser enviado ou apagado. */
import { useCallback, useRef, useState } from 'react';
import { armazem } from '@/nucleo/armazem';
import { emBranco, type Escrita, temAlgo } from './modelo';

export interface Rascunho {
  escrita: Escrita;
  /** Id reservado para o envio: tentar de novo depois de uma falha não duplica. */
  id: string;
  em: number;
}

const PREFIXO = 'rpga:rascunho:';
const chaveDe = (jogadorId: string, qual: string) => `${PREFIXO}${jogadorId}:${qual}`;

function ler(chave: string): Rascunho | null {
  try {
    const r = JSON.parse(localStorage.getItem(chave) ?? 'null') as Rascunho | null;
    return r?.escrita && r.id ? { ...r, escrita: { ...emBranco(), ...r.escrita } } : null;
  } catch {
    return null;
  }
}
function guardar(chave: string, r: Rascunho | null) {
  try {
    if (r) localStorage.setItem(chave, JSON.stringify(r));
    else localStorage.removeItem(chave);
  } catch {
    /* sem espaço ou sem permissão: o texto continua na tela */
  }
}

export const apagarRascunho = (jogadorId: string, qual: string) => guardar(chaveDe(jogadorId, qual), null);

/** Rascunhos de indicações novas, por arcano. Edições em curso ficam de fora. */
export function lerRascunhos(jogadorId: string): Record<string, Rascunho> {
  const saida: Record<string, Rascunho> = {};
  const inicio = chaveDe(jogadorId, '');
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      const qual = k.startsWith(inicio) ? k.slice(inicio.length) : '';
      const r = qual && !qual.startsWith('edicao:') ? ler(k) : null;
      if (r) saida[qual] = r;
    }
  } catch {
    /* navegador sem armazenamento */
  }
  return saida;
}

/**
 * O formulário vivo, com cópia em disco a cada letra. `qual` é o id do arcano, 'rapida' ou
 * 'edicao:{id}'; `inicial` é o ponto de partida quando não há rascunho.
 */
export function useRascunho(jogadorId: string, qual: string, inicial: () => Escrita = emBranco) {
  const chave = chaveDe(jogadorId, qual);
  const [r, setR] = useState(() => {
    const salvo = ler(chave);
    return { escrita: salvo?.escrita ?? inicial(), id: salvo?.id ?? armazem().novoId(), em: salvo?.em ?? 0, recuperado: !!salvo };
  });
  const vivo = useRef(r);
  vivo.current = r;
  const mudar = useCallback((parte: Partial<Escrita>) => {
    const escrita = { ...vivo.current.escrita, ...parte };
    const novo = { ...vivo.current, escrita, em: Date.now() };
    vivo.current = novo;
    guardar(chave, temAlgo(escrita) ? { escrita, id: novo.id, em: novo.em } : null);
    setR(novo);
  }, [chave]);
  const limpar = useCallback(() => {
    guardar(chave, null);
    const novo = { escrita: emBranco(), id: armazem().novoId(), em: 0, recuperado: false };
    vivo.current = novo;
    setR(novo);
  }, [chave]);
  return { ...r, mudar, limpar, vivo };
}
