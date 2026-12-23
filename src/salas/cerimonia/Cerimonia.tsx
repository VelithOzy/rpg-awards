import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { ceu } from '@/ceu/contrato';
import { api } from '@/nucleo/api';
import { useConfig, usePalco, useRevelados } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import { obedeceAoSilencioso, som, useSom } from '@/som';
import { BotaoIcone, Carregando, Icone } from '@/ui';
import { Palco } from './Palco';
import { BarraDeReacoes, useReacoesDosOutros } from './Reacoes';

/** A plateia: mostra o palco que o mestre comanda, marca presença e deixa reagir. */
export default function Cerimonia() {
  const { valor: palco, carregando } = usePalco();
  const revelados = useRevelados();
  const jogadorId = useSessao((s) => s.jogadorId);
  const mestre = useSessao((s) => s.mestre);
  const [, navegar] = useLocation();
  const { fase } = useConfig();
  const [telao, setTelao] = useTelao();
  const quieto = useQuieto(telao ? 1800 : 4000);

  useEffect(() => {
    if (!jogadorId) return;
    let sair: (() => void) | undefined;
    let vivo = true;
    void api.marcarPresenca(jogadorId).then((s) => (vivo ? (sair = s) : s()));
    return () => {
      vivo = false;
      sair?.();
    };
  }, [jogadorId]);
  useTelaAcesa();
  useReacoesDosOutros(jogadorId);
  useEffect(() => ceu.acalmar, []);

  return (
    <div className="cer" data-telao={telao || undefined} data-quieto={quieto || undefined}>
      {/* Montar antes da primeira leitura mostraria a antessala no meio de uma cena. */}
      {carregando ? <div className="cer-espera"><Carregando texto="Abrindo a cerimônia" /></div> : <Palco palco={palco} revelados={revelados} aoVivo telao={telao} />}
      <div className="cer-pe">
        {!telao && jogadorId && <BarraDeReacoes jogadorId={jogadorId} />}
        {!telao && <LigarSom />}
        <div className="cer-pe-fim">
          {!telao && mestre && fase === 'cerimonia' && <BotaoIcone icone="coroa" rotulo="Ir para a direção" dica="cima" comFundo onClick={() => navegar('/mestre/direcao')} />}
          {telao
            // As chaves trocam o botão de verdade: reaproveitado, ele seguiria com o foco e o pé nunca sumiria da TV.
            ? <button key="sair" type="button" className="cer-sair-telao" onClick={() => setTelao(false)}><Icone nome="sairTelaCheia" />Sair do telão</button>
            : <button key="entrar" type="button" className="cer-telao" onClick={() => setTelao(true)}><Icone nome="telaCheia" />Telão</button>}
        </div>
      </div>
    </div>
  );
}

function LigarSom() {
  const { ativo, mudo } = useSom();
  /** Só depois do toque dá para notar que o iPhone está no silencioso, e aí o botão já saiu. */
  const [dica, setDica] = useState(false);
  useEffect(() => {
    if (!dica || !ativo) return;
    const t = setTimeout(() => setDica(false), 9000);
    return () => clearTimeout(t);
  }, [dica, ativo]);
  if (ativo && dica && !mudo) return <p className="cer-silencioso" role="status">Não ouve nada? Tire o aparelho do silencioso.</p>;
  if (ativo || mudo) return null;
  return <button type="button" className="cer-ligar-som" onClick={() => { setDica(obedeceAoSilencioso()); void som.iniciar(); }}><Icone nome="som" /><span>Tocar para ouvir</span></button>;
}

/** Sem interface e com letra maior: para a TV e para compartilhar a tela. */
function useTelao(): [boolean, (t: boolean) => void] {
  const [telao, setTelao] = useState(false);
  useEffect(() => {
    const raiz = document.documentElement;
    if (!telao) return;
    raiz.dataset.telao = '';
    const cheia = document.fullscreenEnabled && !document.fullscreenElement;
    if (cheia) document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && setTelao(false);
    const mudou = () => !document.fullscreenElement && setTelao(false);
    window.addEventListener('keydown', tecla);
    document.addEventListener('fullscreenchange', mudou);
    return () => {
      delete raiz.dataset.telao;
      window.removeEventListener('keydown', tecla);
      document.removeEventListener('fullscreenchange', mudou);
      if (cheia && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [telao]);
  return [telao, setTelao];
}

function useQuieto(ms: number) {
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const mexeu = (e?: Event) => {
      // O toque que acorda a barra não pode acertar um botão que ainda não se via.
      if ((e as PointerEvent | undefined)?.pointerType === 'touch') setTimeout(() => setQuieto(false), 350);
      else setQuieto(false);
      clearTimeout(t);
      t = setTimeout(() => setQuieto(true), ms);
    };
    mexeu();
    const gestos = ['pointermove', 'pointerdown', 'keydown'] as const;
    for (const g of gestos) window.addEventListener(g, mexeu, { passive: true });
    return () => {
      clearTimeout(t);
      for (const g of gestos) window.removeEventListener(g, mexeu);
    };
  }, [ms]);
  return quieto;
}

/** A tela não pode apagar no meio do suspense. O sistema solta a trava ao trocar de aba; na volta, pede de novo. */
function useTelaAcesa() {
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let trava: WakeLockSentinel | null = null;
    let vivo = true;
    const pedir = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((t) => (vivo ? (trava = t) : void t.release()), () => {});
    };
    pedir();
    document.addEventListener('visibilitychange', pedir);
    return () => {
      vivo = false;
      document.removeEventListener('visibilitychange', pedir);
      void trava?.release();
    };
  }, []);
}
