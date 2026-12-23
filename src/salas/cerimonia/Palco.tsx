import './cerimonia.css';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { armazem } from '@/nucleo/armazem';
import { useArcano, useArcanos, useIndicados, useMidia } from '@/nucleo/dados';
import type { Cena, Palco as EstadoDoPalco, Revelado } from '@/nucleo/tipos';
import { arteDe } from '@/dados/arte';
import { useMovimentoReduzido } from '@/ui';
import { Aquecer } from './Aquecer';
import { Cortina } from './Cortina';
import { Abertura } from './cenas/Abertura';
import { Antessala } from './cenas/Antessala';
import { CenaArcano, temposDoArcano } from './cenas/CenaArcano';
import { Final } from './cenas/Final';
import { Intervalo } from './cenas/Intervalo';
import { type CenaDeMesa, MesaDasCartas } from './MesaDasCartas';
import { juntar } from './Nomes';
import { emPalavras, FRASE_DO_EFEITO, montarPlacar, temposDaContagem } from './placar';
import { iniciosDe, NOME } from './poses';
import { Contexto, type ContextoDoPalco, type Medida, useMarco } from './tempo';

export interface CenaEfetiva { cena: Cena; seq: number; desde: number }
const ANTESSALA: CenaEfetiva = { cena: { tipo: 'antessala' }, seq: 0, desde: 0 };
/** Os dois carimbos saem da mesma gravação; a folga cobre a estimativa local antes de o servidor confirmar. */
const MESMA_GRAVACAO = 2000;

/**
 * O que mostrar agora. A revelação só vale com o vencedor desta gravação na mão: se o palco
 * chegar antes, o suspense continua, e o relógio dela começa quando ele chega.
 */
export function useCenaEfetiva(palco: EstadoDoPalco | null, revelados: Record<string, Revelado>): CenaEfetiva {
  const segurando = useRef<{ seq: number; em: number } | null>(null);
  const atraso = useRef<{ seq: number; desde: number } | null>(null);
  const anterior = useRef<CenaEfetiva>(ANTESSALA);
  return useMemo(() => {
    if (!palco?.cena) return (anterior.current = ANTESSALA);
    const { cena, seq, desde } = palco;
    let saida: CenaEfetiva = { cena, seq, desde };
    if (cena.tipo === 'revelacao') {
      const r = revelados[cena.arcanoId];
      const agora = armazem().agora();
      if (!r || r.em < desde - MESMA_GRAVACAO) {
        if (segurando.current?.seq !== seq) segurando.current = { seq, em: agora };
        const a = anterior.current;
        const continua = a.cena.tipo === 'suspense' && a.cena.arcanoId === cena.arcanoId;
        saida = continua ? a : { cena: { tipo: 'suspense', arcanoId: cena.arcanoId }, seq, desde: desde - 14_000 };
      } else {
        if (atraso.current?.seq !== seq) {
          const esperou = segurando.current?.seq === seq && agora - segurando.current.em > 400;
          atraso.current = { seq, desde: esperou ? agora : desde };
        }
        // O carimbo definitivo do servidor ainda pode corrigir a estimativa.
        const d = atraso.current.desde;
        saida = { cena, seq, desde: Math.abs(d - desde) < MESMA_GRAVACAO ? desde : d };
      }
    }
    return (anterior.current = saida);
  }, [palco, revelados]);
}

const DE_MESA = new Set<Cena['tipo']>(['indicados', 'suspense', 'revelacao']);
const chaveDe = ({ cena, seq }: CenaEfetiva) => (DE_MESA.has(cena.tipo) ? `mesa-${(cena as { arcanoId: string }).arcanoId}` : cena.tipo === 'antessala' ? 'antessala' : `${cena.tipo}-${seq}`);

/** Quem comanda dá o palco; aqui só se encena. Sem `aoVivo`, não toca o céu nem o som da página. */
export function Palco({ palco, revelados, aoVivo, telao = false }: { palco: EstadoDoPalco | null; revelados: Record<string, Revelado>; aoVivo: boolean; telao?: boolean }) {
  const raiz = useRef<HTMLDivElement>(null);
  const [medida, setMedida] = useState<Medida | null>(null);
  const reduzido = useMovimentoReduzido();
  useLayoutEffect(() => {
    const el = raiz.current!;
    const medir = () => {
      const [w, h] = [el.clientWidth, el.clientHeight];
      const aparo = Math.max(0, (parseFloat(getComputedStyle(el).getPropertyValue('--recorte')) || 0) - w * 0.03);
      if (w && h) setMedida((m) => (m?.w === w && m.h === h && m.aparo === aparo ? m : { w, h, emPe: w < h * 0.9, aparo }));
    };
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const contexto = useMemo<ContextoDoPalco | null>(() => medida && { ...medida, aoVivo, reduzido, telao }, [medida, aoVivo, reduzido, telao]);
  const efetiva = useCenaEfetiva(palco, revelados);
  const { cena } = efetiva;
  const arcanoId = 'arcanoId' in cena ? cena.arcanoId : undefined;
  const tipo = cena.tipo;
  return (
    <div ref={raiz} className="cer-palco" data-cena={tipo} data-em-pe={medida?.emPe || undefined} data-telao={telao || undefined} data-vivo={aoVivo || undefined}>
      {contexto && (
        <Contexto.Provider value={contexto}>
          {!aoVivo && <div className="cer-ceu" aria-hidden="true"><i /></div>}
          <AnimatePresence initial={false}>
            <motion.div key={chaveDe(efetiva)} className="cer-cena" initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { duration: tipo === 'antessala' ? 1.2 : 0.35 } }} exit={{ opacity: 0, transition: { duration: 0.55 } }}
              data-tipo={tipo}>
              <Cenario efetiva={efetiva} revelados={revelados} />
            </motion.div>
          </AnimatePresence>
          <Cortina fechada={tipo === 'antessala'} lenta={tipo === 'abertura'} />
          <Legenda efetiva={efetiva} revelados={revelados} />
          {aoVivo && tipo !== 'revelacao' && tipo !== 'final' && <AquecerPalco />}
          <Adiantar arcanoId={arcanoId} revelados={revelados} />
        </Contexto.Provider>
      )}
    </div>
  );
}

function Cenario({ efetiva: { cena, desde }, revelados }: { efetiva: CenaEfetiva; revelados: Record<string, Revelado> }) {
  switch (cena.tipo) {
    case 'antessala': return <Antessala desde={desde} />;
    case 'abertura': return <Abertura desde={desde} />;
    case 'intervalo': return <Intervalo desde={desde} mensagem={cena.mensagem} revelados={revelados} />;
    case 'final': return <Final desde={desde} revelados={revelados} />;
    default: return <CenaDoArcano tipo={cena.tipo} arcanoId={cena.arcanoId} desde={desde} revelado={cena.tipo === 'revelacao' ? revelados[cena.arcanoId] : undefined} />;
  }
}

function CenaDoArcano({ tipo, arcanoId, desde, revelado }: { tipo: 'arcano' | CenaDeMesa; arcanoId: string; desde: number; revelado?: Revelado }) {
  const arcano = useArcano(arcanoId);
  const { valor: indicados, carregando } = useIndicados(arcanoId);
  if (!arcano) return null;
  if (tipo === 'arcano') return <CenaArcano arcano={arcano} desde={desde} />;
  if (carregando) return null;
  if (!indicados.length) return <div className="cer-sem-cartas"><h1>{arcano.titulo}</h1><p>Esta carta ficou sem indicados.</p></div>;
  return <MesaDasCartas arcano={arcano} indicados={indicados} cena={tipo} desde={desde} revelado={revelado} />;
}

/** O que está acontecendo, em palavras, na hora em que acontece. */
function Legenda({ efetiva: { cena, desde }, revelados }: { efetiva: CenaEfetiva; revelados: Record<string, Revelado> }) {
  const arcanoId = 'arcanoId' in cena ? cena.arcanoId : undefined;
  const arcano = useArcano(arcanoId);
  const { valor: indicados } = useIndicados(arcanoId);
  const inicios = useMemo(() => iniciosDe(indicados), [indicados]);
  const tempos = arcano ? temposDoArcano(arcano) : null;
  const revelado = cena.tipo === 'revelacao' ? revelados[cena.arcanoId] : undefined;
  const placar = useMemo(() => (revelado?.placar && indicados.length ? montarPlacar(indicados, revelado) : null), [revelado, indicados]);
  const marcos = cena.tipo === 'indicados' ? inicios : cena.tipo === 'revelacao' ? [NOME, ...(placar ? [temposDaContagem(placar).fim] : [])] : cena.tipo === 'arcano' && tempos ? [4.1, ...(tempos.piada ? [tempos.piada] : []), tempos.pergunta] : [];
  const k = useMarco(desde, marcos);
  let texto = '';
  if (cena.tipo === 'antessala') texto = 'Antessala. A cerimônia ainda não começou.';
  else if (cena.tipo === 'abertura') texto = 'A cortina abre. A cerimônia vai começar.';
  else if (cena.tipo === 'intervalo') texto = `Intervalo. ${cena.mensagem ?? 'Voltamos já.'}`;
  else if (cena.tipo === 'final') texto = 'As cartas vencedoras sobem ao dragão. Amanhece.';
  else if (arcano) {
    if (cena.tipo === 'arcano') texto = ['Uma carta sai do maço.', arcano.titulo, ...(arcano.subtitulo ? [arcano.subtitulo] : []), arcano.pergunta][k] ?? '';
    else if (cena.tipo === 'indicados') {
      const i = indicados[k - 1];
      texto = k === 0 ? `Indicados: ${arcano.titulo}` : i ? [i.nome, i.origem, i.detalhe].filter(Boolean).join('. ') : `Todos os indicados: ${juntar(indicados.map((x) => x.nome))}.`;
    } else if (cena.tipo === 'suspense') texto = `Suspense em ${arcano.titulo}. As cartas viraram para baixo e o eclipse avança.`;
    else {
      const nomes = indicados.filter((i) => revelados[arcano.id]?.vencedores[i.id]).map((i) => i.nome);
      texto = k === 0 ? 'A carta vai virar.' : k > 1 && placar ? `Placar. ${placar.linhas.map(emPalavras).join('. ')}.${placar.efeito ? ` ${FRASE_DO_EFEITO[placar.efeito]}.` : ''}`
        : nomes.length > 1 ? `Empate em ${arcano.titulo}: ${juntar(nomes)}.` : `${arcano.titulo}: quem leva é ${nomes[0] ?? ''}.`;
    }
  }
  return <p className="so-leitor" role="status" aria-live="polite">{texto}</p>;
}

function AquecerPalco() {
  const [arcano] = useArcanos();
  return arcano && <Aquecer arcano={arcano} />;
}

/** Baixa a gravura e as fotos desta categoria e da provável próxima, sem disputar com a cena atual. */
function Adiantar({ arcanoId, revelados }: { arcanoId?: string; revelados: Record<string, Revelado> }) {
  const arcanos = useArcanos();
  const proximo = useMemo(() => {
    // A ordem da noite só o mestre lê; a padrão acerta quase sempre, e errar só custa um download.
    const ordem = arcanos.map((a) => a.id);
    const i = arcanoId ? ordem.indexOf(arcanoId) : -1;
    return [...ordem.slice(i + 1), ...ordem.slice(0, i + 1)].find((id) => id !== arcanoId && !revelados[id]);
  }, [arcanos, arcanoId, revelados]);
  return <>{arcanoId && <AdiantarUm key={arcanoId} id={arcanoId} />}{proximo && <AdiantarUm key={proximo} id={proximo} tarde />}</>;
}
function AdiantarUm({ id, tarde }: { id: string; tarde?: boolean }) {
  const { valor } = useIndicados(id);
  useEffect(() => {
    const t = setTimeout(() => {
      const a = arteDe(id);
      if (!a) return;
      for (const largura of [480, 840]) {
        const img = new Image();
        img.sizes = `${largura / devicePixelRatio}px`;
        img.srcset = a.srcset('avif');
      }
    }, tarde ? 2500 : 0);
    return () => clearTimeout(t);
  }, [id, tarde]);
  return <>{valor.map((i) => i.midiaId && <AdiantarFoto key={i.midiaId} id={i.midiaId} />)}</>;
}
function AdiantarFoto({ id }: { id: string }) {
  const foto = useMidia(id);
  useEffect(() => {
    if (!foto) return;
    const img = new Image();
    img.src = foto;
    img.decode().catch(() => {});
  }, [foto]);
  return null;
}
