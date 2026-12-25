/** Kit de interface. Ver LEIAME.md nesta pasta. */
import './ui.css';

export { Abas, type Aba, type AbasProps } from './Abas';
export { avisar, Avisos, confirmar, dispensarAviso, mudarAviso, type Aviso, type PedidoDeConfirmacao } from './Avisos';
export { Botao, BotaoIcone, type BotaoIconeProps, type BotaoProps } from './Botao';
export { BuscaElenco, semAcento, type BuscaElencoProps, type EscolhaElenco } from './BuscaElenco';
export {
  AreaTexto, Campo, Interruptor, Selecao,
  type AreaTextoProps, type CampoProps, type InterruptorProps, type OpcaoSelecao, type SelecaoProps,
} from './Campo';
export { Carregando, type CarregandoProps } from './Carregando';
export { Contagem, type ContagemProps } from './Contagem';
export { Folha, useFolhaAberta, type FolhaProps } from './Folha';
export { Icone, NOMES_DE_ICONE, type IconeProps, type NomeIcone } from './Icone';
export {
  CAMINHO_REACAO, COR_REACAO, NOME_REACAO, NOMES_DE_SIGILO, Sigilo, SigiloReacao, TOTAL_DE_SIGILOS,
  type SigiloProps, type SigiloReacaoProps,
} from './Sigilo';
export { useMovimentoReduzido } from './useMovimentoReduzido';
export { useTelaAcesa } from './useTelaAcesa';
export { aparelhoPedeMenos, definirMovimento, escolhaDeMovimento, movimentoReduzido, type Movimento } from './movimento';
