/** Só em desenvolvimento: http://localhost:5173/vitrine.html#secao?hora=dia */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Carta, EmbaralharMaco, LequeDeCartas, SegurarParaSelar } from '@/carta';
import { ARCANOS, ARCANO_POR_ID } from '@/dados/arcanos';
import type { Hora, ItemElenco, TipoReacao } from '@/nucleo/tipos';
import {
  Abas, AreaTexto, avisar, Avisos, Botao, BotaoIcone, BuscaElenco, Campo, Carregando, confirmar, Contagem, type EscolhaElenco, Folha,
  Icone, Interruptor, NOMES_DE_ICONE, NOMES_DE_SIGILO, Selecao, Sigilo, SigiloReacao, useMovimentoReduzido,
} from '.';

const HORAS: Hora[] = ['vespera', 'crepusculo', 'noite', 'meianoite', 'lobo', 'aurora', 'dia'];
const SECOES = ['arcanos', 'tamanhos', 'indicados', 'estados', 'leque', 'cerimonia', 'maco', 'selar', 'kit', 'simbolos', 'horas'] as const;

/** Retrato de mentira para testar foto enviada. */
function retrato(): string {
  const c = document.createElement('canvas');
  [c.width, c.height] = [420, 560];
  const g = c.getContext('2d')!;
  const f = g.createLinearGradient(0, 0, 0, 560);
  f.addColorStop(0, '#f7b267'); f.addColorStop(0.6, '#a24b7a'); f.addColorStop(1, '#22304f');
  g.fillStyle = f; g.fillRect(0, 0, 420, 560);
  g.fillStyle = '#ffeccc'; g.beginPath(); g.arc(300, 130, 70, 0, 7); g.fill();
  g.fillStyle = '#1a1226'; g.beginPath(); g.moveTo(60, 560); g.quadraticCurveTo(90, 330, 170, 310); g.quadraticCurveTo(120, 180, 210, 130); g.quadraticCurveTo(300, 180, 250, 310); g.quadraticCurveTo(340, 330, 370, 560); g.fill();
  g.fillStyle = '#e3b48f'; g.beginPath(); g.ellipse(210, 220, 38, 52, 0, 0, 7); g.fill();
  return c.toDataURL('image/jpeg', 0.8);
}
const FOTO = retrato();
const NOMES = [
  { nome: 'Lia', origem: 'Coroa de Sal' }, { nome: 'Brandão, o Alquimista', origem: 'As Minas de Vidro', imagem: FOTO }, { nome: 'A ponte de queijo', origem: 'Coroa de Sal' },
  { nome: 'O dia em que o bardo convenceu o dragão a pagar aluguel do próprio covil no fim', origem: 'Contos da Estalagem Torta' }, { nome: 'Seu Osvaldo', origem: 'As Minas de Vidro', imagem: FOTO },
  { nome: 'Fingir que éramos a guarda real', origem: 'Coroa de Sal' }, { nome: 'Mirela Quebra-Marés', origem: 'Maré Alta' }, { nome: 'Tudo ou nada no 20', origem: 'Maré Alta' },
].map((x, i) => ({ ...x, id: `i${i}` }));

const ELENCO: ItemElenco[] = [
  { id: 'c1', tipo: 'campanha', nome: 'Coroa de Sal', detalhe: 'Fantasia náutica' }, { id: 'c2', tipo: 'campanha', nome: 'As Minas de Vidro', detalhe: 'Terror' },
  { id: 'p1', tipo: 'personagem', nome: 'Mirela Quebra-Marés', detalhe: 'Barda', jogador: 'Ana', campanhaId: 'c1' }, { id: 'p2', tipo: 'personagem', nome: 'Íris de Avelã', detalhe: 'Ladina', jogador: 'Caio', campanhaId: 'c1' },
  { id: 'p3', tipo: 'personagem', nome: 'Tomé', detalhe: 'Guerreiro', jogador: 'Duda', campanhaId: 'c2' }, { id: 'n1', tipo: 'npc', nome: 'Seu Osvaldo', detalhe: 'Dono da estalagem', campanhaId: 'c2' },
  { id: 'n2', tipo: 'npc', nome: 'Rainha Ondina', detalhe: 'Vilã', campanhaId: 'c1' }, { id: 'j1', tipo: 'jogador', nome: 'Ana' }, { id: 'j2', tipo: 'jogador', nome: 'Caio' },
];

const fila: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '1.5rem', alignItems: 'flex-start' };

function Vitrine() {
  const ler = () => {
    const [secao = '', q = ''] = location.hash.slice(1).split('?');
    return { secao: secao || 'arcanos', q: new URLSearchParams(q) };
  };
  const [onde, setOnde] = useState(ler);
  useEffect(() => {
    const o = () => setOnde(ler());
    addEventListener('hashchange', o);
    return () => removeEventListener('hashchange', o);
  }, []);
  const hora = onde.q.get('hora') ?? 'meianoite';
  useEffect(() => void (document.documentElement.dataset.hora = hora), [hora]);
  const S = { arcanos: Arcanos, tamanhos: Tamanhos, indicados: Indicados, estados: Estados, leque: Leque, cerimonia: Cerimonia, maco: Maco, selar: Selar, kit: Kit, simbolos: Simbolos, horas: Horas }[onde.secao as (typeof SECOES)[number]] ?? Arcanos;
  return (
    <main style={{ padding: 'clamp(1rem, 3vw, 2rem)' }}>
      {!onde.q.has('limpo') && (
        <nav style={{ ...fila, gap: '0.25rem 1rem', marginBottom: '1.5rem', fontFamily: 'var(--fonte-ui)' }}>
          {SECOES.map((s) => <a key={s} href={`#${s}?hora=${hora}`} style={{ color: s === onde.secao ? 'var(--luz)' : 'var(--texto-suave)' }}>{s}</a>)}
          <span style={{ width: '2rem' }} />
          {HORAS.map((h) => <a key={h} href={`#${onde.secao}?hora=${h}`} style={{ color: h === hora ? 'var(--luz)' : 'var(--texto-suave)' }}>{h}</a>)}
        </nav>
      )}
      <S q={onde.q} />
      <Avisos />
    </main>
  );
}
type P = { q: URLSearchParams };

const Arcanos = ({ q }: P) => <div style={fila}>{ARCANOS.map((a) => <Carta key={a.id} arcano={a} largura={q.get('w') ?? '15rem'} interativa aoTocar={() => {}} />)}</div>;
function Tamanhos({ q }: P) {
  const a = ARCANO_POR_ID[q.get('id') ?? 'roda']!;
  return <div style={fila}>{[72, 110, 150, 200, 260, 380, 520].map((w) => <Carta key={w} arcano={a} largura={`${w}px`} interativa />)}</div>;
}
const Indicados = ({ q }: P) => <div style={fila}>{NOMES.map((x, i) => <Carta key={x.id} arcano={ARCANOS[(i * 3 + 4) % 22]!} indicado={x} largura={q.get('w') ?? '18rem'} interativa />)}</div>;
function Estados() {
  const [v, setV] = useState(false);
  const [s, setS] = useState(false);
  const a = ARCANO_POR_ID.lua!;
  return (
    <>
      <div style={{ ...fila, marginBottom: '2rem' }}><Botao onClick={() => setV(!v)}>Virar</Botao><Botao onClick={() => setS(!s)}>Lacrar</Botao></div>
      <div style={{ ...fila, gap: '3rem' }}>
        <Carta arcano={a} virada={v} selada={s} interativa largura="17rem" aoTocar={() => setV(!v)} />
        <Carta arcano={ARCANO_POR_ID.imperador!} virada={!v} interativa largura="17rem" />
        <Carta arcano={ARCANO_POR_ID.torre!} indicado={NOMES[1]} selada="primeira" largura="17rem" />
        <Carta arcano={ARCANO_POR_ID.sol!} indicado={NOMES[2]} selada="segunda" largura="17rem" />
        <Carta arcano={ARCANO_POR_ID.mago!} indicado={NOMES[0]} marcada="primeira" largura="17rem" />
        {(['primeira', 'segunda'] as const).map((e) => <Carta key={e} arcano={ARCANO_POR_ID.torre!} selada={e} largura="6rem" />)}
        <Carta arcano={a} apagada largura="17rem" />
        <span style={{ padding: '3rem 5rem' }}><Carta arcano={ARCANO_POR_ID.estrela!} indicado={NOMES[6]} vencedora interativa largura="19rem" /></span>
      </div>
    </>
  );
}
function Leque({ q }: P) {
  const n = Number(q.get('n') ?? 8);
  const [sel, setSel] = useState<string | null>(null);
  const [log, setLog] = useState('');
  const [k, setK] = useState(0);
  return (
    <>
      <div style={{ height: q.get('h') ?? 'min(36rem, 70dvh)' }}>
        <LequeDeCartas key={k} arcano={ARCANO_POR_ID[q.get('id') ?? 'louco']!} cartas={NOMES.slice(0, n)} selecionada={sel} aoSelecionar={setSel} seladas={{ primeira: q.get('primeira') ?? undefined, segunda: q.get('segunda') ?? undefined }} marcadas={{ primeira: q.get('marcada') ?? undefined }} aoAbrir={(id) => setLog(`abrir ${id}`)}
          distribuir={!q.has('pronto')} aoTerminar={() => setLog('terminou')} />
      </div>
      <p id="log">{sel} {log}</p>
      <Botao onClick={() => setK(k + 1)}>Distribuir de novo</Botao>
    </>
  );
}
function Cerimonia({ q }: P) {
  const [v, setV] = useState<string[]>([]);
  const quem = (q.get('v') ?? 'i2').split(',');
  return (
    <>
      <div style={{ height: 'min(40rem, 74dvh)' }}><LequeDeCartas arcano={ARCANO_POR_ID.sol!} cartas={NOMES.slice(0, Number(q.get('n') ?? 5))} interativo={false} intervalo={innerWidth < 720 ? 1100 : 420} vencedoras={v} /></div>
      <Botao variante="principal" onClick={() => setV(v.length ? [] : quem)}>Revelar</Botao>
    </>
  );
}
function Maco() {
  const [a, setA] = useState(false);
  return <div style={{ display: 'grid', placeItems: 'center', gap: '3rem', padding: '4rem 0' }}><EmbaralharMaco ativo={a} /><Botao onClick={() => setA(!a)}>{a ? 'Parar' : 'Embaralhar'}</Botao></div>;
}
function Selar() {
  const [log, setLog] = useState(0);
  const selar = () => new Promise<void>((r) => setTimeout(() => { setLog((x) => x + 1); r(); }, 300));
  return (
    <div style={{ ...fila, gap: '3rem', alignItems: 'center' }}>
      <SegurarParaSelar rotulo="Segurar para selar" aoSelar={selar} rotuloSelado="Voto selado" rotuloGravando="Gravando o voto" lacres={['primeira', 'segunda']} />
      <SegurarParaSelar rotulo="Segurar para selar" aoSelar={selar} lacres={['primeira']} />
      <SegurarParaSelar rotulo="Segurar para selar" aoSelar={selar} forma="selo" />
      <SegurarParaSelar rotulo="Segurar para falhar" aoSelar={() => Promise.reject(new Error('teste'))} />
      <SegurarParaSelar rotulo="Escolha uma carta antes" aoSelar={selar} desabilitado />
      <p id="selados">{log}</p>
    </div>
  );
}

function Kit() {
  const [t, setT] = useState('O plano da ponte');
  const [longo, setLongo] = useState('Seguramos a ponte com uma corda, dois queijos e muita convicção. '.repeat(3));
  const [sel, setSel] = useState<'a' | 'b' | ''>('');
  const [on, setOn] = useState(true);
  const [quem, setQuem] = useState<EscolhaElenco[]>([{ id: 'p1', nome: 'Mirela Quebra-Marés', tipo: 'personagem' }, { nome: 'O cachorro' }]);
  const [um, setUm] = useState<EscolhaElenco[]>([]);
  const [folha, setFolha] = useState<'' | 'centro' | 'lateral'>('');
  const [aba, setAba] = useState<'x' | 'y' | 'z'>('x');
  const [ate] = useState(() => Date.now() + 2 * 864e5 + 5 * 36e5 + 65e3);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 24rem), 1fr))', gap: '2rem 3rem', alignItems: 'start' }}>
      <section style={{ display: 'grid', gap: '1.25rem' }}>
        <div style={{ ...fila, gap: '0.75rem' }}>
          <Botao variante="principal" tamanho="g">Abrir as cartas</Botao><Botao variante="principal">Selar voto</Botao><Botao icone="juntar">Juntar indicações</Botao>
          <Botao variante="perigo" icone="lixeira" onClick={() => void confirmar({ titulo: 'Apagar Lia?', texto: 'As indicações e os votos dela também somem. Não dá para desfazer.', acao: 'Apagar jogador', digitar: 'Lia' }).then((v) => avisar({ texto: v ? 'Jogador apagado' : 'Nada foi apagado', tipo: v ? 'feito' : 'info' }))}>Apagar jogador</Botao>
          <Botao variante="sutil">Pular por agora</Botao><Botao gravando variante="principal">Selar voto</Botao><Botao gravando>Gravar</Botao><Botao disabled>Escolha uma carta</Botao><Botao tamanho="p" icone="copiar">Copiar convite</Botao>
        </div>
        <div style={{ ...fila, gap: '0.5rem' }}><BotaoIcone icone="som" rotulo="Desligar som" /><BotaoIcone icone="voltar" rotulo="Voltar ao céu" comFundo /><BotaoIcone icone="telaCheia" rotulo="Tela cheia" comFundo /><BotaoIcone icone="lixeira" rotulo="Apagar" perigo /></div>
        <div style={{ ...fila, gap: '0.75rem' }}>
          <Botao onClick={() => setFolha('centro')}>Abrir folha</Botao><Botao onClick={() => setFolha('lateral')}>Folha lateral</Botao>
          <Botao onClick={() => avisar({ texto: 'Voto selado', acao: { rotulo: 'Trocar', aoTocar: () => {} } })}>Aviso</Botao>
          <Botao onClick={() => avisar({ tipo: 'erro', texto: 'O voto não foi gravado. Confira a conexão e segure de novo.' })}>Erro</Botao>
        </div>
        <Abas rotulo="Indicações" atual={aba} aoMudar={setAba} abas={[{ id: 'x', rotulo: 'Grupos', conta: 12 }, { id: 'y', rotulo: 'A conferir', conta: 3, icone: 'alerta' }, { id: 'z', rotulo: 'Relatório' }]}><p style={{ paddingTop: '1rem' }}>Conteúdo da aba {aba}.</p></Abas>
        <Contagem ate={ate} rotulo="As indicações fecham em" /><Contagem ate={ate} rotulo="Fecha em" forma="linha" />
        <Carregando texto="Abrindo as cartas" />
      </section>
      <section style={{ display: 'grid', gap: '1.25rem' }}>
        <Campo rotulo="Nome do jogador" valor={t} aoMudar={setT} maxLength={20} />
        <Campo rotulo="Código do convite" ajuda="Dez letras e números, do link que o mestre mandou." valor="ABC" aoMudar={() => {}} erro="Esse código está incompleto. Confira o convite." />
        <AreaTexto rotulo="Conte o que aconteceu" valor={longo} aoMudar={setLongo} maxLength={280} opcional />
        <Selecao rotulo="Campanha" valor={sel} aoMudar={setSel} vazio="Escolha uma campanha" opcoes={[{ valor: 'a', rotulo: 'Coroa de Sal' }, { valor: 'b', rotulo: 'As Minas de Vidro' }]} />
        <BuscaElenco rotulo="Quem estava na cena" ajuda="Pode ser mais de uma pessoa." itens={ELENCO} escolhas={quem} aoMudar={setQuem} multipla />
        <BuscaElenco rotulo="Personagem" itens={ELENCO} escolhas={um} aoMudar={setUm} tipos={['personagem', 'npc']} />
        <Interruptor rotulo="Mostrar o placar na revelação" ajuda="Todos veem quantos votos cada carta recebeu." ligado={on} aoMudar={setOn} />
        <Interruptor rotulo="Arcano ativo" ligado={!on} aoMudar={(v) => setOn(!v)} />
      </section>
      <Folha aberta={!!folha} posicao={folha || 'centro'} aoFechar={() => setFolha('')} titulo="Editar indicado" descricao="O que aparece na carta durante a votação."
        rodape={<><Botao onClick={() => setFolha('')}>Cancelar</Botao><Botao variante="principal">Gravar indicado</Botao></>}>
        <div style={{ display: 'grid', gap: '1.25rem' }}><Campo rotulo="Nome na carta" valor={t} aoMudar={setT} /><AreaTexto rotulo="Por que está aqui" valor={longo} aoMudar={setLongo} /><BuscaElenco rotulo="De quem" itens={ELENCO} escolhas={um} aoMudar={setUm} /></div>
      </Folha>
    </div>
  );
}
const Simbolos = () => (
  <div style={{ display: 'grid', gap: '2rem' }}>
    <div style={fila}>{NOMES_DE_SIGILO.map((n, i) => <span key={n} style={{ textAlign: 'center' }}><Sigilo indice={i} tamanho="7rem" /><br />{n}<br /><Sigilo indice={i} tamanho="2.5rem" /></span>)}</div>
    <div style={fila}>{(['faisca', 'coracao', 'caveira', 'dado', 'aplauso'] as TipoReacao[]).map((t) => <span key={t}><SigiloReacao tipo={t} tamanho="6rem" /><SigiloReacao tipo={t} /></span>)}</div>
    <div style={{ ...fila, gap: '1rem' }}>{NOMES_DE_ICONE.map((n) => <span key={n} style={{ width: '6.5rem', textAlign: 'center', font: '500 15px var(--fonte-ui)' }}><Icone nome={n} tamanho="3rem" className="vitrine-icone" />{n}</span>)}</div>
  </div>
);
function Horas() {
  const r = useMovimentoReduzido();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(22rem, 1fr))', gap: 0, margin: '0 -2rem' }}>
      {HORAS.map((h, i) => (
        <div key={h} data-hora={h} style={{ background: 'var(--fundo)', color: 'var(--texto)', padding: '1.5rem', display: 'grid', gap: '1rem' }}>
          <h3>{h}{r && ', sem movimento'}</h3>
          <div style={{ ...fila, gap: '1rem' }}><Carta arcano={ARCANOS[i * 3]!} largura="9rem" /><Carta arcano={ARCANOS[i * 3 + 1]!} virada largura="9rem" /></div>
          <div style={{ ...fila, gap: '0.75rem' }}><Botao variante="principal">Selar voto</Botao><Botao>Voltar</Botao><Botao variante="perigo">Apagar</Botao><Botao variante="sutil">Pular</Botao><BotaoIcone icone="som" rotulo="Som" comFundo /></div>
          <Campo rotulo="Código" valor="" placeholder="Dez letras" aoMudar={() => {}} erro="Código incompleto. Confira o convite." />
          <SegurarParaSelar rotulo="Segurar para selar" aoSelar={() => {}} />
        </div>
      ))}
    </div>
  );
}

createRoot(document.getElementById('raiz')!).render(<Vitrine />);
