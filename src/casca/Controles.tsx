import { useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'wouter';
import { ceu } from '@/ceu/contrato';
import { api } from '@/nucleo/api';
import { armazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { useConfig, useEu } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import { useNo } from '@/nucleo/useNo';
import { obedeceAoSilencioso, type Som, som, useSom } from '@/som';
import { aparelhoPedeMenos, avisar, Botao, BotaoIcone, confirmar, definirMovimento, Interruptor, NOMES_DE_SIGILO, Sigilo, useMovimentoReduzido } from '@/ui';
import { Balao } from './Balao';
import { BarraDemo } from './BarraDemo';
import type { Rota } from './rotas';

// ---------- tela cheia ----------
const assinarTela = (o: () => void) => {
  document.addEventListener('fullscreenchange', o);
  return () => document.removeEventListener('fullscreenchange', o);
};
const useTelaCheia = () => useSyncExternalStore(assinarTela, () => !!document.fullscreenElement);
// O iPhone não tem: lá o botão nem aparece.
export const temTelaCheia = () => document.fullscreenEnabled === true;
export const alternarTelaCheia = () =>
  void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' })).catch(() =>
    avisar({ tipo: 'erro', texto: 'O navegador não deixou abrir em tela cheia.' }),
  );

// ---------- link pessoal ----------
export const linkDoConvite = (codigo: string) => `${location.origin}${location.pathname}#/c/${codigo}`;
export function useMeuLink(): string | null {
  const uid = useSessao((s) => s.uid);
  const jogadorId = useSessao((s) => s.jogadorId);
  const codigo = useNo<{ codigo?: string }>(uid && jogadorId ? C.sessao(uid) : null).valor?.codigo;
  return codigo ? linkDoConvite(codigo) : null;
}
export async function copiarLink(link: string) {
  try {
    await navigator.clipboard.writeText(link);
    avisar({ texto: 'Link copiado. Guarde num lugar fácil de achar.', chave: 'link' });
  } catch {
    // Sem permissão para a área de transferência, a pessoa ainda precisa ver o link.
    window.prompt('Copie o seu link:', link);
  }
}

// ---------- som ----------
const FAIXAS: { chave: keyof Som['volume']; nome: string }[] = [
  { chave: 'geral', nome: 'Volume' },
  { chave: 'musica', nome: 'Música' },
  { chave: 'efeitos', nome: 'Efeitos' },
];
function ControleDeSom() {
  const { mudo, volume } = useSom();
  const quieto = useMovimentoReduzido();
  return (
    <Balao rotulo="Som e movimento" botao={(p) => <BotaoIcone {...p} icone={mudo ? 'mudo' : 'som'} rotulo={mudo ? 'Som desligado' : 'Som e movimento'} comFundo comSom={false} />}>
      {() => (
        <div className="casca-som">
          {FAIXAS.map(({ chave, nome }) => (
            <label key={chave}>
              <span>{nome}</span>
              <input type="range" min={0} max={100} step={5} value={mudo ? 0 : Math.round(volume[chave] * 100)}
                style={{ '--v': `${mudo ? 0 : volume[chave] * 100}%` } as React.CSSProperties}
                onChange={(e) => {
                  if (mudo) som.definirMudo(false);
                  som.definirVolume({ [chave]: Number(e.target.value) / 100 });
                }}
                onPointerUp={() => chave !== 'musica' && som.tocar('toque')} />
            </label>
          ))}
          <Botao tamanho="p" largo icone={mudo ? 'som' : 'mudo'} comSom={false} onClick={() => som.definirMudo(!mudo)}>
            {mudo ? 'Ligar o som' : 'Desligar o som'}
          </Botao>
          {!mudo && obedeceAoSilencioso() && <p>Não ouve nada? Tire o aparelho do silencioso.</p>}
          <Interruptor ligado={!quieto} rotulo="Animações" ajuda={quieto && aparelhoPedeMenos() ? 'Desligadas porque o seu aparelho pede menos movimento.' : undefined}
            aoMudar={(v) => definirMovimento(v !== aparelhoPedeMenos() ? 'aparelho' : v ? 'completo' : 'menos')} />
        </div>
      )}
    </Balao>
  );
}

// ---------- quem sou eu ----------
function QuemSouEu() {
  const eu = useEu();
  const mestre = useSessao((s) => s.mestre);
  const link = useMeuLink();
  const [, navegar] = useLocation();
  const cheia = useTelaCheia();
  const nome = eu?.nome ?? 'Mestre';

  const sair = async () => {
    const texto = eu ? 'Suas indicações e votos ficam guardados. Para voltar, abra o seu link de convite.' : undefined;
    if (!(await confirmar({ titulo: 'Sair neste navegador?', texto, acao: 'Sair', perigo: false }))) return;
    navegar('/');
    await armazem().sair();
  };
  return (
    <Balao rotulo="Quem sou eu" botao={(p) => (
      <button {...p} type="button" className="casca-eu" aria-label={`${nome}: seu sigilo e sua conta`} onClick={() => { som.tocar('toque'); p.onClick(); }}>
        {eu ? <Sigilo indice={eu.sigilo} tamanho="2.75rem" /> : <Sigilo indice={11} tamanho="2.75rem" />}
      </button>
    )}>
      {(fechar) => (
        <div className="casca-quem">
          <p className="casca-quem-nome">{nome}</p>
          {eu?.nobreza && <p className="casca-quem-nobreza">{eu.nobreza}</p>}
          {eu && (
            <fieldset>
              <legend>Seu sigilo</legend>
              <div className="casca-sigilos">
                {NOMES_DE_SIGILO.map((n, i) => (
                  <button key={n} type="button" aria-pressed={eu.sigilo === i} aria-label={n} title={n}
                    onClick={(e) => {
                      if (eu.sigilo === i) return;
                      som.tocar('acender', { grau: i });
                      const r = e.currentTarget.getBoundingClientRect();
                      ceu.efeito({ tipo: 'explosao', x: r.left + r.width / 2, y: r.top + r.height / 2, cor: 'var(--luz)', forca: 0.4 });
                      api.trocarSigilo(eu.id, i).catch((erro: Error) => avisar({ tipo: 'erro', texto: erro.message, chave: 'sigilo' }));
                    }}>
                    <Sigilo indice={i} tamanho="2.625rem" />
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {link && (
            <div className="casca-link">
              <p>O seu link é a sua chave. Alguns navegadores esquecem a visita depois de uma semana.</p>
              <Botao tamanho="p" largo icone="link" onClick={() => void copiarLink(link)}>Copiar meu link</Botao>
            </div>
          )}
          {mestre && <Botao tamanho="p" largo icone="coroa" onClick={() => { fechar(); navegar('/mestre'); }}>Abrir a mesa do mestre</Botao>}
          {temTelaCheia() && (
            <Botao className="casca-so-estreita" tamanho="p" largo icone={cheia ? 'sairTelaCheia' : 'telaCheia'} onClick={alternarTelaCheia}>
              {cheia ? 'Sair da tela cheia' : 'Usar a tela cheia'}
            </Botao>
          )}
          <Botao tamanho="p" variante="sutil" icone="sair" onClick={() => { fechar(); void sair(); }}>Sair</Botao>
        </div>
      )}
    </Balao>
  );
}

// ---------- a barra ----------
/** Na cerimônia os controles recuam quando ninguém mexe; qualquer gesto traz de volta. */
function useQuieto(ligado: boolean) {
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    if (!ligado) return setQuieto(false);
    let t: ReturnType<typeof setTimeout>;
    const mexeu = () => {
      setQuieto(false);
      clearTimeout(t);
      t = setTimeout(() => setQuieto(true), 4000);
    };
    mexeu();
    const gestos = ['pointermove', 'pointerdown', 'keydown'] as const;
    for (const g of gestos) window.addEventListener(g, mexeu, { passive: true });
    return () => {
      clearTimeout(t);
      for (const g of gestos) window.removeEventListener(g, mexeu);
    };
  }, [ligado]);
  return quieto;
}

/** A página já rolou: o texto passa por baixo dos botões e pede um véu. */
const assinarRolagem = (o: () => void) => {
  window.addEventListener('scroll', o, { passive: true });
  return () => window.removeEventListener('scroll', o);
};
const useRolou = () => useSyncExternalStore(assinarRolagem, () => window.scrollY > 12);

const COM_VOLTA = new Set<Rota['sala']>(['arcano', 'caderno', 'salao', 'cerimonia']);

export function Controles({ rota }: { rota: Rota }) {
  const { fase, titulo } = useConfig();
  const dentro = useSessao((s) => s.estado === 'dentro');
  const jogadorId = useSessao((s) => s.jogadorId);
  const [, navegar] = useLocation();
  const cheia = useTelaCheia();
  const quieto = useQuieto(rota.sala === 'cerimonia');
  const rolou = useRolou();
  const { sala } = rota;
  return (
    <header className="casca-topo" data-sala={sala} data-quieto={quieto || undefined} data-rolou={rolou || undefined}>
      <div className="casca-canto">
        {dentro && COM_VOLTA.has(sala) && <BotaoIcone icone="voltar" rotulo="Voltar ao céu" dica="direita" comFundo onClick={() => navegar('/ceu')} />}
        {sala === 'ceu' && <p className="casca-marca">{titulo}</p>}
        <BarraDemo />
      </div>
      <div className="casca-canto">
        {dentro && jogadorId && fase === 'indicacoes' && sala !== 'caderno' && sala !== 'portal' && sala !== 'mestre' && (
          <BotaoIcone icone="campanha" rotulo="Meu caderno" comFundo onClick={() => navegar('/caderno')} />
        )}
        <ControleDeSom />
        {temTelaCheia() && (
          <BotaoIcone className="casca-so-larga" icone={cheia ? 'sairTelaCheia' : 'telaCheia'} rotulo={cheia ? 'Sair da tela cheia' : 'Tela cheia'} comFundo onClick={alternarTelaCheia} />
        )}
        {dentro && sala !== 'portal' && sala !== 'mestre' && <QuemSouEu />}
      </div>
    </header>
  );
}
