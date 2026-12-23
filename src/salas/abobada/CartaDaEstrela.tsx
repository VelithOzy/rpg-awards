import { Carta } from '@/carta';
import { useIndicados, useMidia } from '@/nucleo/dados';
import type { Arcano, Fase, Revelado } from '@/nucleo/tipos';

interface Props {
  arcano: Arcano;
  revelado?: Revelado;
  largura: string;
  prioridade?: boolean;
}

/** A carta do arcano. Depois da revelação, a de quem venceu. */
export function CartaDaEstrela({ revelado, ...resto }: Props) {
  return revelado ? <CartaVencedora {...resto} revelado={revelado} /> : <Carta {...resto} sizes="240px" rotulo="" />;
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
export function estadoDaEstrela(fase: Fase, quantas: number, revelado: boolean): string {
  switch (fase) {
    case 'vespera': return 'Abre com as indicações';
    case 'indicacoes': return quantas === 0 ? 'Nada seu aqui por enquanto' : quantas === 1 ? 'Uma indicação sua' : `${quantas} indicações suas`;
    case 'votacao': return quantas ? 'Voto selado' : 'Falta o seu voto';
    case 'apuracao': return quantas ? 'Voto selado' : 'Sem voto seu';
    case 'cerimonia': return revelado ? 'Já revelada' : 'Ainda em segredo';
    case 'encerrado': return revelado ? 'Revelada' : 'Sem vencedor revelado';
  }
}
