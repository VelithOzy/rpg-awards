import './portal.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useParams } from 'wouter';
import { Carta } from '@/carta';
import { emPe } from '@/casca/camera';
import { FRASE_DA_FASE } from '@/casca/prazo';
import { Vigilia } from '@/casca/Vigilia';
import { ceu } from '@/ceu/contrato';
import { JOGADORES_DEMO, MESTRE_DEMO, uidDemo } from '@/dados/demoJogadores';
import { api, ErroDeConvite, normalizarCodigo } from '@/nucleo/api';
import { armazemDemo } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { useConfig, useEu, useJogadores } from '@/nucleo/dados';
import { anunciar } from '@/nucleo/nome';
import { useSessao } from '@/nucleo/sessao';
import { useNo } from '@/nucleo/useNo';
import { som } from '@/som';
import { Botao, Campo, useMovimentoReduzido } from '@/ui';
import { arcanoDoJogador, useGravuraDoSigilo } from './cartaDoJogador';
import { compor, medidas } from './compor';
import { Titulo } from './Titulo';

/**
 * espera: a carta de costas. codigo: pede o convite. abrindo: conferindo.
 * virada: a carta mostrou quem é. escolha: o leque da demonstração. atravessando: indo para o céu.
 */
type Passo = 'espera' | 'codigo' | 'abrindo' | 'virada' | 'escolha' | 'atravessando';

/** Aceita o código ditado, com espaços ou traços, e o link inteiro colado. */
export function extrairCodigo(texto: string): string {
  const noLink = /[/#]c\/([^/?#\s]+)/i.exec(texto);
  return normalizarCodigo(noLink?.[1] ?? texto);
}

const esperar = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

export default function Portal() {
  const { codigo: daRota } = useParams<{ codigo?: string }>();
  const [, navegar] = useLocation();
  const config = useConfig();
  const eu = useEu();
  const { estado, uid, mestre } = useSessao();
  const minhaSessao = useNo<{ codigo?: string }>(uid ? C.sessao(uid) : null).valor;
  const demo = armazemDemo();
  const reduzido = useMovimentoReduzido();

  const codigoDoLink = daRota ? normalizarCodigo(daRota) : null;
  // Já entrou antes neste navegador, e o link (se houver) é o mesmo.
  const conhecida = estado === 'dentro' && (!codigoDoLink || minhaSessao?.codigo === codigoDoLink);

  // A sessão deste navegador existe, mas o convite que a abriu foi trocado ou apagado.
  const conviteMudou = estado === 'fora' && !!minhaSessao?.codigo && (!codigoDoLink || codigoDoLink === minhaSessao.codigo);
  const linkVale = conviteMudou ? null : codigoDoLink;
  const [passo, setPasso] = useState<Passo>('espera');
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState('');
  const mesa = useRef<HTMLDivElement>(null);
  const cena = useRef<HTMLDivElement>(null);
  const cruzando = useRef(false);

  const face = conhecida || passo === 'virada' || passo === 'atravessando';
  const nome = eu?.nome ?? (mestre ? 'O mestre' : '');
  const sigilo = eu?.sigilo ?? (mestre ? ('mestre' as const) : 0);
  const { imagem, molde } = useGravuraDoSigilo(sigilo);

  /** A carta cresce até passar por nós, e do outro lado está o céu. */
  const atravessar = useCallback(
    async (carta: HTMLElement | null) => {
      if (cruzando.current) return;
      cruzando.current = true;
      setPasso('atravessando');
      som.tocar('viagem', { dura: 1.05 });
      if (reduzido || !carta) {
        await esperar(180);
        navegar('/ceu', { replace: true });
        return;
      }
      const r = carta.getBoundingClientRect();
      const dx = window.innerWidth / 2 - (r.left + r.width / 2);
      const dy = window.innerHeight / 2 - (r.top + r.height / 2);
      const cobre = Math.max(window.innerWidth / r.width, window.innerHeight / r.height) * 1.5;
      ceu.efeito({ tipo: 'salto', ms: 1700 });
      ceu.ajustar({ energia: 0.8 });
      ceu.mirar(800, 500, 0.92, 'voo');
      carta.style.zIndex = '5';
      carta.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
          { transform: `translate(${dx * 0.9}px, ${dy * 0.9}px) scale(${Math.max(0.94, Math.min(1, 220 / r.width))})`, opacity: 1, offset: 0.26, easing: 'cubic-bezier(0.6, 0, 0.9, 0.55)' },
          { transform: `translate(${dx}px, ${dy}px) scale(${cobre * 0.42})`, opacity: 1, offset: 0.74, easing: 'linear' },
          { transform: `translate(${dx}px, ${dy}px) scale(${cobre})`, opacity: 0 },
        ],
        { duration: 1250, fill: 'forwards' },
      );
      await esperar(1050);
      navegar('/ceu', { replace: true });
    },
    [navegar, reduzido],
  );

  const falhar = (mensagem: string, para: 'codigo' | 'espera' = 'codigo') => {
    som.tocar('erro');
    setErro(mensagem);
    setPasso(para);
    if (!reduzido) mesa.current?.animate([0, -11, 9, -6, 4, 0].map((x) => ({ transform: `translateX(${x}px) rotate(${x * 0.16}deg)` })), { duration: 420, easing: 'ease-out' });
  };
  const entrar = async (bruto: string) => {
    setErro('');
    const codigo = extrairCodigo(bruto);
    if (!codigo) return falhar('Escreva o código que veio no convite.');
    setPasso('abrindo');
    ceu.ajustar({ energia: 0.6 });
    try {
      // Um mínimo de suspense, e tempo de a mão sair da frente da carta.
      await Promise.all([api.entrarComConvite(codigo), esperar(reduzido ? 0 : 480)]);
      // Link velho e código novo digitado: o endereço passa a ser o do convite aceito.
      if (codigoDoLink && codigo !== codigoDoLink) navegar(`/c/${codigo}`, { replace: true });
      setPasso('virada');
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : 'Não consegui conferir o convite. Tente de novo.';
      // O convite do link continua bom: o que falhou foi a rede, e a carta espera outro toque.
      falhar(mensagem, codigo === linkVale && !(e instanceof ErroDeConvite) ? 'espera' : 'codigo');
    } finally {
      ceu.ajustar({ energia: 0.15 });
    }
    return;
  };

  const tocarNaCarta = () => {
    if (passo === 'atravessando' || passo === 'abrindo') return;
    if (conhecida) return void atravessar(mesa.current);
    if (linkVale && passo === 'espera') return void entrar(linkVale);
    if (demo && !conviteMudou && passo === 'espera') {
      som.tocar('embaralhar');
      setPasso('escolha');
      return;
    }
    som.tocar('toque');
    setPasso('codigo');
  };

  // Virou por convite: um instante para a pessoa se reconhecer, e a travessia começa sozinha.
  const pronta = passo === 'virada' && conhecida && !!nome;
  useEffect(() => {
    if (!pronta) return;
    const t = setTimeout(() => void atravessar(mesa.current), 2900);
    return () => clearTimeout(t);
  }, [pronta, atravessar]);

  // A lua sai de trás das letras: deitada, acima do título; em pé, espiando atrás da carta.
  useEffect(() => {
    const por = () => ceu.ajustar({ astroEm: emPe() ? { x: 0.8, y: 0.4 } : window.innerHeight < 520 ? { x: 0.1, y: 0.46 } : { x: 0.24, y: 0.16 } });
    por();
    window.addEventListener('resize', por);
    return () => window.removeEventListener('resize', por);
  }, []);

  // O título e a carta respondem ao ponteiro em profundidades diferentes.
  useEffect(() => {
    if (reduzido || !matchMedia('(hover: hover)').matches) return;
    const mover = (e: PointerEvent) => {
      cena.current?.style.setProperty('--px', ((e.clientX / window.innerWidth) * 2 - 1).toFixed(3));
      cena.current?.style.setProperty('--py', ((e.clientY / window.innerHeight) * 2 - 1).toFixed(3));
    };
    window.addEventListener('pointermove', mover, { passive: true });
    return () => window.removeEventListener('pointermove', mover);
  }, [reduzido]);

  const virar = face && !!nome && !!imagem;
  const primeiroNome = nome.split(' ')[0];
  const partes = useMemo(() => compor(config.titulo), [config.titulo]);

  return (
    <div ref={cena} className="portal" data-passo={passo} style={medidas(partes)}>
      {molde}
      <Titulo titulo={config.titulo} partes={partes} />
      {!config.carregando && <div className="portal-fase"><p>{FRASE_DA_FASE[config.fase]}</p><Vigilia semFrase /></div>}

      {passo === 'escolha' || (passo === 'atravessando' && demo && !virar) ? null : (
        <div className="portal-altar">
          <span className="portal-raios" aria-hidden="true" />
          <div ref={mesa} className="portal-mesa">
            <div className="portal-flutua">
              <Carta largura="var(--portal-carta)" sizes="300px" virada={!virar} interativa prioridade
                arcano={arcanoDoJogador(nome, sigilo, eu?.nobreza)} indicado={{ nome: nome || 'Convite', origem: eu?.nobreza ?? config.titulo, imagem }}
                rotulo={conhecida && nome ? `Entrar como ${nome}` : linkVale ? 'Virar a sua carta' : demo && !conviteMudou ? 'Tocar na carta e escolher quem você é' : 'Tocar na carta para usar o seu convite'}
                aoTocar={tocarNaCarta} />
            </div>
          </div>
        </div>
      )}
      {passo === 'escolha' && demo && <Leque aoEscolher={(id, el) => { demo.assumirIdentidade(id); void atravessar(el); }} />}

      <div className="portal-pe" aria-live="polite">
        {passo === 'virada' ? (
          <p className="portal-guia">{nome ? `Boas-vindas, ${eu?.nobreza ? anunciar({ nome: primeiroNome, nobreza: eu.nobreza }) : primeiroNome}.` : 'Virando a carta.'}</p>
        ) : passo === 'abrindo' ? (
          <p className="portal-guia">Conferindo o convite.</p>
        ) : passo === 'codigo' ? (
          <form className="portal-codigo" onSubmit={(e) => { e.preventDefault(); void entrar(texto); }}>
            <Campo rotulo="Código do convite" ajuda="Pode colar o link inteiro." valor={texto} aoMudar={(t) => { setTexto(t); setErro(''); }} erro={erro}
              autoFocus autoComplete="off" autoCapitalize="characters" spellCheck={false} enterKeyHint="go" data-nao-guardar="" />
            <Botao type="submit" variante="principal">Entrar</Botao>
          </form>
        ) : passo === 'escolha' ? (
          <p className="portal-guia">Quem você vai ser nesta demonstração?</p>
        ) : passo === 'espera' ? (
          <>
            <p className={erro ? 'portal-guia portal-falha' : 'portal-guia'} role={erro ? 'alert' : undefined}>
              {erro ? erro : conviteMudou ? 'O seu convite mudou. Peça o link novo ao mestre. O que você estava escrevendo ficou guardado neste aparelho.'
                : conhecida && nome ? `Que bom ver você, ${mestre && !eu ? 'mestre' : primeiroNome}. Toque na carta para entrar.`
                : codigoDoLink ? 'Esta carta espera por você. Toque para virar.'
                : 'Uma carta espera por você. Toque nela.'}
            </p>
            {erro && linkVale ? (
              <Botao variante="principal" onClick={() => void entrar(linkVale)}>Tentar de novo</Botao>
            ) : linkVale ? (
              <p className="portal-nota">{mestre ? 'Você está na conta do mestre. Se virar esta carta, ela passa a indicar e votar como a pessoa deste convite.' : 'Guarde este link, ele é a sua chave. Alguns navegadores esquecem a visita depois de uma semana.'}</p>
            ) : conhecida ? (
              demo && <Botao variante="sutil" onClick={() => setPasso('escolha')}>Entrar como outra pessoa</Botao>
            ) : demo || conviteMudou ? (
              <Botao variante="sutil" onClick={() => setPasso('codigo')}>Tenho um convite</Botao>
            ) : (
              <Botao variante="sutil" onClick={() => navegar('/mestre')}>Sou o mestre</Botao>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}

/** Demonstração: o maço se abre com o grupo inventado. */
function Leque({ aoEscolher }: { aoEscolher: (uid: string, el: HTMLElement) => void }) {
  const jogadores = useJogadores();
  const gente = [
    ...JOGADORES_DEMO.map((j) => ({ uid: uidDemo(j.jogadorId), nome: j.nome, sigilo: jogadores.find((x) => x.id === j.jogadorId)?.sigilo ?? 0 as number | 'mestre' })),
    { uid: MESTRE_DEMO, nome: 'O mestre', sigilo: 'mestre' as const },
  ];
  const [abertas, setAbertas] = useState(0);
  const reduzido = useMovimentoReduzido();
  const total = gente.length;
  useEffect(() => {
    if (reduzido) return setAbertas(total);
    const ts = gente.map((_, i) => setTimeout(() => {
      som.tocar('distribuir', { frase: { i, n: total }, volume: 0.9 });
      setAbertas(i + 1);
    }, 620 + i * 90));
    return () => ts.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduzido, total]);
  return (
    <ul className="portal-leque" aria-label="Escolher quem ser">
      {gente.map((g, i) => (
        <li key={g.uid} style={{ '--i': i, '--meio': i - (total - 1) / 2 } as React.CSSProperties}>
          <Escolha {...g} aberta={i < abertas} aoEscolher={aoEscolher} />
        </li>
      ))}
    </ul>
  );
}

function Escolha({ uid, nome, sigilo, aberta, aoEscolher }: {
  uid: string; nome: string; sigilo: number | 'mestre'; aberta: boolean; aoEscolher: (uid: string, el: HTMLElement) => void;
}) {
  const { imagem, molde } = useGravuraDoSigilo(sigilo);
  const caixa = useRef<HTMLDivElement>(null);
  return (
    <>
      {molde}
      <div ref={caixa} className="portal-escolha">
        <Carta largura="var(--leque-carta)" sizes="180px" interativa virada={!aberta || !imagem} comSom={false} arcano={arcanoDoJogador(nome, sigilo)}
          indicado={{ nome, imagem }} rotulo={`Entrar como ${nome}`} aoTocar={() => aoEscolher(uid, caixa.current!)} />
      </div>
      <span className="portal-escolha-nome" aria-hidden="true">{nome === 'O mestre' ? 'Mestre' : nome.split(' ')[0]}</span>
    </>
  );
}
