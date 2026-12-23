import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';
import { ORDINAL } from '@/carta';
import { Vigilia } from '@/casca/Vigilia';
import { useJogadores, usePresentes } from '@/nucleo/dados';
import { DEFINIDOS, jaDefinida } from '@/nucleo/regras';
import type { Arcano, Config, Revelado } from '@/nucleo/tipos';
import { Botao, BotaoIcone, Sigilo, useMovimentoReduzido } from '@/ui';
import { CartaDaEstrela, estadoDaEstrela, NomesVencedores, useMinhaEscolha } from './CartaDaEstrela';

export interface Fala {
  titulo: string;
  texto?: ReactNode;
  /** O relógio até a próxima hora. */
  espera?: ReactNode;
  acoes?: ReactNode;
  grande?: boolean;
}

const plural = (n: number, um: string, varios: string) => (n === 1 ? `Uma ${um}` : `${n} ${varios}`);

export interface DadosDaFala {
  config: Config;
  arcanos: Arcano[];
  mestreSemCarta: boolean;
  /** Total de indicações minhas, em categorias no jogo. */
  total: number;
  acesas: number;
  /** Estrelas que ainda esperam por mim. Na votação, categoria sem cartas não entra. */
  faltam: number;
  proxima: Arcano | null;
  ultima: Arcano | null;
  revelados: Record<string, Revelado>;
  /** Indicações escritas neste aparelho que não chegaram a sair. */
  presas: number;
  aoAnotar: () => void;
  irPara: (id: string) => void;
  navegar: (para: string) => void;
}

/** O que o céu diz em cada fase. Uma frase e uma ação. */
export function falaDaFase(d: DadosDaFala): Fala {
  const { config: { fase }, arcanos, acesas, faltam, total, proxima, ultima, navegar } = d;
  const n = arcanos.length;
  const espera = <Vigilia />;
  if (d.mestreSemCarta && fase !== 'cerimonia' && fase !== 'encerrado')
    return {
      titulo: 'Este é o céu dos jogadores',
      texto: 'Você entrou como mestre, sem carta própria. Para indicar ou votar, abra um convite nesta mesma conta.',
      espera,
      acoes: <Botao variante="principal" tamanho="g" icone="coroa" onClick={() => navegar('/mestre')}>Abrir a mesa do mestre</Botao>,
    };
  switch (fase) {
    case 'vespera':
      return {
        titulo: 'A noite ainda não caiu',
        texto: `Enquanto isso, conheça as ${n} cartas: cada estrela é uma categoria.`,
        espera,
      };
    case 'indicacoes':
      return {
        titulo: total ? `Você já anotou ${total === 1 ? 'uma indicação' : `${total} indicações`}` : 'O que a mesa viveu este ano?',
        texto: !total ? 'Escolha uma estrela ou anote o primeiro momento que vier à cabeça.'
          : acesas === n ? 'O dragão está inteiro no céu, e ainda cabe mais história. Aconteceu algo desde a última sessão?'
          : 'Aconteceu algo desde a última sessão?',
        espera,
        acoes: (
          <>
            <Botao variante="principal" tamanho="g" icone="editar" onClick={d.aoAnotar}>Anotar uma indicação</Botao>
            <Botao tamanho="g" onClick={() => navegar('/caderno')}>Abrir meu caderno</Botao>
          </>
        ),
      };
    case 'montagem':
      return {
        titulo: 'As indicações fecharam',
        texto: d.presas ? `${plural(d.presas, 'indicação ficou', 'indicações ficaram')} pela metade neste aparelho e não ${d.presas === 1 ? 'foi enviada' : 'foram enviadas'}. No caderno dá para copiar e mandar ao mestre.`
          : total ? `Você deixou ${total === 1 ? 'uma indicação' : `${total} indicações`}. Agora o mestre junta tudo e monta a mesa de votação.` : 'O mestre está juntando tudo para montar a mesa de votação.',
        espera,
        acoes: (total > 0 || d.presas > 0) && <Botao tamanho="g" onClick={() => navegar('/caderno')}>{d.presas ? 'Abrir meu caderno' : 'Reler meu caderno'}</Botao>,
      };
    case 'votacao': {
      if (!faltam && !acesas) return { titulo: 'As cartas estão chegando', texto: 'O mestre ainda está arrumando a mesa. Os indicados aparecem aqui na hora.', espera };
      if (!faltam)
        return {
          titulo: 'Todos os seus votos estão selados', texto: 'Dá para trocar qualquer um até a votação fechar. É só tocar na estrela.', espera,
          acoes: ultima && <Botao tamanho="g" onClick={() => d.irPara(ultima.id)}>Rever {ultima.titulo}</Botao>,
        };
      return {
        titulo: acesas ? `${faltam === 1 ? 'Falta uma estrela' : `Faltam ${faltam} estrelas`}` : 'As cartas estão na mesa',
        texto: acesas ? <><Contas feitas={acesas} total={acesas + faltam} />{proxima && <span>A próxima é {proxima.titulo}.</span>}</> : 'Em cada estrela, leia as cartas, escolha a 1ª e a 2ª e sele o voto.',
        espera,
        acoes: proxima && <Botao variante="principal" tamanho="g" onClick={() => d.irPara(proxima.id)}>{acesas ? 'Continuar' : `Começar por ${proxima.titulo}`}</Botao>,
      };
    }
    case 'apuracao':
      return {
        titulo: 'Os votos estão selados',
        texto: acesas ? 'Quando o céu clarear, é a cerimônia.' : 'A cerimônia vem a seguir.',
        espera,
      };
    case 'cerimonia':
      return {
        grande: true,
        titulo: 'A cerimônia está aberta',
        texto: <Presentes />,
        espera: <Vigilia forma="linha" />,
        acoes: <Botao variante="principal" tamanho="g" icone="jogar" onClick={() => navegar('/cerimonia')}>Assistir à cerimônia</Botao>,
      };
    case 'encerrado': {
      const r = arcanos.filter((a) => d.revelados[a.id]).length;
      return {
        titulo: 'Amanheceu',
        texto: r ? `${plural(r, 'carta foi revelada', 'cartas foram reveladas')}. Os vencedores esperam no salão.` : 'Os vencedores esperam no salão.',
        acoes: <Botao variante="principal" tamanho="g" onClick={() => navegar('/salao')}>Visitar o salão</Botao>,
      };
    }
  }
}

/** Progresso em estrelas, nunca em barra. */
function Contas({ feitas, total }: { feitas: number; total: number }) {
  return (
    <span className="abobada-contas" style={{ '--n': total } as React.CSSProperties} role="img" aria-label={`${feitas} de ${total} votos selados`}>
      {Array.from({ length: total }, (_, i) => <i key={i} data-feita={i < feitas || undefined} />)}
    </span>
  );
}

function Presentes() {
  const ids = usePresentes();
  const gente = useJogadores().filter((j) => ids.includes(j.id));
  if (!gente.length) return <>Todos veem a mesma cena, ao mesmo tempo. Seja a primeira pessoa a chegar.</>;
  return (
    <span className="abobada-presentes">
      <span>{gente.slice(0, 7).map((j) => <Sigilo key={j.id} indice={j.sigilo} tamanho="2.125rem" rotulo={j.nome} />)}</span>
      {gente.length === 1 ? `${gente[0]!.nome.split(' ')[0]} já chegou.` : `${gente.length} pessoas já chegaram.`}
    </span>
  );
}

const ENTRAR: Partial<Record<Config['fase'], (n: number) => string>> = {
  indicacoes: (n) => (n ? 'Abrir e somar outra' : 'Indicar aqui'),
  votacao: (n) => (n ? 'Rever o voto' : 'Ver os indicados'),
};

export interface EscolhidaProps {
  arcano: Arcano;
  config: Config;
  quantas: number;
  revelado?: Revelado;
  aoEntrar: () => void;
  aoFechar: () => void;
  aoAndar: (passo: 1 | -1) => void;
}

/** Uma estrela de perto: a carta, o que ela premia e a porta. */
function Escolhida({ arcano, config: { fase }, quantas, revelado, aoEntrar, aoFechar, aoAndar }: EscolhidaProps) {
  const entrar = fase === 'indicacoes' && jaDefinida(arcano) ? () => `Ver ${DEFINIDOS[arcano.alvo].os}` : ENTRAR[fase];
  const { itens, recado, prontaParaSelar } = useMinhaEscolha(arcano.id, fase);
  return (
    <div className="abobada-escolhida">
      <CartaDaEstrela arcano={arcano} revelado={revelado} largura="var(--carta-escolhida)" prioridade />
      <div className="abobada-escolhida-texto">
        <h2>{arcano.titulo}</h2>
        <p>{revelado ? <NomesVencedores arcanoId={arcano.id} revelado={revelado} /> : fase === 'votacao' || fase === 'apuracao' ? arcano.pergunta : arcano.convite}</p>
        {!!itens.length && <ul className="abobada-escolhas" aria-label="As suas escolhas">{itens.map((i) => <li key={i.escolha} data-escolha={i.escolha}><b>{ORDINAL[i.escolha]}</b>{i.nome}</li>)}</ul>}
        {!revelado && fase !== 'vespera' && (recado || !itens.length || quantas > 0) && <p className="abobada-estado" data-feito={(quantas > 0 && !recado) || undefined} data-falta={recado ? '' : undefined}>{recado ?? estadoDaEstrela(arcano, fase, quantas, false)}</p>}
      </div>
      <div className="abobada-escolhida-acoes">
        <BotaoIcone icone="esquerda" rotulo="Estrela anterior" dica="nenhuma" onClick={() => aoAndar(-1)} />
        {entrar ? <Botao variante="principal" onClick={aoEntrar}>{prontaParaSelar ? 'Abrir e selar' : entrar(quantas)}</Botao>
          : fase === 'encerrado' && revelado ? <Botao variante="principal" onClick={aoEntrar}>Ver no salão</Botao> : <span />}
        <BotaoIcone icone="direita" rotulo="Próxima estrela" dica="nenhuma" onClick={() => aoAndar(1)} />
      </div>
      <BotaoIcone className="abobada-fechar" icone="fechar" rotulo="Fechar a carta" dica="nenhuma" onClick={aoFechar} />
    </div>
  );
}

export function Painel({ fala, escolhida, caixa }: { fala: Fala; escolhida: EscolhidaProps | null; caixa: React.Ref<HTMLElement> }) {
  const reduzido = useMovimentoReduzido();
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);
  const entrada = reduzido ? { opacity: 0 } : { opacity: 0, y: 22 };
  return (
    <section ref={caixa} className="abobada-painel" data-obstaculo="" data-sem-arrasto="" data-grande={(!escolhida && fala.grande) || undefined} data-escolhida={escolhida ? '' : undefined} aria-label={escolhida ? 'Estrela escolhida' : 'Agora'}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={escolhida ? 'estrela' : 'fala'} initial={montado ? entrada : false} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ type: 'spring', stiffness: 300, damping: 28 }}>
          {escolhida ? <Escolhida {...escolhida} /> : (
            <div className="abobada-fala">
              <h1>{fala.titulo}</h1>
              {fala.texto && <p>{fala.texto}</p>}
              {fala.espera}
              {fala.acoes && <div className="abobada-acoes">{fala.acoes}</div>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
