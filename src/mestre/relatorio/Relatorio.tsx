import { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { armazem } from '@/nucleo/armazem';
import { useConfig, useJogadores, useRevelados, useTodosIndicados } from '@/nucleo/dados';
import { useMesaDoOraculo } from '@/oraculo/atelie';
import { juntar } from '@/salas/cerimonia/Nomes';
import { Botao, Carregando, Icone, Interruptor, Sigilo } from '@/ui';
import { useLacre } from '../Apuracao';
import { baixarArquivo, Cabeca, conta, dataCurta, juntarNomes, MiniCarta, Vazio } from '../pecas';
import { useTodosVencedores } from '../vencedores';
import { emCsv, emJson, emMarkdown } from './exportar';
import { type Candidato, type Categoria, contaDoResultado, type Fala, montar, naoReveladas, type Relatorio as Dados } from './montar';
import './relatorio.css';

export default function Relatorio() {
  const mesa = useMesaDoOraculo();
  const jogadores = useJogadores();
  const indicados = useTodosIndicados();
  const vereditos = useTodosVencedores();
  const revelados = useRevelados();
  const config = useConfig();
  const quebrado = useLacre((s) => s.quebrado);
  const [comNomes, setComNomes] = useState(false);
  const [comResultado, setComResultado] = useState(true);
  const [comSegredos, setComSegredos] = useState(false);
  // Depois da noite todo mundo já sabe. Antes, só se o mestre abriu a urna nesta aba.
  const encerrado = config.fase === 'encerrado';
  const podeSaber = encerrado || quebrado;
  const mostra = podeSaber && comResultado;
  // O que a cerimônia pulou continua segredo, também depois dela.
  const segredos = useMemo(() => (encerrado ? naoReveladas(mesa.arcanos, vereditos, revelados) : []), [encerrado, mesa.arcanos, vereditos, revelados]);
  const so = encerrado && !comSegredos ? revelados : undefined;
  const { entrada, leitura } = mesa;
  const r = useMemo(() => montar({
    titulo: config.titulo, agora: armazem().agora(), arcanos: mesa.arcanos, indicacoes: entrada.indicacoes, jogadores, leitura, indicados, vereditos: mostra ? vereditos : null, so,
  }), [config.titulo, mesa.arcanos, entrada.indicacoes, jogadores, leitura, indicados, mostra, vereditos, so]);
  if (mesa.carregando) return <div className="mestre-espera"><Carregando texto="Juntando o ano" /></div>;
  if (!r.indicacoes) return <><Cabeca titulo="Relatório" /><Vazio icone="campanha" titulo="O ano ainda está em branco">O relatório nasce das indicações dos jogadores.</Vazio></>;

  const arquivo = (ext: string) => `${config.titulo.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'premio'}.${ext}`;
  return (
    <>
      <div className="relatorio-comandos">
        <Cabeca titulo="Relatório" acoes={<>
          <Botao tamanho="p" variante="sutil" icone="baixar" onClick={() => baixarArquivo(arquivo('md'), emMarkdown(r, comNomes), 'text/markdown')}>Markdown</Botao>
          <Botao tamanho="p" variante="sutil" icone="baixar" onClick={() => baixarArquivo(arquivo('csv'), emCsv(r, comNomes), 'text/csv')}>Planilha CSV</Botao>
          <Botao tamanho="p" variante="sutil" icone="baixar" onClick={() => baixarArquivo(arquivo('json'), emJson(r, comNomes), 'application/json')}>JSON</Botao>
          <Botao tamanho="p" variante="principal" onClick={() => window.print()}>Imprimir ou salvar em PDF</Botao>
        </>}>O ano inteiro numa folha, para imprimir ou mandar no grupo.</Cabeca>
        <div className="relatorio-opcoes">
          <Interruptor rotulo="Mostrar quem indicou" ajuda={comNomes ? 'Os nomes vão junto no papel e nos arquivos.' : 'Sem nomes, dá para mandar para o grupo.'} ligado={comNomes} aoMudar={setComNomes} />
          {podeSaber ? <Interruptor rotulo="Incluir os vencedores" ajuda={!encerrado ? 'Cuidado: a cerimônia ainda não terminou.' : segredos.length ? 'O que a cerimônia revelou já é de todos.' : 'O resultado já é de todos.'} ligado={comResultado} aoMudar={setComResultado} />
            : <p className="mestre-nota"><Icone nome="cadeado" tamanho="1rem" /><span>Os vencedores entram depois da cerimônia, ou se você quebrar o lacre em <Link href="/mestre/apuracao">Apuração</Link>.</span></p>}
          {mostra && segredos.length > 0 && <Interruptor rotulo="Incluir também o que não foi revelado" ajuda={`Só você sabe quem leva ${segredos.length > 4 ? `estas ${segredos.length} categorias` : juntarNomes(segredos)}.`} ligado={comSegredos} aoMudar={setComSegredos} />}
          {!leitura && <p className="mestre-nota"><Icone nome="alerta" tamanho="1rem" /><span>Sem leitura do Oráculo, as indicações saem uma a uma. <Link href="/mestre/oraculo">Agrupar no Oráculo</Link></span></p>}
        </div>
      </div>
      <Folhas r={r} comNomes={comNomes} />
    </>
  );
}

function Folhas({ r, comNomes }: { r: Dados; comNomes: boolean }) {
  const duvidas = r.categorias.flatMap((c) => [
    ...c.ranking.filter((g) => g.confianca === 'baixa' && g.falas.length > 1).map((g) => ({ c, g })),
  ]);
  const sobras = r.leitura ? r.categorias.filter((c) => c.aConferir.length) : [];
  const teto = Math.max(1, ...r.categorias.flatMap((c) => c.ranking.map((g) => g.pessoas)));
  return (
    <article className="relatorio" data-hora="dia">
      <header className="capa">
        <h1>{r.titulo}</h1>
        <p className="capa-data">{dataCurta(r.de)} a {new Date(r.ate).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <div className="capa-cartas" aria-hidden="true">{r.categorias.map((c, k) => <span key={c.id} style={{ '--k': k - (r.categorias.length - 1) / 2 } as React.CSSProperties}><MiniCarta arcano={c} /></span>)}</div>
        <p className="capa-conta">
          <b>{r.indicacoes}</b> {r.indicacoes === 1 ? 'indicação' : 'indicações'} de <b>{r.comIndicacao}</b> {r.comIndicacao === 1 ? 'pessoa' : 'pessoas'}
          {r.leitura ? <> viraram <b>{r.candidatos}</b> {r.candidatos === 1 ? 'candidato' : 'candidatos'}</> : ' chegaram'} em <b>{r.categorias.length}</b> {r.categorias.length === 1 ? 'categoria' : 'categorias'}.
        </p>
        {r.leitura?.resumo && <p className="capa-resumo">{r.leitura.resumo}</p>}
      </header>

      {r.resultados && r.resultados.length > 0 && (
        <section>
          <h2>Vencedores</h2>
          <p className="relatorio-apoio">Cada pessoa deu duas escolhas por categoria: a primeira vale 1 ponto, a segunda vale meio.</p>
          <ul className="vencedores">
            {r.resultados.map((v) => (
              <li key={v.id}><MiniCarta arcano={v} /><div><span>{v.titulo}</span><strong>{juntar(v.vencedores.map((x) => x.nome))}</strong>
                <small>{contaDoResultado(v)}</small></div></li>
            ))}
          </ul>
          {r.semVencedor.length > 0 && <p className="relatorio-apoio sem-vencedor">Sem vencedor até agora: {juntarNomes(r.semVencedor)}.</p>}
          {r.guardadas.length > 0 && <p className="relatorio-apoio sem-vencedor">Não {r.guardadas.length === 1 ? 'foi revelada' : 'foram reveladas'} na cerimônia: {juntarNomes(r.guardadas)}.</p>}
        </section>
      )}

      <Participacao r={r} comNomes={comNomes} />

      {r.frases.length > 0 && (
        <section className="frases">
          <h2>Frases do ano</h2>
          <div>{r.frases.map((f) => (
            <figure key={f.texto}><blockquote>{f.texto}</blockquote><figcaption>{f.sobre && <>sobre <strong>{f.sobre}</strong>, </>}em {f.categoria}{comNomes && `, por ${f.autor}`}</figcaption></figure>
          ))}</div>
        </section>
      )}

      <section>
        <h2>Categoria por categoria</h2>
        <p className="relatorio-apoio">{r.leitura ? 'A ordem é por pessoas diferentes que indicaram. Quem indicou a mesma coisa várias vezes conta uma.' : 'Ainda sem agrupar: cada linha é uma indicação como chegou.'}</p>
        {r.categorias.map((c) => <DaCategoria key={c.id} c={c} teto={teto} comNomes={comNomes} lida={Boolean(r.leitura)} />)}
      </section>

      {(duvidas.length > 0 || sobras.length > 0) && (
        <section>
          <h2>Ficou em dúvida</h2>
          <p className="relatorio-apoio">Junções que o Oráculo fez sem certeza e indicações que ninguém agrupou.</p>
          <ul className="duvidas">
            {duvidas.map(({ c, g }) => <li key={c.id + g.nome}><strong>{g.nome}</strong> em {c.titulo}. Junta {juntarNomes(g.falas.map((f) => `"${f.texto}"`))}.</li>)}
            {sobras.map((c) => <li key={c.id}><strong>{c.titulo}</strong>, sem candidato: {juntarNomes(c.aConferir.map((f) => `"${f.texto}"`))}.</li>)}
          </ul>
        </section>
      )}
      <footer>{r.leitura && `Agrupado pelo Oráculo em ${dataCurta(r.leitura.em)} e revisto pelo mestre. `}Impresso em {new Date(r.em).toLocaleDateString('pt-BR')}.</footer>
    </article>
  );
}

function Participacao({ r, comNomes }: { r: Dados; comNomes: boolean }) {
  const maior = Math.max(1, ...r.porDia.map((d) => d.quantas));
  const pico = r.porDia.find((d) => d.quantas === maior)!;
  const dia = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
  const ativos = r.participacao.filter((p) => p.indicacoes);
  const teto = Math.max(1, ...ativos.map((p) => p.indicacoes));
  return (
    <section>
      <h2>Quem participou</h2>
      <p className="relatorio-apoio">
        {r.comIndicacao} de {conta(r.jogadores, 'pessoa indicou', 'pessoas indicaram')} alguma coisa
        {ativos.length > 1 && `, de ${ativos.at(-1)!.indicacoes} a ${ativos[0]!.indicacoes} indicações cada`}. O dia mais cheio foi {dia(pico.dia)}, com {pico.quantas}.
      </p>
      <div className="relatorio-dias" role="img" aria-label={`Indicações por dia, de ${dia(r.porDia[0]!.dia)} a ${dia(r.porDia.at(-1)!.dia)}. Máximo de ${maior} em ${dia(pico.dia)}.`}>
        {r.porDia.map((d) => <i key={d.dia} title={`${dia(d.dia)}: ${d.quantas}`} style={{ height: `${(d.quantas / maior) * 100}%` }}>{d === pico && <b>{maior}</b>}</i>)}
      </div>
      <p className="relatorio-eixo"><span>{dia(r.porDia[0]!.dia)}</span><span>{dia(r.porDia.at(-1)!.dia)}</span></p>
      {comNomes && (
        <table className="presencas">
          <thead><tr><th scope="col">Pessoa</th><th scope="col">Indicações</th><th scope="col">Categorias</th></tr></thead>
          <tbody>{r.participacao.map((p) => (
            <tr key={p.nome}><th scope="row"><Sigilo indice={p.sigilo} tamanho="1.5rem" />{p.nome}</th><td><i style={{ width: `${(p.indicacoes / teto) * 75}%` }} />{p.indicacoes}</td><td>{p.categorias}</td></tr>
          ))}</tbody>
        </table>
      )}
    </section>
  );
}

function DaCategoria({ c, teto, comNomes, lida }: { c: Categoria; teto: number; comNomes: boolean; lida: boolean }) {
  // Citado por uma pessoa só, sem nada a explicar: cabe numa linha corrida.
  const curto = (g: Candidato) => g.falas.length === 1;
  const fortes = c.ranking.filter((g) => !curto(g)), curtos = c.ranking.filter(curto);
  return (
    <section className="rel-categoria">
      <header><MiniCarta arcano={c} /><div><h3>{c.titulo}</h3><p>{c.pergunta}</p></div><span>{conta(c.indicacoes, 'indicação', 'indicações')}</span></header>
      {fortes.length > 0 && <ol>{fortes.map((g) => (
        <li key={g.nome}>
          <div className="rel-forca" style={{ '--parte': g.pessoas / teto } as React.CSSProperties}><i /><span>{conta(g.pessoas, 'pessoa', 'pessoas')}</span></div>
          <div>
            <strong>{g.nome}</strong>{g.origem && <span className="rel-origem">{g.origem}</span>}
            <p>Junta {juntarNomes(unicas(g.falas).map((f) => `"${f}"`))}.{g.nota && <> <em>{g.nota}</em></>}</p>
            {comNomes && <p className="rel-autores">Por {juntarNomes(g.autores)}</p>}
          </div>
        </li>
      ))}</ol>}
      {curtos.length > 0 && <p className="rel-curtos"><strong>{fortes.length ? 'Citados uma vez:' : 'Cada um citado uma vez:'}</strong> {curtos.map((g, k) => <span key={k}>{g.nome}{comNomes && ` (${g.autores[0]})`}{k < curtos.length - 1 ? '; ' : '.'}</span>)}</p>}
      {!lida && <ul className="rel-soltas">{c.aConferir.map((f, k) => <li key={k}>{f.texto}{comNomes && <span className="rel-origem">{f.autor}</span>}</li>)}</ul>}
    </section>
  );
}
const unicas = (falas: Fala[]) => [...new Map(falas.map((f) => [f.texto.trim().toLowerCase(), f.texto.trim()])).values()];
