import { Carta, ORDINAL } from '@/carta';
import { antesDaVotacao } from '@/nucleo/agenda';
import { useConfig, useIndicados, useMeusVotos, useMidia, votoInteiro } from '@/nucleo/dados';
import { DEFINIDOS, jaDefinida } from '@/nucleo/regras';
import { useSessao } from '@/nucleo/sessao';
import type { Arcano, Fase, Revelado } from '@/nucleo/tipos';
import { avisoDaMesa, conferirRascunho, lerRascunho, podar, proximoVazio, vazio } from '../votacao/escolhas';

interface Props {
  arcano: Arcano;
  revelado?: Revelado;
  largura: string;
  prioridade?: boolean;
}

/** A carta do arcano. Depois da revelação, a de quem venceu. */
export function CartaDaEstrela({ revelado, ...resto }: Props) {
  const { fase } = useConfig();
  if (revelado) return <CartaVencedora {...resto} revelado={revelado} />;
  const carta = <Carta {...resto} sizes="240px" rotulo="" />;
  return fase === 'votacao' || fase === 'apuracao' ? <ComLacres arcanoId={resto.arcano.id} largura={resto.largura}>{carta}</ComLacres> : carta;
}

/** O que escolhi nesta estrela: o voto gravado, ou a escolha que ficou sem lacre nesta aba. */
export function useMinhaEscolha(arcanoId: string, fase: Fase) {
  const jogadorId = useSessao((s) => s.jogadorId);
  const { valor: mesa, carregando } = useIndicados(fase === 'votacao' || fase === 'apuracao' ? arcanoId : undefined);
  const voto = useMeusVotos().valor[arcanoId];
  const solto = fase === 'votacao' && !carregando ? conferirRascunho(lerRascunho(jogadorId, arcanoId), voto, mesa) : null;
  const escolhas = podar(solto ?? voto, mesa);
  const falta = proximoVazio(escolhas, Math.min(2, mesa.length));
  return {
    itens: (['primeira', 'segunda'] as const).flatMap((e) => {
      const nome = mesa.find((i) => i.id === escolhas[e])?.nome;
      return nome ? [{ escolha: e, nome }] : [];
    }),
    selada: !solto && votoInteiro(voto, mesa),
    /** Para dizer numa linha o que falta. Vazio quando não há nada escolhido. */
    recado: vazio(escolhas) && !avisoDaMesa(voto, mesa) ? null : solto ? (falta ? `Falta a ${ORDINAL[falta]} escolha` : 'Falta selar') : falta && fase === 'votacao' ? `Falta a ${ORDINAL[falta]} escolha` : null,
    prontaParaSelar: !!solto && !falta,
  };
}

function ComLacres({ arcanoId, largura, children }: { arcanoId: string; largura: string; children: React.ReactNode }) {
  const { fase } = useConfig();
  const { itens, selada } = useMinhaEscolha(arcanoId, fase);
  return (
    <span className="abobada-lacrada" style={{ width: largura }}>
      {children}
      {selada && itens.map(({ escolha }) => <i key={escolha} data-escolha={escolha} aria-hidden="true">{ORDINAL[escolha]}</i>)}
    </span>
  );
}

function CartaVencedora({ arcano, revelado, largura }: Props & { revelado: Revelado }) {
  const vence = useIndicados(arcano.id).valor.find((i) => revelado.vencedores[i.id]);
  const imagem = useMidia(vence?.midiaId);
  return <Carta arcano={arcano} largura={largura} rotulo="" vencedora indicado={vence && { nome: vence.nome, origem: vence.origem, imagem }} />;
}

/** Quem venceu, por extenso. Só montar depois da revelação: antes, o banco nega a leitura. */
export function NomesVencedores({ arcanoId, revelado }: { arcanoId: string; revelado: Revelado }) {
  const nomes = useIndicados(arcanoId).valor.filter((i) => revelado.vencedores[i.id]).map((i) => i.nome);
  return <>{nomes.length ? new Intl.ListFormat('pt-BR').format(nomes) : 'Revelado'}</>;
}

/** Uma linha sobre o que a pessoa já fez nesta estrela. Também vai no nome lido em voz alta. */
export function estadoDaEstrela(arcano: Arcano, fase: Fase, quantas: number, revelado: boolean): string {
  if (jaDefinida(arcano) && antesDaVotacao(fase)) return fase === 'vespera' ? 'Abre com a votação' : DEFINIDOS[arcano.alvo].concorrem;
  switch (fase) {
    case 'vespera': return 'Abre com as indicações';
    case 'montagem':
    case 'indicacoes': return quantas === 0 ? (fase === 'montagem' ? 'Sem indicação sua' : 'Nada seu aqui por enquanto') : quantas === 1 ? 'Uma indicação sua' : `${quantas} indicações suas`;
    case 'votacao': return quantas ? 'Voto selado' : 'Falta o seu voto';
    case 'apuracao': return quantas ? 'Voto selado' : 'Sem voto seu';
    case 'cerimonia': return revelado ? 'Já revelada' : 'Ainda em segredo';
    case 'encerrado': return revelado ? 'Revelada' : 'Sem vencedor revelado';
  }
}
