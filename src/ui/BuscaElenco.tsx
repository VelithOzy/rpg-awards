import { useId, useMemo, useRef, useState } from 'react';
import type { ItemElenco, TipoElenco } from '@/nucleo/tipos';
import { som } from '@/som';
import { juntarIds, Moldura, type MolduraProps } from './Campo';
import { Icone } from './Icone';

/** Escolha do Elenco (com `id`) ou texto livre (sem `id`). */
export interface EscolhaElenco { id?: string; nome: string; tipo?: TipoElenco }

export interface BuscaElencoProps extends MolduraProps {
  itens: ItemElenco[];
  escolhas: EscolhaElenco[];
  aoMudar: (escolhas: EscolhaElenco[]) => void;
  /** Padrão false: a escolha nova troca a antiga. */
  multipla?: boolean;
  maximo?: number;
  /** Padrão true: o que não está no Elenco pode ser escrito à mão. */
  aceitaLivre?: boolean;
  /** Só estes tipos, nesta ordem. Padrão: todos. */
  tipos?: TipoElenco[];
  placeholder?: string;
  /** Limite do texto livre. Padrão 80. */
  maxLength?: number;
  autoFocus?: boolean;
  id?: string;
}

const NOME_TIPO: Record<TipoElenco, string> = { personagem: 'Personagens', npc: 'NPCs', campanha: 'Campanhas', jogador: 'Jogadores' };
const ORDEM: TipoElenco[] = ['personagem', 'npc', 'campanha', 'jogador'];
const POR_GRUPO = 30;

export const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Cada palavra da busca precisa aparecer; começo de palavra vale mais. */
function pontuar(texto: string, palavras: string[]): number {
  let total = 0;
  for (const p of palavras) {
    const i = texto.indexOf(p);
    if (i < 0) return 0;
    total += i === 0 ? 3 : texto[i - 1] === ' ' ? 2 : 1;
  }
  return total;
}

/** Negrito no trecho encontrado, preservando os acentos do original. */
function Marcado({ texto, palavra }: { texto: string; palavra: string }) {
  // NFC garante uma posição por letra, igual à versão sem acento.
  const t = texto.normalize('NFC');
  const i = palavra ? semAcento(t).indexOf(palavra) : -1;
  return i < 0 ? t : <>{t.slice(0, i)}<mark>{t.slice(i, i + palavra.length)}</mark>{t.slice(i + palavra.length)}</>;
}

export function BuscaElenco({
  itens, escolhas, aoMudar, multipla = false, maximo = multipla ? 8 : 1, aceitaLivre = true, tipos = ORDEM, placeholder = 'Busque ou escreva um nome',
  maxLength = 80, autoFocus, id: idDado, rotulo, semRotulo, ajuda, erro, opcional, className,
}: BuscaElencoProps) {
  const auto = useId();
  const id = idDado ?? auto;
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState(false);
  const [ativa, setAtiva] = useState(-1);
  const entrada = useRef<HTMLInputElement>(null);
  const lista = useRef<HTMLDivElement>(null);

  const campanhas = useMemo(() => Object.fromEntries(itens.filter((i) => i.tipo === 'campanha').map((i) => [i.id, i.nome])), [itens]);
  const livre = busca.trim();
  const palavras = useMemo(() => semAcento(livre).split(/\s+/).filter(Boolean), [livre]);
  const grupos = useMemo(() => {
    const fora = new Set(escolhas.map((e) => e.id));
    return tipos.map((tipo) => {
      const achados = itens
        .filter((i) => i.tipo === tipo && !fora.has(i.id))
        .map((i) => ({ i, p: palavras.length ? pontuar(semAcento(i.nome), palavras) * 10 + pontuar(semAcento([i.nome, i.detalhe, i.jogador, campanhas[i.campanhaId ?? '']].join(' ')), palavras) : 1 }))
        .filter((x) => x.p > 0);
      if (palavras.length) achados.sort((a, b) => b.p - a.p);
      return { tipo, itens: achados.slice(0, POR_GRUPO).map((x) => x.i), sobra: Math.max(0, achados.length - POR_GRUPO) };
    }).filter((g) => g.itens.length);
  }, [itens, escolhas, tipos, palavras, campanhas]);

  const igual = itens.some((i) => semAcento(i.nome) === semAcento(livre));
  const ofereceLivre = aceitaLivre && livre.length > 1 && !igual;
  const opcoes: EscolhaElenco[] = [...grupos.flatMap((g) => g.itens.map(({ id: i, nome, tipo }) => ({ id: i, nome, tipo }))), ...(ofereceLivre ? [{ nome: livre }] : [])];
  const cheia = multipla && escolhas.length >= maximo;
  const mostrar = aberta && !cheia && (opcoes.length > 0 || livre.length > 0);

  const escolher = (e: EscolhaElenco) => {
    som.tocar('toque');
    aoMudar(multipla ? [...escolhas, e].slice(0, maximo) : [e]);
    setBusca('');
    setAtiva(-1);
    entrada.current?.focus();
    // No toque a lista tapa o que vem depois do campo; tocar nele de novo ou escrever reabre.
    if (!multipla || matchMedia('(pointer: coarse)').matches) setAberta(false);
  };
  const tirar = (i: number) => {
    aoMudar(escolhas.filter((_, j) => j !== i));
    entrada.current?.focus();
  };
  const apontar = (i: number) => {
    setAtiva(i);
    lista.current?.querySelector(`#${CSS.escape(`${id}-o${i}`)}`)?.scrollIntoView({ block: 'nearest' });
  };
  const teclar = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!aberta) return setAberta(true);
      if (!opcoes.length) return;
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      apontar(ativa < 0 ? (passo > 0 ? 0 : opcoes.length - 1) : (ativa + passo + opcoes.length) % opcoes.length);
    } else if (e.key === 'Enter' && mostrar) {
      const alvo = opcoes[ativa] ?? (palavras.length ? opcoes[0] : undefined);
      if (!alvo) return;
      e.preventDefault();
      escolher(alvo);
    } else if (e.key === 'Escape' && mostrar) {
      e.preventDefault();
      e.stopPropagation();
      setAberta(false);
    } else if (e.key === 'Backspace' && !busca && escolhas.length) tirar(escolhas.length - 1);
  };
  const sair = () => {
    setAberta(false);
    setAtiva(-1);
    // Texto digitado e não escolhido vira escolha: perder o que a pessoa escreveu é pior.
    if (livre && !cheia) {
      const exato = opcoes.find((o) => o.id && semAcento(o.nome) === semAcento(livre));
      const nova = exato ?? (aceitaLivre && livre.length > 1 ? { nome: livre } : null);
      if (nova) aoMudar(multipla ? [...escolhas, nova].slice(0, maximo) : [nova]);
      setBusca('');
    }
  };

  let n = -1;
  return (
    <Moldura {...{ id, rotulo, semRotulo, ajuda, erro, opcional, className }}>
      <div className="ui-busca">
        <div className="ui-caixa ui-busca-caixa" onPointerDown={(e) => {
          if (e.target !== entrada.current && !(e.target as Element).closest('button')) { e.preventDefault(); entrada.current?.focus(); setAberta(true); }
        }}>
          <Icone nome="busca" />
          {escolhas.map((e, i) => (
            <span key={e.id ?? `${e.nome}${i}`} className="ui-ficha" data-livre={!e.id || undefined}>
              {e.tipo && <Icone nome={e.tipo} />}
              <span>{e.nome}</span>
              <button type="button" aria-label={`Tirar ${e.nome}`} onPointerDown={(x) => x.preventDefault()} onClick={() => tirar(i)}><Icone nome="fechar" tamanho="1rem" /></button>
            </span>
          ))}
          <input ref={entrada} id={id} role="combobox" aria-expanded={mostrar} aria-controls={`${id}-l`} aria-autocomplete="list"
            aria-activedescendant={mostrar && ativa >= 0 ? `${id}-o${ativa}` : undefined} aria-invalid={erro ? true : undefined}
            aria-describedby={juntarIds(ajuda && `${id}-a`, erro && `${id}-e`)} autoComplete="off" autoFocus={autoFocus} maxLength={maxLength} disabled={cheia}
            placeholder={cheia ? 'Limite alcançado' : escolhas.length ? (multipla ? 'Mais alguém?' : 'Trocar') : placeholder} value={busca}
            onChange={(e) => { setBusca(e.target.value); setAberta(true); setAtiva(-1); }}
            onFocus={() => setAberta(true)} onClick={() => setAberta(true)} onBlur={sair} onKeyDown={teclar} />
        </div>
        {mostrar && (
          // Segura o foco no campo enquanto o dedo está na lista.
          <div ref={lista} id={`${id}-l`} className="ui-busca-lista" role="listbox" aria-label={rotulo} onPointerDown={(e) => e.pointerType === 'mouse' && e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
            {grupos.map((g) => (
              <div key={g.tipo} role="group" aria-label={NOME_TIPO[g.tipo]}>
                <div className="ui-busca-grupo" aria-hidden="true"><Icone nome={g.tipo} />{NOME_TIPO[g.tipo]}</div>
                {g.itens.map((it) => {
                  n++;
                  const k = n;
                  const apoio = [it.detalhe, it.jogador && `joga ${it.jogador}`, campanhas[it.campanhaId ?? '']].filter(Boolean).join(', ');
                  return (
                    <div key={it.id} id={`${id}-o${k}`} role="option" aria-selected={k === ativa} className="ui-busca-opcao" onPointerMove={() => k !== ativa && setAtiva(k)} onClick={() => escolher({ id: it.id, nome: it.nome, tipo: it.tipo })}>
                      <span><Marcado texto={it.nome} palavra={palavras[0] ?? ''} /></span>
                      {apoio && <small>{apoio}</small>}
                    </div>
                  );
                })}
                {g.sobra > 0 && <div className="ui-busca-sobra">Mais {g.sobra}. Escreva para afinar a busca.</div>}
              </div>
            ))}
            {ofereceLivre && (
              <div id={`${id}-o${n + 1}`} role="option" aria-selected={ativa === n + 1} className="ui-busca-opcao ui-busca-livre" onPointerMove={() => ativa !== n + 1 && setAtiva(n + 1)} onClick={() => escolher({ nome: livre })}>
                <span><Icone nome="editar" />Usar “{livre}”</span>
                <small>{grupos.length ? 'Não é nenhum destes' : 'Não está no Elenco, mas pode'}</small>
              </div>
            )}
            {!opcoes.length && <div className="ui-busca-sobra">{aceitaLivre ? 'Continue escrevendo.' : 'Ninguém com esse nome no Elenco.'}</div>}
          </div>
        )}
      </div>
    </Moldura>
  );
}
