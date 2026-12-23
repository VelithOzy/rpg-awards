import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useEffect, useState } from 'react';
import { ORDINAL } from '@/carta';
import { agora, dataLonga, estadoDoPrazo } from '@/casca/prazo';
import { useJogadores, usePresentes } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import type { Arcano, Config, Revelado } from '@/nucleo/tipos';
import { Botao, BotaoIcone, Contagem, Icone, Sigilo, useMovimentoReduzido } from '@/ui';
import { CartaDaEstrela, estadoDaEstrela, NomesVencedores, useMinhaEscolha } from './CartaDaEstrela';

export interface Fala {
  titulo: string;
  texto?: ReactNode;
  prazo?: ReactNode;
  acoes?: ReactNode;
  grande?: boolean;
}

/** Prazo com calma: data enquanto está longe, contagem só nos últimos três dias. */
export function Prazo({ ate, longe, perto, vencido }: { ate?: number; longe: (data: string) => string; perto: string; vencido: string }) {
  const [, rever] = useState(0);
  const e = estadoDoPrazo(ate);
  if (e.tipo === 'sem') return null;
  return (
    <span className="abobada-prazo">
      <Icone nome="relogio" />
      {e.tipo === 'calmo' ? longe(e.data) : e.tipo === 'vencido' ? vencido
        : <Contagem forma="linha" ate={e.ate} agora={agora} rotulo={perto} textoFim={vencido} aoAcabar={() => rever((n) => n + 1)} />}
    </span>
  );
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
  aoAnotar: () => void;
  irPara: (id: string) => void;
  navegar: (para: string) => void;
}

/** O que o céu diz em cada fase. Uma frase e uma ação. */
export function falaDaFase(d: DadosDaFala): Fala {
  const { config: { fase, prazos }, arcanos, acesas, faltam, total, proxima, ultima, navegar } = d;
  const n = arcanos.length;
  if (d.mestreSemCarta && fase !== 'cerimonia' && fase !== 'encerrado')
    return {
      titulo: 'Este é o céu dos jogadores',
      texto: 'Você entrou como mestre, sem carta própria. Para indicar ou votar, abra um convite nesta mesma conta.',
      acoes: <Botao variante="principal" tamanho="g" icone="coroa" onClick={() => navegar('/mestre')}>Abrir a mesa do mestre</Botao>,
    };
  switch (fase) {
    case 'vespera':
      return {
        titulo: 'A noite ainda não caiu',
        texto: `As indicações abrem em breve. Enquanto isso, conheça as ${n} cartas: cada estrela é uma categoria.`,
        prazo: prazos?.indicacoes && prazos.indicacoes > agora() ? <span className="abobada-prazo"><Icone nome="relogio" />Depois de abrir, ficam abertas até {dataLonga(prazos.indicacoes)}</span> : undefined,
      };
    case 'indicacoes':
      return {
        titulo: total ? `Você já anotou ${total === 1 ? 'uma indicação' : `${total} indicações`}` : 'O que a mesa viveu este ano?',
        texto: !total ? 'Escolha uma estrela ou anote o primeiro momento que vier à cabeça.'
          : acesas === n ? 'O dragão está inteiro no céu, e ainda cabe mais história. Aconteceu algo desde a última sessão?'
          : 'Aconteceu algo desde a última sessão?',
        prazo: <Prazo ate={prazos?.indicacoes} longe={(x) => `Abertas até ${x}`} perto="Fecham em" vencido="Fecha a qualquer momento" />,
        acoes: (
          <>
            <Botao variante="principal" tamanho="g" icone="editar" onClick={d.aoAnotar}>Anotar uma indicação</Botao>
            <Botao tamanho="g" onClick={() => navegar('/caderno')}>Abrir meu caderno</Botao>
          </>
        ),
      };
    case 'votacao': {
      const prazo = <Prazo ate={prazos?.votacao} longe={(x) => `Votação aberta até ${x}`} perto="A votação fecha em" vencido="Fecha a qualquer momento" />;
      if (!faltam && !acesas) return { titulo: 'As cartas estão chegando', texto: 'O mestre ainda está arrumando a mesa. Os indicados aparecem aqui na hora.', prazo };
      if (!faltam)
        return {
          titulo: 'Todos os seus votos estão selados', texto: 'Dá para trocar qualquer um até a votação fechar. É só tocar na estrela.', prazo,
          acoes: ultima && <Botao tamanho="g" onClick={() => d.irPara(ultima.id)}>Rever {ultima.titulo}</Botao>,
        };
      return {
        titulo: acesas ? `${faltam === 1 ? 'Falta uma estrela' : `Faltam ${faltam} estrelas`}` : 'As cartas estão na mesa',
        texto: acesas ? <><Contas feitas={acesas} total={acesas + faltam} />{proxima && <span>A próxima é {proxima.titulo}.</span>}</> : 'Em cada estrela, leia as cartas, escolha a 1ª e a 2ª e sele o voto.',
        prazo,
        acoes: proxima && <Botao variante="principal" tamanho="g" onClick={() => d.irPara(proxima.id)}>{acesas ? 'Continuar' : `Começar por ${proxima.titulo}`}</Botao>,
      };
    }
    case 'apuracao':
      return {
        titulo: 'Os votos estão selados',
        texto: acesas ? 'O mestre está contando. Quando o céu clarear, é a cerimônia.' : 'O mestre está contando. A cerimônia vem a seguir.',
        prazo: prazos?.cerimonia ? <Prazo ate={prazos.cerimonia} longe={(x) => `Cerimônia em ${x}`} perto="A cerimônia começa em" vencido="A cerimônia começa a qualquer momento" /> : undefined,
      };
    case 'cerimonia':
      return {
        grande: true,
        titulo: 'A cerimônia está aberta',
        texto: <Presentes />,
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
  const entrar = fase === 'indicacoes' && jaDefinida(arcano) ? () => 'Ver as campanhas' : ENTRAR[fase];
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
              {fala.prazo}
              {fala.acoes && <div className="abobada-acoes">{fala.acoes}</div>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
