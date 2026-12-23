/** Peças comuns às telas do mestre. */
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { arteDe } from '@/dados/arte';
import { armazem } from '@/nucleo/armazem';
import type { Arcano, Voto } from '@/nucleo/tipos';
import { avisar, Botao, dispensarAviso, Icone, type NomeIcone } from '@/ui';
import { motivoDaRecusa } from './regras';

export const conta = (n: number, um: string, varios: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
/** "1 de 7 pessoas votou", "5 de 7 pessoas votaram". */
export const quantosVotaram = (n: number, de: number) => `${n} de ${conta(de, 'pessoa', 'pessoas')} ${n === 1 ? 'votou' : 'votaram'}`;
export const emPrimeiras = (n: number) => (n ? conta(n, 'primeira escolha', 'primeiras escolhas') : 'nenhuma primeira escolha');
export const juntarNomes = (l: string[]) => (l.length < 2 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`);
/** Aviso de quem abre o salão antes da hora. Vazio quando não falta nada. */
export const cartasPorRevelar = (n: number) => (n ? `Atenção: ${n === 1 ? 'falta 1 carta por revelar. Ela não vai' : `faltam ${n} cartas por revelar. Elas não vão`} aparecer no salão.` : '');

/** Só para soltar os votos ao apagar a carta; a tela nunca diz quantos nem quem. */
export const temVoto = (votos: Record<string, Record<string, Pick<Voto, 'primeira' | 'segunda'>>>, arcanoId: string, id: string) =>
  Object.values(votos).some((v) => v[arcanoId]?.primeira === id || v[arcanoId]?.segunda === id);

const DIA = 86_400_000;
/** "hoje, 21:40", "ontem", "há 5 dias". */
export function haQuanto(em: number, agora = armazem().agora()): string {
  const meiaNoite = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  const dias = Math.round((meiaNoite(agora) - meiaNoite(em)) / DIA);
  if (dias <= 0) {
    const min = Math.floor((agora - em) / 60_000);
    if (min < 1) return 'agora mesmo';
    if (min < 60) return `há ${min} min`;
    return `hoje, ${new Date(em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  }
  return dias === 1 ? 'ontem' : `há ${dias} dias`;
}
export const dataCurta = (em: number) => new Date(em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

export function Cabeca({ titulo, children, acoes }: { titulo: string; children?: ReactNode; acoes?: ReactNode }) {
  return (
    <header className="mestre-cabeca">
      <div>
        <h1>{titulo}</h1>
        {children && <p>{children}</p>}
      </div>
      {acoes && <div className="mestre-acoes">{acoes}</div>}
    </header>
  );
}

export function Vazio({ icone, titulo, children, acao }: { icone: NomeIcone; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mestre-vazio">
      <Icone nome={icone} tamanho="2.5rem" />
      <h3>{titulo}</h3>
      {children && <p>{children}</p>}
      {acao}
    </div>
  );
}

/** A carta reduzida a um selo: cor, número e um resto da gravura. Leve o bastante para 22 de uma vez. */
export function MiniCarta({ arcano, apagada }: { arcano: Pick<Arcano, 'id' | 'romano' | 'tintas'>; apagada?: boolean }) {
  const arte = arteDe(arcano.id);
  // A de 240 por cima da embutida: a carta nunca pisca vazia. O recorte vai no rosto, que é o que se reconhece em 30px.
  const fundo = arte && `url("${import.meta.env.BASE_URL}arte/${arcano.id}-${arte.larguras[0]}.avif"), url("${arte.mini}")`;
  const { x, y } = arte?.foco ?? { x: 0.5, y: 0.35 };
  const { papel, tinta, realce } = arcano.tintas;
  return (
    <span className="mestre-mini" data-apagada={apagada || undefined} aria-hidden="true"
      style={{ '--papel': papel, '--tinta': tinta, '--realce': realce, ...(fundo && { backgroundImage: fundo, backgroundPosition: `${x * 100}% ${y * 100}%` }) } as React.CSSProperties}>
      <b data-n={arcano.romano.length}>{arcano.romano}</b>
    </span>
  );
}

export interface MarcaDoTrilho { texto?: ReactNode; alerta?: boolean; rotulo?: string }
/** Os 22, para trocar de categoria: coluna no desktop, fita que rola no celular. */
export function Trilho({ arcanos, atual, aoMudar, marca, todas, aoSoltar }: {
  arcanos: Arcano[]; atual: string; aoMudar: (id: string) => void; marca?: (a: Arcano) => MarcaDoTrilho;
  /** Primeira linha, com id '': todas as categorias. */
  todas?: ReactNode;
  /** Enquanto algo é arrastado: soltar sobre uma categoria. */
  aoSoltar?: (id: string) => void;
}) {
  const [sobre, setSobre] = useState('');
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const l = lista.current!;
    const b = l.querySelector<HTMLElement>('[aria-current]');
    if (!b) return;
    // scrollIntoView mexeria na página inteira.
    const fora = b.offsetTop < l.scrollTop || b.offsetTop + b.offsetHeight > l.scrollTop + l.clientHeight;
    l.scrollTo({ left: b.offsetLeft - l.clientWidth / 2 + b.offsetWidth / 2, ...(fora && { top: b.offsetTop - l.clientHeight / 2 }), behavior: 'smooth' });
  }, [atual]);
  const teclar = (e: React.KeyboardEvent) => {
    const passo = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const ids = [...(todas !== undefined ? [''] : []), ...arcanos.map((a) => a.id)];
    const id = ids[(ids.indexOf(atual) + passo + ids.length) % ids.length];
    if (id === undefined) return;
    aoMudar(id);
    lista.current!.querySelector<HTMLElement>(`[data-id="${id}"]`)?.focus({ preventScroll: true });
  };
  return (
    <nav className="mestre-trilho" aria-label="Categorias">
      <div ref={lista} onKeyDown={teclar}>
        {todas !== undefined && (
          <button type="button" data-id="" className="mestre-trilho-todas" aria-current={!atual || undefined} onClick={() => aoMudar('')}>
            <Icone nome="estrela" tamanho="1.875rem" /><span className="mestre-trilho-nome">Todas</span><span className="mestre-trilho-marca">{todas}</span>
          </button>
        )}
        {arcanos.map((a) => {
          const m = marca?.(a);
          return (
            <button key={a.id} type="button" data-id={a.id} aria-current={a.id === atual || undefined} onClick={() => aoMudar(a.id)} data-inativo={!a.ativo || undefined}
              data-sobre={(aoSoltar && sobre === a.id) || undefined}
              onDragOver={aoSoltar && a.id !== atual ? (e) => { e.preventDefault(); setSobre(a.id); } : undefined} onDragLeave={() => setSobre('')}
              onDrop={aoSoltar && ((e) => { e.preventDefault(); setSobre(''); aoSoltar(a.id); })}>
              <MiniCarta arcano={a} apagada={!a.ativo} />
              <span className="mestre-trilho-nome">{a.titulo}</span>
              {m?.texto !== undefined && <span className="mestre-trilho-marca" data-alerta={m.alerta || undefined}>{m.texto}{m.rotulo && <span className="so-leitor"> {m.rotulo}</span>}</span>}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/** A categoria aberta mora no endereço: /mestre/{secao}/{arcanoId}. Voltar e recarregar funcionam. */
export function useCategoriaAberta(secao: string, arcanos: Arcano[], comTodas = false): [string, (id: string) => void] {
  const [local, navegar] = useLocation();
  const pedida = local.split('/')[3] ?? '';
  const existe = arcanos.some((a) => a.id === pedida);
  const ir = useCallback((id: string) => navegar(`/mestre/${secao}${id && `/${id}`}`, { replace: true }), [navegar, secao]);
  return [existe ? pedida : comTodas ? '' : (arcanos[0]?.id ?? ''), ir];
}

/** Roda uma gravação: trava o botão, avisa se falhar. Devolve se deu certo. */
export function useGravar(): [boolean, (f: () => Promise<unknown>, feito?: string) => Promise<boolean>] {
  const [gravando, setGravando] = useState(false);
  const vivo = useRef(true);
  const falha = useRef(0);
  useEffect(() => {
    vivo.current = true;
    return () => void (vivo.current = false);
  }, []);
  const gravar = useCallback(async (f: () => Promise<unknown>, feito?: string) => {
    setGravando(true);
    try {
      await f();
      dispensarAviso(falha.current);
      if (feito) avisar({ texto: feito });
      return true;
    } catch (e) {
      console.error(e);
      const recusou = (e as { codigo?: string }).codigo === 'permission_denied';
      dispensarAviso(falha.current);
      falha.current = avisar({ tipo: 'erro', texto: recusou ? motivoDaRecusa() : e instanceof Error && e.message ? e.message : 'Não consegui gravar. Confira a conexão e tente de novo.' });
      return false;
    } finally {
      if (vivo.current) setGravando(false);
    }
  }, []);
  return [gravando, gravar];
}

export async function copiar(texto: string, feito: string) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    // Sem permissão ou fora de https: o caminho antigo ainda funciona.
    const t = Object.assign(document.createElement('textarea'), { value: texto });
    t.style.cssText = 'position:fixed;opacity:0';
    document.body.append(t);
    t.select();
    const foi = document.execCommand('copy');
    t.remove();
    if (!foi) return void avisar({ tipo: 'erro', texto: 'O navegador não deixou copiar. Selecione o texto e copie à mão.' });
  }
  avisar({ texto: feito, chave: 'copiar' });
}
export const podeCompartilhar = () => typeof navigator.share === 'function';
export const compartilhar = (dados: ShareData) => navigator.share(dados).catch((e: Error) => e.name !== 'AbortError' && copiar([dados.text, dados.url].filter(Boolean).join('\n'), 'Mensagem copiada'));

export function BotaoCopiar({ texto, rotulo, feito, variante = 'secundaria' }: { texto: string; rotulo: string; feito: string; variante?: 'principal' | 'secundaria' | 'sutil' }) {
  return <Botao tamanho="p" icone="copiar" variante={variante} onClick={() => void copiar(texto, feito)}>{rotulo}</Botao>;
}

export const enderecoDoSite = () => `${location.origin}${location.pathname}`;
export const linkDoConvite = (codigo: string) => `${enderecoDoSite()}#/c/${codigo}`;

export function baixarArquivo(nome: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: `${tipo};charset=utf-8` }));
  Object.assign(document.createElement('a'), { href: url, download: nome }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
