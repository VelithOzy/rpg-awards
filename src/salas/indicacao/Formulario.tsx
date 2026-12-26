import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { LIMITES } from '@/nucleo/api';
import { useCitados, useJogadores } from '@/nucleo/dados';
import { campanhasDe } from '@/nucleo/regras';
import type { Arcano, ItemElenco } from '@/nucleo/tipos';
import { som } from '@/som';
import { AreaTexto, Botao, BuscaElenco, Icone, Selecao, useMovimentoReduzido } from '@/ui';
import { falaDe, perguntaDe } from './falas';
import { campanhaDe, comAMesa, daCategoria, deduzirCampanha, type Escolha, type Escrita, faltaTipo, type Forma, formaDoAlvo, nomeia, type oQueFalta, reconhecer, semIdDaMesa, TIPOS_DO_ALVO } from './modelo';
import './papel.css';

export interface FormularioProps {
  arcano: Arcano;
  forma: Forma;
  escrita: Escrita;
  aoMudar: (parte: Partial<Escrita>) => void;
  elenco: ItemElenco[];
  falta?: ReturnType<typeof oQueFalta>;
  editando?: boolean;
}

/** Os campos. Mudam com o que a categoria premia; quem envia é a tela em volta. */
export function Formulario({ arcano, forma, escrita, aoMudar, elenco, falta, editando }: FormularioProps) {
  const fala = falaDe(arcano.id);
  const campanhas = useMemo(() => campanhasDe(elenco).map((c) => ({ valor: c.id, rotulo: c.nome })), [elenco]);
  const [comMotivo, setComMotivo] = useState(!!escrita.motivo);
  const campanhaId = campanhaDe(escrita, forma, elenco);
  const tipos = TIPOS_DO_ALVO[arcano.alvo];
  const jogadores = useJogadores();
  const citados = useCitados(arcano.id);
  const sugeridos = useMemo(() => daCategoria(elenco, citados), [elenco, citados]);
  const itens = useMemo(() => comAMesa(sugeridos, jogadores, [...escrita.gente, ...escrita.pontas]), [sugeridos, jogadores, escrita.gente, escrita.pontas]);
  const temElenco = itens.some((i) => tipos.includes(i.tipo));
  const dica = temElenco ? 'Escolha ou escreva' : 'Escreva o nome';
  const erroEm = (campo: string) => (falta?.campo === campo ? falta.erro : null);
  // Editar uma indicação que não cabe na forma da categoria abre a forma geral.
  const geral = editando && forma === 'momento' && formaDoAlvo(arcano.alvo) !== 'momento';

  // Nome digitado na busca só vira escolha ao sair do campo. Trocar de aplicativo ou voltar no navegador também é sair.
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const confirmar = () => {
      const campo = document.activeElement;
      if (campo instanceof HTMLInputElement && campo.value.trim() && raiz.current?.contains(campo)) campo.blur();
    };
    const escondeu = () => document.hidden && confirmar();
    window.addEventListener('pagehide', confirmar);
    window.addEventListener('hashchange', confirmar, true);
    document.addEventListener('visibilitychange', escondeu);
    return () => {
      window.removeEventListener('pagehide', confirmar);
      window.removeEventListener('hashchange', confirmar, true);
      document.removeEventListener('visibilitychange', escondeu);
    };
  }, []);

  // No celular, o campo sobe para a lista da busca caber acima do teclado.
  const reduzido = useMovimentoReduzido();
  const subir = (ev: React.FocusEvent) => {
    if (!matchMedia('(pointer: coarse)').matches || !ev.target.matches('input:not([type=radio]), textarea')) return;
    const campo = ev.target.closest('.ui-campo');
    setTimeout(() => campo?.scrollIntoView({ block: 'start', behavior: reduzido ? 'auto' : 'smooth' }), 260);
  };

  const ponta = (n: 0 | 1, bruta: Escolha | null) => {
    const e = bruta && semIdDaMesa(bruta);
    // Quem vem da lista traz a campanha dele: a que ficou de antes seria a de outra pessoa. Menos na dupla com nome novo, que nasce na campanha escolhida.
    const outra = escrita.pontas[n ? 0 : 1];
    const traz = e?.id && (!outra || outra.id) && deduzirCampanha([e], elenco);
    aoMudar({ pontas: n ? [escrita.pontas[0], e] : [e, escrita.pontas[1]], ...(traz && { campanhaTocada: false }) });
  };
  const seletor = campanhas.length > 0 && (
    <Selecao rotulo="De qual campanha?" vazio="Escolha a campanha" opcoes={campanhas} valor={campanhaId} data-campo="campanha" erro={erroEm('campanha')}
      aoMudar={(v) => aoMudar({ campanhaId: v, campanhaTocada: true })} />
  );
  const motivo = (
    <AreaTexto className="escrita-motivo" rotulo={forma === 'momento' ? 'Por quê?' : (fala.pergunta ?? 'Por quê?')} opcional valor={escrita.motivo} aoMudar={(t) => aoMudar({ motivo: t })}
      placeholder={editando ? undefined : fala.motivo} maxLength={LIMITES.motivo} linhas={forma === 'momento' ? 1 : 2} autoFocus={forma === 'momento' && comMotivo && !escrita.motivo} />
  );

  if (forma === 'momento')
    return (
      <div ref={raiz} className="escrita" onFocus={subir}>
        <AreaTexto className="escrita-primeira" rotulo={geral ? 'O que você anotou' : perguntaDe(arcano)} ajuda={editando ? undefined : `Por exemplo: ${fala.exemplo}`} valor={escrita.texto}
          aoMudar={(t) => aoMudar({ texto: t })} maxLength={LIMITES.texto} linhas={2} erro={erroEm('texto')} data-campo="texto" />
        <div className="escrita-par">
          <BuscaElenco rotulo={geral ? 'Quem aparece' : 'Quem estava?'} opcional multipla maximo={8} itens={itens} tipos={TIPOS_DO_ALVO.momento} escolhas={escrita.gente}
            aoMudar={(g) => aoMudar({ gente: g.map((e) => reconhecer(semIdDaMesa(e), elenco)) })} placeholder={dica} />
          {seletor}
        </div>
        {comMotivo ? motivo : (
          <Botao className="escrita-mais" variante="sutil" tamanho="p" icone="mais" onClick={() => setComMotivo(true)}>Dizer por quê</Botao>
        )}
      </div>
    );

  // Dizer a campanha só faz falta quando o Elenco não sabe.
  const escolhidas = escrita.pontas.filter(Boolean) as Escolha[];
  // Nome que nasce agora pode ser de outra campanha: aí o campo aparece, já preenchido.
  const deduzida = !escrita.campanhaTocada && campanhaId && escolhidas.every((e) => e.id || e.tipo === 'jogador');
  const nomeDaCampanha = campanhas.find((c) => c.valor === campanhaId)?.rotulo;
  const pedirCampanha = escolhidas.length > 0 && !deduzida && arcano.alvo !== 'campanha';
  const nasce = nomeia(arcano.alvo, elenco);
  const semTipo = ([0, 1] as const).filter((n) => faltaTipo(escrita, n, forma, arcano.alvo, elenco));
  return (
    <div ref={raiz} className="escrita" onFocus={subir}>
      {forma === 'um' ? (
        <div data-campo="ponta0">
          <BuscaElenco className="escrita-primeira" rotulo={perguntaDe(arcano)} ajuda={editando ? undefined : `Por exemplo: ${fala.exemplo}`} itens={itens} tipos={tipos}
            escolhas={escrita.pontas[0] ? [escrita.pontas[0]] : []} aoMudar={([e]) => ponta(0, e ?? null)} placeholder={dica} maxLength={LIMITES.texto} nomeia={nasce} erro={erroEm('ponta0')} />
        </div>
      ) : (
        <div className="escrita-par escrita-dupla">
          <div data-campo="ponta0">
            <BuscaElenco className="escrita-primeira" rotulo="Quem" ajuda={editando ? undefined : `Por exemplo: ${fala.exemplo}`} itens={sugeridos.filter((i) => i.id !== escrita.pontas[1]?.id)} tipos={tipos}
              escolhas={escrita.pontas[0] ? [escrita.pontas[0]] : []} aoMudar={([e]) => ponta(0, e ?? null)} placeholder={dica} maxLength={130} nomeia={nasce} erro={erroEm('ponta0')} />
          </div>
          <svg className="escrita-laco" viewBox="0 0 28 28" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            <path d="M14 14C10 7 2.500 8 2.500 14s7.500 7 11.500 0 11.500-6 11.500 0-7.500 7-11.500 0z" />
          </svg>
          <div data-campo="ponta1">
            <BuscaElenco className="escrita-primeira" rotulo="Com quem" ajuda={editando ? undefined : fala.outro} itens={sugeridos.filter((i) => i.id !== escrita.pontas[0]?.id)} tipos={tipos}
              escolhas={escrita.pontas[1] ? [escrita.pontas[1]] : []} aoMudar={([e]) => ponta(1, e ?? null)} placeholder={dica} maxLength={130} nomeia={nasce} erro={erroEm('ponta1')} />
          </div>
        </div>
      )}
      {deduzida && nomeDaCampanha && arcano.alvo !== 'campanha' && <p className="escrita-campanha"><Icone nome="campanha" />Da campanha {nomeDaCampanha}</p>}
      {((pedirCampanha && seletor) || semTipo.length > 0) && (
        <div className="escrita-par">
          {pedirCampanha && seletor}
          {semTipo.map((n) => <TipoDoNome key={n} campo={`tipo${n}`} escolha={escrita.pontas[n]!} aoMudar={(e) => ponta(n, e)} erro={erroEm(`tipo${n}`)} />)}
        </div>
      )}
      {motivo}
    </div>
  );
}

/** Só na primeira vez que alguém escreve um nome: depois ele já está na lista, do tipo certo. */
function TipoDoNome({ campo, escolha, aoMudar, erro }: { campo: string; escolha: Escolha; aoMudar: (e: Escolha) => void; erro: string | null }) {
  const id = useId();
  return (
    <fieldset className="escrita-tipo ui-campo" data-campo={campo} data-erro={erro ? true : undefined} aria-describedby={erro ? `${id}-e` : undefined}>
      <legend className="ui-campo-topo">{escolha.nome} é</legend>
      <div>
        {([['personagem', 'De jogador'], ['npc', 'NPC']] as const).map(([tipo, nome]) => (
          <label key={tipo}>
            <input type="radio" name={id} checked={escolha.tipo === tipo} onChange={() => { som.tocar('toque'); aoMudar({ nome: escolha.nome, tipo }); }} />
            <Icone nome={tipo} />{nome}
          </label>
        ))}
      </div>
      {erro && <div className="ui-campo-pe"><span id={`${id}-e`} className="ui-campo-erro" role="alert"><Icone nome="alerta" />{erro}</span></div>}
    </fieldset>
  );
}
