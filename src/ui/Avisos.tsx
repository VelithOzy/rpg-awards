import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { create } from 'zustand';
import { som } from '@/som';
import { Botao, BotaoIcone } from './Botao';
import { Folha } from './Folha';
import { Icone, type NomeIcone } from './Icone';

export interface Aviso {
  /** Padrão 'feito'. 'erro' toca o som de erro e fica mais tempo. */
  tipo?: 'feito' | 'erro' | 'info';
  texto: string;
  acao?: { rotulo: string; aoTocar: () => void };
  /** Um segundo caminho. Tocar nele não dispensa o aviso. */
  outra?: { rotulo: string; aoTocar: () => void };
  /** ms na tela. Padrão 4500 (feito, info), 8000 (erro ou com ação). 0 fica até fechar. */
  duracao?: number;
  /** Repetir a chave troca o aviso no lugar em vez de empilhar. */
  chave?: string;
}
export interface PedidoDeConfirmacao {
  titulo: string;
  texto?: string;
  /** O que o botão faz, com o verbo: "Apagar jogador". */
  acao: string;
  /** Padrão "Cancelar". */
  cancelar?: string;
  /** Padrão true: botão vermelho. */
  perigo?: boolean;
  /** Para o que não tem volta: a pessoa digita esta palavra antes. */
  digitar?: string;
}

type Vivo = Aviso & { id: number; saindo?: boolean };
interface Estado { avisos: Vivo[]; pedido: (PedidoDeConfirmacao & { responder: (v: boolean) => void }) | null }
const usar = create<Estado>(() => ({ avisos: [], pedido: null }));
let serie = 0;
let montados = 0;

export function dispensarAviso(id: number) {
  usar.setState((s) => ({ avisos: s.avisos.map((a) => (a.id === id ? { ...a, saindo: true } : a)) }));
  setTimeout(() => usar.setState((s) => ({ avisos: s.avisos.filter((a) => a.id !== id) })), 240);
}

/** Troca o texto ou o prazo de um aviso que ainda está na tela. Se a pessoa já fechou, não volta. */
export function mudarAviso(id: number, parte: Partial<Aviso>) {
  usar.setState((s) => ({ avisos: s.avisos.map((a) => (a.id === id ? { ...a, ...parte } : a)) }));
}

/** Mostra um aviso no pé da tela. Use o mesmo verbo do botão: "Selar voto" vira "Voto selado". */
export function avisar(a: Aviso): number {
  if (a.tipo === 'erro') som.tocar('erro');
  const id = ++serie;
  usar.setState((s) => ({ avisos: [...s.avisos.filter((x) => !a.chave || x.chave !== a.chave), { ...a, id }].slice(-3) }));
  return id;
}

/** `if (await confirmar({ titulo: 'Apagar Lia?', acao: 'Apagar' })) ...` */
export function confirmar(p: PedidoDeConfirmacao): Promise<boolean> {
  // Sem <Avisos/> na página a promessa ficaria presa para sempre.
  if (!montados) return Promise.resolve(window.confirm([p.titulo, p.texto].filter(Boolean).join('\n')));
  return new Promise((ok) => {
    usar.getState().pedido?.responder(false);
    usar.setState({ pedido: { ...p, responder: ok } });
  });
}

/** Monte uma vez, na raiz. Serve `avisar` e `confirmar`. */
export function Avisos() {
  const avisos = usar((s) => s.avisos);
  useEffect(() => {
    montados++;
    return () => void montados--;
  }, []);
  return (
    <>
      {createPortal(
        <div className="ui-avisos" data-avisos="" role="region" aria-label="Avisos">
          <div aria-live="polite">{avisos.filter((a) => a.tipo !== 'erro').map((a) => <Linha key={a.id} a={a} />)}</div>
          <div aria-live="assertive">{avisos.filter((a) => a.tipo === 'erro').map((a) => <Linha key={a.id} a={a} />)}</div>
        </div>,
        document.body,
      )}
      <Pergunta />
    </>
  );
}

const ICONE: Record<NonNullable<Aviso['tipo']>, NomeIcone> = { feito: 'conferir', erro: 'alerta', info: 'estrela' };

function Linha({ a }: { a: Vivo }) {
  const tipo = a.tipo ?? 'feito';
  const [parado, setParado] = useState(false);
  const duracao = a.duracao ?? (tipo === 'erro' || a.acao ? 8000 : 4500);
  useEffect(() => {
    if (parado || !duracao) return;
    const t = setTimeout(() => dispensarAviso(a.id), duracao);
    return () => clearTimeout(t);
  }, [a.id, duracao, parado]);
  return (
    <div className="ui-aviso" data-tipo={tipo} data-saindo={a.saindo || undefined} onPointerEnter={() => setParado(true)} onPointerLeave={() => setParado(false)}
      onFocus={() => setParado(true)} onBlur={() => setParado(false)}>
      <Icone nome={ICONE[tipo]} tamanho="1.5rem" />
      <span>{a.texto}</span>
      {a.acao && <Botao variante="sutil" tamanho="p" onClick={() => { dispensarAviso(a.id); a.acao!.aoTocar(); }}>{a.acao.rotulo}</Botao>}
      {a.outra && <Botao variante="sutil" tamanho="p" onClick={a.outra.aoTocar}>{a.outra.rotulo}</Botao>}
      <BotaoIcone icone="fechar" rotulo="Fechar aviso" dica="nenhuma" onClick={() => dispensarAviso(a.id)} />
    </div>
  );
}

function Pergunta() {
  const pedido = usar((s) => s.pedido);
  // Guarda o texto enquanto a folha sai.
  const ultimo = useRef(pedido);
  if (pedido) ultimo.current = pedido;
  const [digitado, setDigitado] = useState('');
  useEffect(() => setDigitado(''), [pedido]);
  const p = ultimo.current;
  if (!p) return null;
  const responder = (v: boolean) => {
    if (!pedido) return;
    usar.setState({ pedido: null });
    pedido.responder(v);
  };
  const trava = !!p.digitar && digitado.trim().toLowerCase() !== p.digitar.toLowerCase();
  return (
    <Folha aberta={!!pedido} aoFechar={() => responder(false)} titulo={p.titulo} descricao={p.texto} tamanho="p" papel="alertdialog"
      rodape={
        <>
          <Botao onClick={() => responder(false)} {...(!p.digitar && { 'data-foco-inicial': '' })}>{p.cancelar ?? 'Cancelar'}</Botao>
          <Botao variante={p.perigo === false ? 'principal' : 'perigo'} disabled={trava} onClick={() => responder(true)}>{p.acao}</Botao>
        </>
      }>
      {p.digitar && (
        <label className="ui-campo">
          <span className="ui-campo-topo">Para confirmar, escreva {p.digitar}</span>
          <span className="ui-caixa"><input data-foco-inicial="" value={digitado} onChange={(e) => setDigitado(e.target.value)} autoComplete="off" autoCapitalize="off" /></span>
        </label>
      )}
    </Folha>
  );
}
