import { useState } from 'react';
import { Carta } from '@/carta';
import { ARCANO_POR_ID } from '@/dados/arcanos';
import { api } from '@/nucleo/api';
import { useTodasIndicacoes, useTodosArcanos } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import type { Alvo, Arcano, SobrescritaArcano } from '@/nucleo/tipos';
import { AreaTexto, Botao, Campo, Folha, Interruptor, Selecao } from '@/ui';
import { Cabeca, conta, useGravar } from './pecas';
import './cadastros.css';

export const ALVOS: { valor: Alvo; rotulo: string }[] = [
  { valor: 'momento', rotulo: 'Um momento ou cena' }, { valor: 'personagem', rotulo: 'Um personagem de jogador' }, { valor: 'npc', rotulo: 'Um NPC' }, { valor: 'figura', rotulo: 'Um personagem ou NPC' },
  { valor: 'dupla', rotulo: 'Uma dupla' }, { valor: 'jogador', rotulo: 'Uma pessoa da mesa' }, { valor: 'campanha', rotulo: 'As campanhas do Elenco' }, { valor: 'grupo', rotulo: 'Os grupos do Elenco' },
];

export default function Categorias() {
  const arcanos = useTodosArcanos();
  const [aberto, setAberto] = useState<string | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);
  const arcano = arcanos.find((a) => a.id === (aberto ?? ultimo));
  const ligados = arcanos.filter((a) => a.ativo).length;
  return (
    <>
      <Cabeca titulo="Categorias">{`${conta(ligados, 'carta vale', 'cartas valem')} nesta edição.`} Toque numa carta para mudar o título, a pergunta ou desligar.</Cabeca>
      <ul className="categorias">
        {arcanos.map((a) => (
          <li key={a.id} data-inativo={!a.ativo || undefined}>
            <Carta arcano={a} largura="8.25rem" interativa apagada={!a.ativo} aoTocar={() => { setAberto(a.id); setUltimo(a.id); }} rotulo={`Editar ${a.titulo}, ${a.nome}${a.ativo ? '' : ', desligada'}`} />
            <strong>{a.titulo}</strong>
            <span>{a.ativo ? ALVOS.find((x) => x.valor === a.alvo)!.rotulo : 'Desligada'}</span>
          </li>
        ))}
      </ul>
      {arcano && <Editor key={arcano.id} arcano={arcano} aberta={aberto !== null} aoFechar={() => setAberto(null)} />}
    </>
  );
}

const CAMPOS = ['titulo', 'subtitulo', 'pergunta', 'convite', 'alvo', 'ativo'] as const;

const camposDe = (a: Arcano): Required<SobrescritaArcano> => ({ titulo: a.titulo, subtitulo: a.subtitulo ?? '', pergunta: a.pergunta, convite: a.convite, alvo: a.alvo, ativo: a.ativo });

function Editor({ arcano, aberta, aoFechar }: { arcano: Arcano; aberta: boolean; aoFechar: () => void }) {
  const [r, setR] = useState(() => camposDe(arcano));
  const [gravando, gravar] = useGravar();
  const indicacoes = useTodasIndicacoes().filter((i) => i.arcanoId === arcano.id).length;
  const original = camposDe(ARCANO_POR_ID[arcano.id]!);
  const atual = camposDe(arcano);
  const mudou = CAMPOS.some((k) => r[k] !== atual[k]);
  const diferente = CAMPOS.some((k) => r[k] !== original[k]);
  const por = <K extends keyof SobrescritaArcano>(k: K) => (v: Required<SobrescritaArcano>[K]) => setR((x) => ({ ...x, [k]: v }));
  const guardar = async () => {
    // Igual ao original sai do banco: se o texto de fábrica melhorar, a categoria acompanha.
    // Só o subtítulo pode ficar vazio de propósito.
    const some = (k: (typeof CAMPOS)[number]) => r[k] === original[k] || (k !== 'subtitulo' && typeof r[k] === 'string' && !r[k].trim());
    const partes = Object.fromEntries(CAMPOS.map((k) => [k, some(k) ? undefined : r[k]]));
    if (await gravar(() => api.editarArcano(arcano.id, partes), 'Categoria guardada')) aoFechar();
  };
  return (
    <Folha aberta={aberta} aoFechar={aoFechar} titulo={arcano.nome} tamanho="g" presa={mudou}
      rodape={<>
        <Botao variante="sutil" disabled={!diferente} onClick={() => setR(original)}>Voltar ao original</Botao>
        <Botao variante="principal" disabled={!mudou} gravando={gravando} onClick={() => void guardar()}>Guardar categoria</Botao>
      </>}>
      <div className="editor">
        <Carta arcano={{ ...arcano, titulo: r.titulo || original.titulo }} largura="15rem" interativa prioridade apagada={!r.ativo} />
        <div className="editor-campos">
          <Interruptor ligado={r.ativo} aoMudar={por('ativo')} rotulo="Vale nesta edição"
            ajuda={!r.ativo && indicacoes ? `Já há ${conta(indicacoes, 'indicação', 'indicações')} aqui. Elas ficam guardadas, mas a categoria some para os jogadores.` : 'Desligada, a estrela some do mapa e a categoria não vai a votação.'} />
          <Campo rotulo="Título do prêmio" valor={r.titulo} aoMudar={por('titulo')} maxLength={60} placeholder={original.titulo} />
          <Campo rotulo="Subtítulo" opcional ajuda="A piada que acompanha o título." valor={r.subtitulo} aoMudar={por('subtitulo')} maxLength={120} placeholder={original.subtitulo} />
          <AreaTexto rotulo="Pergunta na votação" valor={r.pergunta} aoMudar={por('pergunta')} maxLength={160} placeholder={original.pergunta} />
          <AreaTexto rotulo="Convite nas indicações" valor={r.convite} aoMudar={por('convite')} maxLength={240} placeholder={original.convite} />
          <Selecao rotulo="O que se indica" ajuda={jaDefinida(r) ? `Ninguém indica aqui: cada ${r.alvo} do Elenco já vira uma carta para votar.` : 'Define o que a busca do Elenco oferece e como o Oráculo agrupa.'} valor={r.alvo} aoMudar={por('alvo')} opcoes={ALVOS} />
        </div>
      </div>
    </Folha>
  );
}
