import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gravar, ler } from '@/casca/guardado';
import { ARCANOS } from '@/dados/arcanos';
import { armazem } from '@/nucleo/armazem';
import { C } from '@/nucleo/caminhos';
import { useArcanos, useTodosIndicados } from '@/nucleo/dados';
import type { Arcano, Cena, Indicado, Revelado } from '@/nucleo/tipos';
import { useNo } from '@/nucleo/useNo';
import { montarPlacar, temposDaContagem } from '@/salas/cerimonia/placar';
import { CONTAGEM, iniciosDe, NOME } from '@/salas/cerimonia/poses';
import { avisar, dispensarAviso } from '@/ui';
import { type Guardado, lerRoteiro, montar, ordenar, type PassoDaNoite, type Roteiro, ROTEIRO_VAZIO } from './roteiro';

const CHAVE = 'rpga:roteiro';
/** `edicoes/2027/oraculo/roteiro`: só o mestre lê e escreve. Vai em JSON porque o banco não guarda vetores. */
const CAMINHO = C.leitura('roteiro');

export interface Direcao {
  arcanos: Record<string, Arcano>;
  indicados: Record<string, Indicado[]>;
  roteiro: Roteiro;
  ordem: string[];
  /** Ativos sem nenhum indicado: ficam fora da noite. */
  vazios: string[];
  passos: PassoDaNoite[];
  mudar: (f: (r: Roteiro) => Roteiro) => void;
  /** Ainda não se sabe o que o banco guarda. */
  carregando: boolean;
}

/** As que o mestre pôs na noite e ainda não viraram. */
export const porRevelar = (d: Direcao, revelados: Record<string, unknown>) => d.ordem.filter((id) => !d.vazios.includes(id) && !d.roteiro.pulados.includes(id) && !revelados[id]);

/**
 * O roteiro mora no banco, para o mestre montar num aparelho e conduzir em outro. A cópia deste navegador
 * mostra a mudança na hora e segura o que ainda não chegou lá: entre as duas, vale a mais nova.
 */
function useRoteiroGuardado(): [Roteiro, Direcao['mudar'], boolean] {
  const { valor, carregando, erro } = useNo<{ json: string; em: number }>(CAMINHO);
  const doBanco = useMemo(() => (valor ? lerRoteiro(valor.json, valor.em) : null), [valor]);
  const [daqui, setDaqui] = useState<Guardado | null>(() => lerRoteiro(ler(CHAVE)));
  const atual = daqui && !(doBanco && doBanco.em >= daqui.em) ? daqui : (doBanco ?? VAZIO);
  const ultimo = useRef(atual);
  ultimo.current = atual;
  const mudar = useCallback((f: (r: Roteiro) => Roteiro) => {
    const novo = { ...f(ultimo.current), em: Math.max(armazem().agora(), ultimo.current.em + 1) };
    ultimo.current = novo;
    gravar(CHAVE, JSON.stringify(novo));
    setDaqui(novo);
  }, []);
  const falta = !carregando && !erro && atual === daqui ? daqui : null;
  const aviso = useRef(0);
  const enviar = useCallback(async () => {
    // Sempre o mais novo que se conhece: reenviar o da falha apagaria o que outro aparelho já mudou.
    const { em, ...roteiro } = ultimo.current;
    try {
      await armazem().gravar({ [CAMINHO]: { json: JSON.stringify(roteiro), em } }).catch((e: { resposta?: Promise<void> }) => {
        if (!e.resposta) throw e;
        aviso.current = avisar({ tipo: 'info', chave: 'roteiro', duracao: 0, texto: 'O roteiro está a caminho do banco. Deixe esta página aberta até a conexão voltar.' });
        return e.resposta;
      });
      dispensarAviso(aviso.current);
    } catch (e) {
      console.error(e);
      // Uma mudança mais nova já leva tudo.
      if (ultimo.current.em === em) aviso.current = avisar({ tipo: 'erro', chave: 'roteiro', duracao: 0, texto: 'O roteiro ainda não foi guardado no banco. Por enquanto, ele só vale neste navegador.', acao: { rotulo: 'Tentar de novo', aoTocar: () => void enviar() } });
    }
  }, []);
  /** O SDK mostra a gravação antes da resposta e desfaz na recusa: sem isto, cada recusa pediria outro envio. */
  const enviado = useRef(-1);
  useEffect(() => {
    if (!falta || enviado.current === falta.em) return;
    enviado.current = falta.em;
    void enviar();
  }, [falta, enviar]);
  // Outro aparelho guardou um roteiro mais novo: a falha deste já não importa.
  const superado = !!doBanco && !!daqui && doBanco.em > daqui.em;
  useEffect(() => {
    if (superado) dispensarAviso(aviso.current);
  }, [superado]);
  return [atual, mudar, carregando];
}
const VAZIO: Guardado = { ...ROTEIRO_VAZIO, em: 0 };

export function useRoteiroDaNoite(): Direcao {
  const lista = useArcanos();
  const indicados = useTodosIndicados();
  const [guardado, mudar, carregando] = useRoteiroGuardado();
  return useMemo(() => {
    const ordem = ordenar(guardado.ordem, lista.map((a) => a.id), ARCANOS.map((a) => a.id));
    const vazios = ordem.filter((id) => !indicados[id]?.length);
    return { arcanos: Object.fromEntries(lista.map((a) => [a.id, a])), indicados, roteiro: guardado, ordem, vazios, passos: montar(ordem, guardado, vazios), mudar, carregando };
  }, [lista, indicados, guardado, mudar, carregando]);
}

export function nomeDaCena(cena: Cena, arcanos: Record<string, Arcano>): { parte: string; titulo?: string } {
  switch (cena.tipo) {
    case 'antessala': return { parte: 'Antessala' };
    case 'abertura': return { parte: 'Abertura' };
    case 'intervalo': return { parte: 'Intervalo' };
    case 'final': return { parte: 'Final' };
    default: return { parte: { arcano: 'A carta', indicados: 'Indicados', suspense: 'Suspense', revelacao: 'Revelação' }[cena.tipo], titulo: arcanos[cena.arcanoId]?.titulo };
  }
}

/** Segundos até as cartas embaralharem e a roda girar. Revelar antes disso queima o suspense. */
export const SUSPENSE_CHEIO = 7;

/** O que está acontecendo na tela deles agora, e se já dá para seguir. */
export function andamento(cena: Cena, t: number, indicados: Indicado[], revelado?: Revelado): { texto: string; pronto: boolean } {
  const ate = (s: number, durante: string, depois: string) => (t < s ? { texto: durante, pronto: false } : { texto: depois, pronto: true });
  switch (cena.tipo) {
    case 'antessala': return { texto: 'Cortina fechada. Os sigilos acendem conforme cada um chega.', pronto: true };
    case 'abertura': return ate(13, 'A cortina abriu, o título está se formando.', 'O título está na tela. Dê as boas-vindas.');
    case 'arcano': return ate(8, 'A carta está virando.', 'Categoria e pergunta na tela. Comente à vontade.');
    case 'indicados': {
      const ini = iniciosDe(indicados);
      const i = ini.filter((x) => x <= t).length;
      return i <= indicados.length ? { texto: `Apresentando ${Math.max(1, i)} de ${indicados.length}: ${indicados[Math.max(0, i - 1)]?.nome ?? ''}.`, pronto: false } : { texto: 'Todos na mesa. Comente à vontade.', pronto: true };
    }
    case 'suspense': return ate(SUSPENSE_CHEIO, 'As cartas viraram e estão embaralhando.', 'O eclipse segura o tempo que você quiser.');
    case 'revelacao': {
      if (t < NOME + 2) return { texto: 'Revelando.', pronto: false };
      if (!revelado?.placar) return { texto: 'O nome está na tela. Deixe a festa acontecer.', pronto: true };
      if (t < CONTAGEM) return { texto: 'O nome está na tela. O placar vem a seguir.', pronto: false };
      return ate(temposDaContagem(montarPlacar(indicados, revelado)).fim, 'Contando as escolhas, primeiras e depois segundas.', 'O placar está completo. Deixe a festa acontecer.');
    }
    case 'intervalo': return { texto: 'A mensagem fica até você seguir.', pronto: true };
    case 'final': return { texto: 'As vencedoras sobem ao dragão, amanhece e os créditos ficam.', pronto: t > 24 };
  }
}

export function useTique(ms = 500) {
  const [, bater] = useState(0);
  useEffect(() => {
    const t = setInterval(() => bater((n) => n + 1), ms);
    return () => clearInterval(t);
  }, [ms]);
  return armazem().agora();
}

