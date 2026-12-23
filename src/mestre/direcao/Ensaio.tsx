import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ceu } from '@/ceu/contrato';
import { armazem } from '@/nucleo/armazem';
import { useHora, useJogadores } from '@/nucleo/dados';
import type { Palco as EstadoDoPalco, Revelado } from '@/nucleo/tipos';
import { Palco } from '@/salas/cerimonia/Palco';
import { som } from '@/som';
import { Botao, BotaoIcone } from '@/ui';
import { type Direcao, nomeDaCena } from './estado';
import { sortearRevelado } from './sorteio';

/** A cerimônia inteira só nesta tela: nada é gravado, e o vencedor é sorteado. */
export function Ensaio({ d, inicio, placar, aoSair }: { d: Direcao; inicio: number; placar: boolean; aoSair: () => void }) {
  const { passos, indicados, arcanos } = d;
  const [k, setK] = useState(inicio);
  const [palco, setPalco] = useState<EstadoDoPalco>(() => ({ cena: passos[inicio]!.cena, seq: 1, desde: armazem().agora() }));
  const revelados = useRef<Record<string, Revelado>>({});
  const [vistos, setVistos] = useState<Record<string, Revelado>>({});
  const ultimo = useRef(0);
  const hora = useHora();
  const pessoas = useJogadores().length;

  const ir = useCallback((para: number) => {
    const passo = passos[para];
    if (!passo || performance.now() - ultimo.current < 700) return;
    ultimo.current = performance.now();
    const { cena } = passo;
    const r = { ...revelados.current };
    const sortear = (id: string): Revelado => ({ ...sortearRevelado(id, indicados[id]!, pessoas, placar), em: armazem().agora() });
    if (cena.tipo === 'revelacao') r[cena.arcanoId] = sortear(cena.arcanoId);
    // Quem pulou direto para o final ainda quer ver o dragão cheio.
    if (cena.tipo === 'final') for (const p of passos) if (p.cena.tipo === 'revelacao') r[p.cena.arcanoId] ??= sortear(p.cena.arcanoId);
    revelados.current = r;
    setVistos(r);
    setK(para);
    setPalco((a) => ({ cena, seq: a.seq + 1, desde: armazem().agora() }));
  }, [passos, indicados, placar, pessoas]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      // Enter preso num botão vira uma fila de cliques.
      if (e.repeat) return void (e.key === 'Enter' && e.preventDefault());
      if (e.key === 'Escape') aoSair();
      else if (e.key === 'ArrowRight' || (e.key === ' ' && !(e.target as Element).closest('button'))) ir(k + 1);
      else if (e.key === 'ArrowLeft') ir(k - 1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ir, k, aoSair]);

  useEffect(() => {
    const raiz = document.documentElement;
    raiz.dataset.ensaio = '';
    void som.iniciar();
    return () => {
      delete raiz.dataset.ensaio;
      ceu.acalmar();
      ceu.ajustar({ veu: 0.8, energia: 0.05 });
      som.ambiente(hora);
    };
  }, [hora]);

  const seguinte = passos[k + 1];
  const nome = useMemo(() => seguinte && nomeDaCena(seguinte.cena, arcanos), [seguinte, arcanos]);
  return createPortal(
    <div className="dir-ensaio" role="dialog" aria-modal="true" aria-label="Ensaio da cerimônia">
      <div inert className="dir-ensaio-palco"><Palco palco={palco} revelados={vistos} aoVivo /></div>
      <div className="dir-ensaio-barra">
        <p><strong>Ensaio</strong><span>Só você vê. O resultado é sorteado.</span></p>
        <Botao tamanho="p" variante="sutil" icone="esquerda" disabled={k === 0} onClick={() => ir(k - 1)}>Voltar</Botao>
        <Botao tamanho="p" variante="sutil" onClick={() => ir(k)}>Repetir</Botao>
        {nome
          ? <Botao autoFocus variante="principal" icone="direita" onClick={() => ir(k + 1)}>{nome.parte}{nome.titulo && `: ${nome.titulo}`}</Botao>
          : <Botao variante="principal" onClick={aoSair}>Terminar o ensaio</Botao>}
        <BotaoIcone icone="fechar" rotulo="Sair do ensaio" dica="cima" onClick={aoSair} />
      </div>
    </div>,
    document.body,
  );
}
