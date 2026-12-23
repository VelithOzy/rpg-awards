import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfig, useElenco, useTodosIndicados } from '@/nucleo/dados';
import type { Arcano } from '@/nucleo/tipos';
import { avisar, Botao, Folha, Icone, Selecao } from '@/ui';
import { type AlvoDeImagem, alvosDeImagem, ondeMais, orfas, semContar, sugerirAlvo, usosDeImagem } from './alvos';
import { CartaEditavel, ControlesDaImagem, useEnquadrar } from './enquadrar';
import { conta, useGravar } from './pecas';

const grupoDe = (a: AlvoDeImagem) => (!a.usos.some((u) => u.arcanoId) ? 'Só no Elenco' : a.temImagem ? 'Já têm imagem' : 'Faltam');
const ORDEM = ['Faltam', 'Já têm imagem', 'Só no Elenco'];

/** Muitos arquivos de uma vez: cada um abre já com o dono sugerido pelo nome, para enquadrar e seguir. */
export function VariasImagens({ aberta, aoFechar, arcanos }: { aberta: boolean; aoFechar: () => void; arcanos: Arcano[] }) {
  const elenco = useElenco();
  const { fase } = useConfig();
  const indicados = useTodosIndicados();
  const usos = useMemo(() => usosDeImagem(elenco, Object.fromEntries(arcanos.map((a) => [a.id, indicados[a.id] ?? []]))), [elenco, indicados, arcanos]);
  const alvos = useMemo(() => alvosDeImagem(usos), [usos]);
  const [fila, setFila] = useState<File[]>([]);
  const [vez, setVez] = useState(0);
  const [chave, setChave] = useState('');
  const [feitas, setFeitas] = useState(0);
  const [gravando, gravar] = useGravar();
  const ed = useEnquadrar({ ativa: aberta, aoChegar: (a) => setFila((f) => [...f, ...a]) });
  const { abrir, limpar } = ed;
  const arquivo = fila[vez];
  const naHora = useRef(alvos);
  naHora.current = alvos;
  useEffect(() => {
    limpar();
    if (!arquivo) return;
    void abrir(arquivo);
    setChave(sugerirAlvo(arquivo.name, naHora.current)?.chave ?? '');
  }, [arquivo, abrir, limpar]);

  const alvo = alvos.find((a) => a.chave === chave);
  const destinos = !alvo ? [] : alvo.usos.some((u) => u.arcanoId) ? semContar(alvo.usos, fase) : alvo.usos;
  const arcano = arcanos.find((a) => alvo?.usos.some((u) => u.arcanoId === a.id)) ?? arcanos[0];
  const faltam = alvos.filter((a) => grupoDe(a) === 'Faltam').length;
  const fechar = () => { aoFechar(); setFila([]); setVez(0); setFeitas(0); };
  const seguir = (guardadas: number) => {
    setFeitas(guardadas);
    if (vez + 1 < fila.length) return setVez(vez + 1);
    fechar();
    if (guardadas) avisar({ texto: conta(guardadas, 'imagem guardada', 'imagens guardadas') });
  };
  const guardar = async () => {
    const mudam = destinos.map((u) => u.caminho);
    if (await gravar(() => ed.salvar(mudam, orfas(usos, mudam)))) seguir(feitas + 1);
  };
  const opcoes = [...alvos].sort((a, b) => ORDEM.indexOf(grupoDe(a)) - ORDEM.indexOf(grupoDe(b)) || a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((a) => ({ valor: a.chave, rotulo: a.origem ? `${a.nome} (${a.origem})` : a.nome, grupo: grupoDe(a) }));
  return (
    <Folha aberta={aberta} aoFechar={fechar} tamanho="g" presa={fila.length > 0}
      titulo={fila.length ? `Imagem ${vez + 1} de ${fila.length}` : 'Várias imagens'}
      descricao={fila.length ? undefined : <>{faltam ? `${conta(faltam, 'nome ainda está', 'nomes ainda estão')} sem imagem.` : 'Todos os indicados já têm imagem.'} Se o arquivo tiver o nome de quem aparece nele, a carta certa já vem escolhida.</>}
      rodape={fila.length > 0 && <>
        <Botao variante="sutil" disabled={gravando} onClick={() => seguir(feitas)}>Pular esta</Botao>
        <Botao variante="principal" disabled={!alvo || !ed.img} gravando={gravando} onClick={() => void guardar()}>{vez + 1 < fila.length ? 'Guardar e ir à próxima' : 'Guardar e terminar'}</Botao>
      </>}>
      {!arquivo || !arcano ? <ControlesDaImagem ed={ed} atual={false} /> : (
        <div className="editor editor-lote">
          <div className="editor-carta">
            <CartaEditavel ed={ed} arcano={arcano} indicado={{ nome: alvo?.nome ?? 'De quem é?', origem: alvo?.origem }} largura="16rem" prioridade />
            {(ed.img || ed.abrindo) && <ControlesDaImagem ed={ed} atual={false} />}
          </div>
          <div className="editor-campos">
            <Selecao rotulo="De quem é" vazio="Escolha" valor={chave} aoMudar={setChave} opcoes={opcoes} ajuda={`Arquivo: ${arquivo.name}`} />
            {alvo && (
              <p className="mestre-nota">
                Vai para {ondeMais(destinos, arcanos)}. {alvo.temImagem && <span className="alerta-suave"><Icone nome="alerta" />Já tem imagem: esta toma o lugar.</span>}
              </p>
            )}
            {!ed.img && !ed.abrindo && <p className="mestre-nota">Este arquivo não abriu. Pule para seguir com os outros.</p>}
          </div>
        </div>
      )}
    </Folha>
  );
}
