import { useState } from 'react';
import { porExtenso } from '@/nucleo/agenda';
import { api } from '@/nucleo/api';
import { useConfig, useJogadores, useTodasIndicacoes, useTodosVotos } from '@/nucleo/dados';
import { anunciar } from '@/nucleo/nome';
import type { Agenda, Fase, Jogador } from '@/nucleo/tipos';
import { AreaTexto, Botao, BotaoIcone, Campo, confirmar, Folha, NOMES_DE_SIGILO, semAcento, Sigilo, TOTAL_DE_SIGILOS } from '@/ui';
import { useQuemEntrou } from './entrou';
import { lerMesa, type PessoaDaMesa } from './lote';
import { BotaoCopiar, Cabeca, compartilhar, conta, copiar, haQuanto, juntarNomes, linkDoConvite, podeCompartilhar, useGravar, Vazio } from './pecas';
import './cadastros.css';

const primeiro = (nome: string) => nome.trim().split(/\s+/)[0]!;
/** Vírgula, ponto e vírgula ou quebra de linha: dá para colar a lista do grupo. */
const lerNomes = (t: string) => [...new Set(t.split(/[,;\n]+/).map((n) => n.trim().replace(/\s+/g, ' ').slice(0, 40)).filter(Boolean))];

export default function Jogadores() {
  const jogadores = useJogadores();
  const { titulo, agenda, fase } = useConfig();
  const { codigos, entrou, meu } = useQuemEntrou();
  const [aberto, setAberto] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const jogador = jogadores.find((j) => j.id === (aberto ?? ultimo));
  const fora = jogadores.filter((j) => !entrou.has(j.id));
  const todos = jogadores.flatMap((j) => (codigos.has(j.id) ? [`${j.nome}: ${linkDoConvite(codigos.get(j.id)!)}`] : [])).join('\n');
  return (
    <>
      <Cabeca titulo="Jogadores" acoes={jogadores.length > 1 && <BotaoCopiar texto={todos} rotulo="Copiar todos os links" feito="Links copiados. Mande cada um em particular" />}>
        {!jogadores.length ? 'Cada pessoa entra por um link só dela, sem senha e sem conta.'
          : fora.length ? `${conta(jogadores.length, 'pessoa', 'pessoas')} na mesa. ${juntarNomes(fora.map((j) => primeiro(j.nome)))} ainda não ${fora.length === 1 ? 'abriu' : 'abriram'} o convite.`
          : `${conta(jogadores.length, 'pessoa', 'pessoas')} na mesa. Todo mundo já abriu o convite.`}
      </Cabeca>
      <Convidar jogadores={jogadores} />
      {!jogadores.length ? <Vazio icone="jogador" titulo="A mesa está vazia">Escreva o primeiro nome ali em cima. O link do convite nasce na hora.</Vazio> : (
        <ul className="jogadores">
          {jogadores.map((j) => (
            <Linha key={j.id} jogador={j} codigo={codigos.get(j.id)} entrou={entrou.get(j.id)} meu={meu === j.id} titulo={titulo} prazo={prazoDasIndicacoes(agenda, fase)} aoEditar={() => { setAberto(j.id); setUltimo(j.id); }} />
          ))}
        </ul>
      )}
      {jogadores.length > 0 && <Recado titulo={titulo} />}
      {jogador && <Editor key={jogador.id} jogador={jogador} codigo={codigos.get(jogador.id)} aberta={aberto !== null} aoFechar={() => setAberto(null)} />}
    </>
  );
}

function Convidar({ jogadores }: { jogadores: Jogador[] }) {
  const [texto, setTexto] = useState('');
  const [nobreza, setNobreza] = useState('');
  /** Uma pessoa por linha, com título. */
  const [lista, setLista] = useState<string | null>(null);
  const [escolhido, setEscolhido] = useState<number | null>(null);
  const [gravando, gravar] = useGravar();
  const nomes = lerNomes(texto);
  const pessoas: PessoaDaMesa[] = lista !== null ? lerMesa(lista) : nomes.map((nome) => ({ nome, nobreza: nomes.length === 1 ? nobreza : undefined }));
  const usados = new Map<number, number>();
  for (const j of jogadores) usados.set(j.sigilo, (usados.get(j.sigilo) ?? 0) + 1);
  /** O menos usado, para que duas pessoas só dividam um sigilo depois que os doze acabarem. */
  const livre = (extra: number[] = []) => {
    const n = (i: number) => (usados.get(i) ?? 0) + extra.filter((x) => x === i).length;
    return Array.from({ length: TOTAL_DE_SIGILOS }, (_, i) => i).sort((a, b) => n(a) - n(b) || a - b)[0]!;
  };
  const sigilo = escolhido ?? livre();
  const existe = pessoas.find((p) => jogadores.some((j) => semAcento(j.nome) === semAcento(p.nome)))?.nome;
  const criar = async () => {
    if (!pessoas.length) return;
    const dados: number[] = [];
    for (const _ of pessoas) dados.push(dados.length ? livre(dados) : sigilo);
    const ok = await gravar(() => Promise.all(pessoas.map((p, i) => api.criarJogador(p.nome, dados[i]!, p.nobreza))),
      pessoas.length === 1 ? `Convite de ${pessoas[0]!.nome} criado. Copie o link e mande` : `${conta(pessoas.length, 'jogador criado', 'jogadores criados')}`);
    if (ok) { setTexto(''); setNobreza(''); setLista(null); setEscolhido(null); }
  };
  if (lista !== null) return (
    <form className="convidar-lista" onSubmit={(e) => { e.preventDefault(); void criar(); }}>
      <AreaTexto rotulo="Uma pessoa por linha" ajuda="Nome, vírgula e o título de nobreza. Senhas de listas antigas são ignoradas." valor={lista} aoMudar={setLista} linhas={6} linhasMaximas={16} autoFocus
        placeholder={'Lígia, Duquesa Lígia da Casa Penumbra\nCaju, Visconde Caju da Casa Dois Uns'} />
      {pessoas.length > 0 && <ul className="convidar-previa">{pessoas.map((p) => <li key={p.nome}><strong>{p.nome}</strong>{p.nobreza ?? 'Sem título'}</li>)}</ul>}
      {existe && <p className="mestre-nota">Já existe {existe} na mesa.</p>}
      <div className="mestre-acoes">
        <Botao variante="principal" type="submit" disabled={!pessoas.length} gravando={gravando}>{pessoas.length > 1 ? `Criar ${pessoas.length} jogadores` : 'Criar jogador'}</Botao>
        <Botao variante="sutil" onClick={() => setLista(null)}>Voltar</Botao>
      </div>
    </form>
  );
  return (
    <>
      <form className="convidar" onSubmit={(e) => { e.preventDefault(); void criar(); }}>
        <button type="button" className="convidar-sigilo" aria-label={`Sigilo ${NOMES_DE_SIGILO[sigilo]}. Trocar.`} title="Trocar o sigilo" onClick={() => setEscolhido((sigilo + 1) % TOTAL_DE_SIGILOS)}><Sigilo indice={sigilo} tamanho="3rem" /></button>
        <Campo rotulo="Quem vem jogar" placeholder="Um nome, ou vários separados por vírgula" valor={texto} aoMudar={setTexto} autoComplete="off"
          onPaste={(e) => {
            const colado = e.clipboardData.getData('text');
            if (texto || !colado.trim().includes('\n')) return;
            e.preventDefault();
            setLista(colado.trim());
          }} />
        <Campo rotulo="Título de nobreza" opcional placeholder="Como o arauto anuncia" valor={nobreza} aoMudar={setNobreza} maxLength={80} autoComplete="off" disabled={nomes.length > 1} />
        <Botao variante="principal" type="submit" disabled={!nomes.length} gravando={gravando}>{nomes.length > 1 ? `Criar ${nomes.length} jogadores` : 'Criar jogador'}</Botao>
      </form>
      <p className="mestre-nota">{existe ? `Já existe ${existe} na mesa. Se for outra pessoa, tudo bem, mas um sobrenome ajuda.` : 'A pessoa pode trocar o próprio sigilo depois.'} <button type="button" className="convidar-colar" onClick={() => setLista(texto)}>Colar uma lista</button></p>
    </>
  );
}

/** Quando indicar, enquanto isso ainda for notícia. */
function prazoDasIndicacoes({ indicacoesAbrem: abre, indicacoesFecham: fecha }: Agenda = {}, fase: Fase): string {
  const ate = fecha ? ` até ${porExtenso(fecha)}` : '';
  return fase === 'vespera' && abre ? `As indicações abrem ${porExtenso(abre)}${ate && `, e vão${ate}`}.` : fase === 'indicacoes' ? `As indicações estão abertas${ate}.` : '';
}
const mensagem = (j: Jogador, titulo: string, link: string, prazo: string) =>
  [`${anunciar({ nome: primeiro(j.nome), nobreza: j.nobreza })}, este é o seu convite para o ${titulo}:\n${link}`, 'É só seu: guarde e não repasse. É por ele que você indica, vota e assiste à cerimônia.', prazo].filter(Boolean).join('\n\n');

function Linha({ jogador: j, codigo, entrou, meu, titulo, prazo, aoEditar }: { jogador: Jogador; codigo?: string; entrou?: number; meu: boolean; titulo: string; prazo: string; aoEditar: () => void }) {
  const [gravando, gravar] = useGravar();
  const link = codigo && linkDoConvite(codigo);
  return (
    <li>
      <Sigilo indice={j.sigilo} tamanho="3.5rem" />
      <div>
        <h3>{j.nome}</h3>
        {j.nobreza && <p className="jogadores-nobreza">{j.nobreza}</p>}
        <p className="jogadores-quando"><i data-entrou={entrou ? '' : undefined} />{entrou ? `Abriu o convite ${haQuanto(entrou)}` : meu ? 'Aberto só por você, na conta do mestre' : 'Ainda não abriu o convite'}</p>
      </div>
      {codigo ? <div className="canhoto ui-chapa"><b>{codigo}</b><BotaoIcone icone="link" dica="esquerda" rotulo={`Copiar só o link de ${primeiro(j.nome)}`} onClick={() => void copiar(link!, 'Link copiado')} /></div>
        : <div className="canhoto ui-chapa" data-falta="">Sem convite<Botao tamanho="p" variante="sutil" gravando={gravando} onClick={() => void gravar(() => api.renovarConvite(j.id), 'Convite criado')}>Criar</Botao></div>}
      <div className="mestre-acoes">
        {link && <Botao tamanho="p" icone="copiar" onClick={() => void copiar(mensagem(j, titulo, link, prazo), `Convite de ${primeiro(j.nome)} copiado`)}>Copiar convite</Botao>}
        {link && podeCompartilhar() && <BotaoIcone icone="compartilhar" rotulo={`Mandar o convite de ${primeiro(j.nome)}`} dica="esquerda" onClick={() => void compartilhar({ text: mensagem(j, titulo, link, prazo) })} />}
        <BotaoIcone icone="editar" rotulo={`Editar ${j.nome}`} dica="esquerda" onClick={aoEditar} />
      </div>
    </li>
  );
}

function Recado({ titulo }: { titulo: string }) {
  const texto = `Gente, o ${titulo} vem aí! Vou mandar no particular o link de cada um. Ele é a sua chave: abre direto, sem senha nem conta. Quem perder me avisa que eu faço outro.`;
  return (
    <section className="jogadores-recado">
      <h2>Avise o grupo</h2>
      <p className="mestre-apoio jogadores-avise">Os links vão em particular. Este recado pode ir no grupo, porque não leva link nenhum.</p>
      <blockquote className="recado">{texto}</blockquote>
      <div className="mestre-acoes">
        <BotaoCopiar texto={texto} rotulo="Copiar recado" feito="Recado copiado" />
        {podeCompartilhar() && <Botao tamanho="p" icone="compartilhar" onClick={() => void compartilhar({ text: texto })}>Compartilhar</Botao>}
      </div>
    </section>
  );
}

function Editor({ jogador: j, codigo, aberta, aoFechar }: { jogador: Jogador; codigo?: string; aberta: boolean; aoFechar: () => void }) {
  const [nome, setNome] = useState(j.nome);
  const [nobreza, setNobreza] = useState(j.nobreza ?? '');
  const [sigilo, setSigilo] = useState(j.sigilo);
  const [gravando, gravar] = useGravar();
  const indicacoes = useTodasIndicacoes().filter((i) => i.jogadorId === j.id).length;
  const votou = Object.keys(useTodosVotos()[j.id] ?? {}).length > 0;
  const mudou = nome.trim() !== j.nome || nobreza.trim() !== (j.nobreza ?? '') || sigilo !== j.sigilo;
  const guardar = async () => {
    if (await gravar(() => api.editarJogador(j.id, { nome: nome.trim().slice(0, 40), nobreza: nobreza.trim().slice(0, 80), sigilo }), 'Jogador guardado')) aoFechar();
  };
  const renovar = async () => {
    if (!(await confirmar({ titulo: `Trocar o convite de ${primeiro(j.nome)}?`, texto: 'O link antigo para de funcionar na hora, em todos os aparelhos. Indicações e votos continuam. Depois, mande o link novo.', acao: 'Trocar convite', perigo: false }))) return;
    await gravar(() => api.renovarConvite(j.id, codigo), 'Convite trocado. Mande o link novo');
  };
  const apagar = async () => {
    const perde = [indicacoes && conta(indicacoes, 'indicação', 'indicações'), votou && 'os votos'].filter(Boolean).join(' e ');
    if (!(await confirmar({
      titulo: `Apagar ${j.nome}?`, acao: 'Apagar jogador', digitar: perde ? 'apagar' : undefined,
      texto: perde ? `Somem junto ${perde}. Não dá para desfazer. Se a ideia é só trocar o link, use "Trocar convite".` : 'O link deixa de funcionar. Esta pessoa ainda não mandou nada.',
    }))) return;
    if (await gravar(() => api.apagarJogador(j.id, codigo), `${j.nome} saiu da mesa`)) aoFechar();
  };
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={j.nome} presa={mudou}
      rodape={<>
        <BotaoIcone icone="lixeira" rotulo="Apagar jogador" perigo dica="cima" onClick={() => void apagar()} />
        <Botao variante="principal" disabled={!nome.trim() || !mudou} gravando={gravando} onClick={() => void guardar()}>Guardar mudança</Botao>
      </>}>
      <div className="editor-campos">
        <Campo rotulo="Nome" valor={nome} aoMudar={setNome} maxLength={40} />
        <Campo rotulo="Título de nobreza" opcional ajuda="Aparece na carta da pessoa e é como a cerimônia anuncia a chegada dela." valor={nobreza} aoMudar={setNobreza} maxLength={80} />
        <div>
          <p id="rotulo-sigilo"><b>Sigilo</b></p>
          <div className="sigilos" role="group" aria-labelledby="rotulo-sigilo">
            {NOMES_DE_SIGILO.map((n, i) => <button key={n} type="button" aria-pressed={i === sigilo} onClick={() => setSigilo(i)}><Sigilo indice={i} tamanho="3rem" />{n}</button>)}
          </div>
        </div>
        <div>
          <p className="mestre-nota">{codigo ? <>O convite atual é <b>{codigo}</b>. Troque se o link vazou.</> : 'Esta pessoa está sem convite.'}</p>
          <Botao tamanho="p" variante="sutil" onClick={() => void renovar()}>{codigo ? 'Trocar convite' : 'Criar convite'}</Botao>
        </div>
      </div>
    </Folha>
  );
}
