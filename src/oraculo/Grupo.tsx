import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { GrupoOraculo, Indicacao, Indicado, Jogador } from '@/nucleo/tipos';
import { Botao, Icone, Selecao, semAcento, Sigilo, useMovimentoReduzido } from '@/ui';
import type { GrupoNoRanking } from './modelo';

interface Pecas {
  mapa: Map<string, Indicacao>;
  nomes: Map<string, Jogador>;
  novas: Set<string>;
  editadas: Set<string>;
  mao: Set<string>;
  marcar: (ids: string[], ligar: boolean) => void;
  arrastar: (e: React.DragEvent, ids: string[]) => void;
  /** O arrasto acabou, em qualquer lugar. */
  pousado: () => void;
  jaVi: (i: Indicacao) => void;
}

/** Caixa de seleção com alvo de 44px. `parte` é o traço de "só alguns". */
function Marca({ ligada, parte, rotulo, aoMudar }: { ligada: boolean; parte?: boolean; rotulo: string; aoMudar: (v: boolean) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { ref.current!.indeterminate = Boolean(parte) && !ligada; }, [parte, ligada]);
  return <label className="marca"><input ref={ref} type="checkbox" checked={ligada} aria-label={rotulo} onChange={(e) => aoMudar(e.target.checked)} /><i aria-hidden="true" /></label>;
}

function Voz({ i, semCaixa, children, ...p }: Pecas & { i: Indicacao; semCaixa?: boolean; children?: React.ReactNode }) {
  const quem = p.nomes.get(i.jogadorId);
  return (
    <li className="voz" draggable onDragStart={(e) => p.arrastar(e, [i.id])} onDragEnd={p.pousado} data-marcada={p.mao.has(i.id) || undefined}>
      {!semCaixa && <Marca ligada={p.mao.has(i.id)} rotulo={`Selecionar "${i.texto}"`} aoMudar={(v) => p.marcar([i.id], v)} />}
      {quem ? <Sigilo indice={quem.sigilo} tamanho="1.75rem" /> : <Icone nome="jogador" tamanho="1.75rem" />}
      <div>
        <p>{i.texto}</p>
        {(i.quem || i.motivo) && <p className="voz-motivo">{i.quem && <b>{i.quem}{i.motivo && '. '}</b>}{i.motivo}</p>}
        <p className="voz-quem">{quem?.nome ?? 'Jogador apagado'}
          {p.novas.has(i.id) && <strong><Icone nome="estrela" tamanho="1rem" />nova</strong>}
          {p.editadas.has(i.id) && <><strong><Icone nome="editar" tamanho="1rem" />mudou depois da leitura</strong><button type="button" onClick={() => p.jaVi(i)}>Já conferi</button></>}
        </p>
        {children}
      </div>
    </li>
  );
}

/** Acima disto os textos se recolhem. */
const MOSTRA = 6;
export function Grupo({ linha, promovido, emVoo, aoReceber, aoRenomear, ...p }: Pecas & {
  linha: GrupoNoRanking; promovido?: Indicado; emVoo: boolean; aoReceber: () => void; aoRenomear: (nome: string) => void;
}) {
  const { grupo: g, pessoas } = linha;
  // O que pede um olhar vem primeiro, para nunca ficar atrás do "mostrar mais".
  const pede = (i: Indicacao) => Number(p.editadas.has(i.id) || p.novas.has(i.id));
  const indicacoes = [...linha.indicacoes].sort((a, b) => pede(b) - pede(a));
  const reduzido = useMovimentoReduzido();
  const [sobre, setSobre] = useState(false);
  const [tudo, setTudo] = useState(false);
  const [nome, setNome] = useState(g.nome);
  const campo = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setNome(g.nome), [g.nome]);
  const marcados = g.membros.filter((m) => p.mao.has(m)).length;
  const so = indicacoes.length === 1 ? indicacoes[0]! : null;
  const vistas = tudo ? indicacoes : indicacoes.slice(0, MOSTRA);
  // Repetir o texto logo abaixo do nome igual é ruído.
  const repete = so && semAcento(so.texto).trim() === semAcento(g.nome).trim();
  return (
    <motion.li layout={reduzido ? false : 'position'} transition={{ type: 'spring', stiffness: 420, damping: 40 }} className="grupo" data-sozinho={so ? '' : undefined} data-sobre={(emVoo && sobre) || undefined}
      onDragOver={(e) => { if (emVoo) { e.preventDefault(); setSobre(true); } }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSobre(false); }}
      onDrop={(e) => { e.preventDefault(); setSobre(false); if (emVoo) aoReceber(); }}>
      <div className="grupo-topo" draggable onDragStart={(e) => p.arrastar(e, g.membros)} onDragEnd={p.pousado}>
        <Marca ligada={marcados === g.membros.length} parte={marcados > 0} rotulo={`Selecionar o candidato ${g.nome}`} aoMudar={(v) => p.marcar(g.membros, v)} />
        {!so && <span className="grupo-forca"><b>{pessoas.length}</b>{pessoas.length === 1 ? 'pessoa' : 'pessoas'}</span>}
        <div className="grupo-nome">
          <span className="nome-vivo" data-valor={nome}><textarea ref={campo} rows={1} value={nome} maxLength={80} aria-label="Nome do candidato" spellCheck={false}
            onChange={(e) => setNome(e.target.value.replace(/\n/g, ' '))} onBlur={() => { if (nome.trim() && nome.trim() !== g.nome) aoRenomear(nome.trim()); else setNome(g.nome); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); campo.current!.blur(); } if (e.key === 'Escape') { setNome(g.nome); requestAnimationFrame(() => campo.current?.blur()); } }} /></span>
          {!so && (g.detalhe || g.origem) && <p>{[g.origem, g.detalhe].filter(Boolean).join('. ')}</p>}
          {!so && (g.nota || g.confianca === 'baixa') && <p className="grupo-nota" data-duvida={g.confianca === 'baixa' || undefined}>{g.confianca === 'baixa' && <Icone nome="alerta" tamanho="1rem" />}<span>{g.nota ?? 'Junção incerta. Vale conferir os textos.'}</span></p>}
        </div>
        {promovido && <span className="grupo-carta" title={promovido.nome !== g.nome ? `Virou a carta ${promovido.nome}` : undefined}><Icone nome="coroa" tamanho="1.125rem" />Virou carta</span>}
        {repete && <span className="grupo-dono">{p.nomes.get(so.jogadorId) && <Sigilo indice={p.nomes.get(so.jogadorId)!.sigilo} tamanho="1.75rem" />}{p.nomes.get(so.jogadorId)?.nome}</span>}
      </div>
      {(!repete || so.motivo || so.quem || p.novas.has(so.id) || p.editadas.has(so.id)) && (
        <ul className="vozes">{vistas.map((i) => <Voz key={i.id} i={i} semCaixa={Boolean(so)} {...p} />)}</ul>
      )}
      {indicacoes.length > MOSTRA && <button type="button" className="grupo-mais" aria-expanded={tudo} onClick={() => setTudo((v) => !v)}><Icone nome={tudo ? 'acima' : 'abaixo'} />{tudo ? 'Mostrar menos' : `Mostrar mais ${indicacoes.length - MOSTRA}`}</button>}
    </motion.li>
  );
}

export function AConferir({ ids, sugestoes, grupos, aoPor, aoCriar, ...p }: Pecas & {
  ids: string[]; sugestoes: Map<string, GrupoOraculo | null>; grupos: GrupoOraculo[]; aoPor: (id: string, g: GrupoOraculo) => void; aoCriar: (id: string) => void;
}) {
  return (
    <section className="a-conferir">
      <h3><Icone nome="conferir" />{ids.length === 1 ? 'Uma a conferir' : `${ids.length} a conferir`}</h3>
      <ul className="vozes">
        {ids.flatMap((id) => {
          const i = p.mapa.get(id);
          if (!i) return [];
          const s = sugestoes.get(id);
          const outros = grupos.filter((g) => g !== s);
          return [
            <Voz key={id} i={i} {...p}>
              <div className="voz-destinos">
                {s && <Botao tamanho="p" icone="juntar" onClick={() => aoPor(id, s)}>Pôr em "{s.nome}"</Botao>}
                <Botao tamanho="p" variante={s ? 'sutil' : 'secundaria'} icone="separar" onClick={() => aoCriar(id)}>É um candidato novo</Botao>
                {outros.length > 0 && <Selecao semRotulo rotulo="Pôr em outro candidato" vazio={s ? 'Pôr em outro...' : 'Pôr em...'} valor="" aoMudar={(v) => { const g = grupos.find((x) => x.id === v); if (g) aoPor(id, g); }} opcoes={outros.map((g) => ({ valor: g.id, rotulo: g.nome }))} />}
              </div>
            </Voz>,
          ];
        })}
      </ul>
    </section>
  );
}
