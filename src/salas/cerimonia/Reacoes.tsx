import { useCallback, useEffect, useRef, useState } from 'react';
import { ceu } from '@/ceu/contrato';
import { api } from '@/nucleo/api';
import { useReacoes } from '@/nucleo/dados';
import type { TipoReacao } from '@/nucleo/tipos';
import { som } from '@/som';
import { COR_REACAO, NOME_REACAO, SigiloReacao } from '@/ui';

const TIPOS: TipoReacao[] = ['aplauso', 'faisca', 'coracao', 'caveira', 'dado'];
/** O banco recusa abaixo de 1 s entre envios. */
const ENTRE_ENVIOS = 1500;
const TETO = 20;

/** Junta os toques e manda no máximo um recado por vez, sempre do sigilo mais tocado. */
function useEnvio(jogadorId: string) {
  const pilha = useRef(new Map<TipoReacao, number>());
  const ultimo = useRef(0);
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined);
  const enviar = useCallback(() => {
    relogio.current = undefined;
    const [maior] = [...pilha.current].sort((a, b) => b[1] - a[1]);
    if (!maior) return;
    const [tipo, n] = maior;
    pilha.current.delete(tipo);
    ultimo.current = performance.now();
    // Reação perdida não merece aviso: a festa segue.
    api.reagir(jogadorId, tipo, Math.min(TETO, n)).catch((e: unknown) => console.warn('Reação não enviada:', e));
    if (pilha.current.size) relogio.current = setTimeout(enviar, ENTRE_ENVIOS);
  }, [jogadorId]);
  useEffect(() => () => clearTimeout(relogio.current), []);
  return useCallback((tipo: TipoReacao) => {
    pilha.current.set(tipo, (pilha.current.get(tipo) ?? 0) + 1);
    // Um instante de espera junta os toques seguidos já no primeiro envio.
    relogio.current ??= setTimeout(enviar, Math.max(350, ultimo.current + ENTRE_ENVIOS - performance.now()));
  }, [enviar]);
}

export function BarraDeReacoes({ jogadorId }: { jogadorId: string }) {
  const juntar = useEnvio(jogadorId);
  return (
    <div className="cer-reacoes" role="group" aria-label="Reagir">
      {TIPOS.map((tipo, i) => (
        <button key={tipo} type="button" aria-label={NOME_REACAO[tipo]} onClick={(e) => {
          const el = e.currentTarget;
          const r = el.getBoundingClientRect();
          som.tocar('faisca', { grau: i, volume: 0.5 });
          ceu.efeito({ tipo: 'faisca', sigilo: tipo, x: r.left + r.width / 2, cor: COR_REACAO[tipo] });
          el.firstElementChild?.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.78)' }, { transform: 'scale(1.18) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
          juntar(tipo);
        }}><SigiloReacao tipo={tipo} tamanho="1.875rem" /></button>
      ))}
    </div>
  );
}

/** As reações dos outros, espalhadas no tempo. As que já estavam no banco quando entramos não contam. */
export function useReacoesDosOutros(eu: string | null) {
  const reacoes = useReacoes();
  const vistas = useRef<Map<string, number> | null>(null);
  const [relogios] = useState(() => new Set<ReturnType<typeof setTimeout>>());
  const chegou = useRef(performance.now());
  useEffect(() => {
    // A primeira leitura chega logo depois de montar, com o que sobrou de antes.
    if (!vistas.current || (vistas.current.size === 0 && performance.now() - chegou.current < 1200)) {
      vistas.current = new Map(reacoes.map((r) => [r.jogadorId, r.em]));
      return;
    }
    for (const r of reacoes) {
      if (vistas.current.get(r.jogadorId) === r.em) continue;
      vistas.current.set(r.jogadorId, r.em);
      if (r.jogadorId === eu) continue;
      const n = Math.min(TETO, r.n);
      for (let i = 0; i < n; i++) {
        const t = setTimeout(() => {
          relogios.delete(t);
          ceu.efeito({ tipo: 'faisca', sigilo: r.tipo, x: innerWidth * (0.06 + Math.random() * 0.88), cor: COR_REACAO[r.tipo] });
          if (i % 3 === 0) som.tocar('faisca', { volume: 0.22, grau: Math.floor(Math.random() * 6), lado: Math.random() * 1.6 - 0.8 });
        }, (i / n) * 1400 + Math.random() * 160);
        relogios.add(t);
      }
    }
  }, [reacoes, eu, relogios]);
  useEffect(() => () => relogios.forEach(clearTimeout), [relogios]);
}
