import { useMemo, useState } from 'react';
import { imagemDaFigura, usosDeImagem } from '@/mestre/alvos';
import { conta, juntarNomes, useGravar } from '@/mestre/pecas';
import { api, LIMITES } from '@/nucleo/api';
import { useTodosIndicados } from '@/nucleo/dados';
import { CARTAS } from '@/nucleo/regras';
import type { Arcano, Indicacao, Indicado } from '@/nucleo/tipos';
import { avisar, Botao, Folha, Icone, Selecao } from '@/ui';
import { atelie } from './atelie';
import { marcarPromovido } from './mesa';
import type { Entrada, GrupoNoRanking, Leitura } from './modelo';
import { origemDoGrupo, planejar, sugerir } from './promover';

const NOVA = 'nova', NAO = 'nao';
type Escolha = string;

/** Grupos viram cartas. Quem já virou não vira de novo, e carta parecida é sugerida antes de criar outra. */
export function Promover({ aberta, aoFechar, arcano, leitura, ranking, entrada, mapa }: {
  aberta: boolean; aoFechar: () => void; arcano: Arcano; leitura: Leitura; ranking: GrupoNoRanking[]; entrada: Entrada; mapa: Map<string, Indicacao>;
}) {
  const todos = useTodosIndicados();
  const indicados = useMemo(() => todos[arcano.id] ?? [], [todos, arcano.id]);
  const planos = useMemo(() => (aberta ? planejar(ranking.map((r) => r.grupo), indicados, leitura.promovidos, mapa, arcano.alvo, entrada.elenco) : []), [aberta, ranking, indicados, leitura.promovidos, mapa, arcano.alvo, entrada.elenco]);
  const [mudadas, setMudadas] = useState<Record<string, Escolha>>({});
  const [gravando, gravar] = useGravar();
  const { escolhas: padrao, empate } = useMemo(() => sugerir(planos, ranking.map((r) => r.pessoas.length), CARTAS.maximo - indicados.length), [planos, ranking, indicados.length]);
  const escolha = (k: number): Escolha => mudadas[planos[k]!.grupo.id] ?? { criar: NOVA, fora: NAO }[padrao[k]!] ?? padrao[k]!;
  const vivos = planos.flatMap((p, k) => (p.acao === 'feito' || escolha(k) === NAO ? [] : [{ grupo: p.grupo, para: escolha(k) }]));
  const criar = vivos.filter((v) => v.para === NOVA).length, ligar = vivos.length - criar;
  const total = indicados.length + criar;
  const sobram = criar ? total - CARTAS.maximo : 0;
  const fechar = () => { setMudadas({}); aoFechar(); };

  const promover = async () => {
    const criados: string[] = [];
    let l = leitura, ordem = Math.max(-1, ...indicados.map((i) => i.ordem)) + 1;
    const foi = await gravar(async () => {
      for (const { grupo: g, para } of vivos) {
        let id = para;
        if (para === NOVA) {
          const nome = g.nome.slice(0, LIMITES.nome), origem = origemDoGrupo(g, mapa, entrada.elenco);
          // Quem já tem imagem no Elenco ou em outra categoria chega com ela.
          const midiaId = imagemDaFigura(usosDeImagem(entrada.elenco, todos), nome, origem);
          id = await api.salvarIndicado({ arcanoId: arcano.id, nome, detalhe: g.detalhe, origem, midiaId, ordem: ordem++ });
          criados.push(id);
        }
        l = marcarPromovido(l, g.id, id);
      }
    });
    // Falhou no meio: o que já virou carta fica anotado, para a segunda tentativa não duplicar.
    const rotulo = juntarNomes([criar && conta(criados.length, 'carta criada', 'cartas criadas'), foi && ligar && conta(ligar, 'candidato ligado a carta que já existia', 'candidatos ligados a cartas que já existiam')].filter(Boolean) as string[]);
    atelie.mudar(leitura, l, entrada.indicacoes, rotulo, () => Promise.all(criados.map((id) => api.apagarIndicado(arcano.id, id))));
    if (!foi) return;
    fechar();
    avisar({ chave: 'oraculo', texto: rotulo, acao: { rotulo: 'Desfazer', aoTocar: () => void atelie.desfazer() } });
  };
  const opcoes = (p: (typeof planos)[number]) => [
    { valor: NOVA, rotulo: 'Criar uma carta nova' },
    { valor: NAO, rotulo: 'Deixar de fora' },
    ...indicados.map((i: Indicado) => ({ valor: i.id, rotulo: i.nome, grupo: 'Já existe a carta' })).sort((a) => (p.acao === 'ligar' && a.valor === p.indicado.id ? -1 : 0)),
  ];
  return (
    <Folha aberta={aberta} aoFechar={fechar} tamanho="g" titulo={`Promover em ${arcano.titulo}`} descricao="Cada candidato escolhido vira uma carta para votar. Imagem e texto você ajusta depois, em Indicados."
      rodape={<>
        <span className="mestre-nota promover-total">{total === indicados.length ? `A categoria tem ${conta(total, 'carta', 'cartas')}.` : `A categoria fica com ${conta(total, 'carta', 'cartas')}.`}{sobram > 0 ? ` O máximo é ${CARTAS.maximo}: deixe ${conta(sobram, 'candidato', 'candidatos')} de fora.` : total < CARTAS.minimo ? ` O mínimo são ${CARTAS.minimo}.` : ''}</span>
        <Botao variante="principal" gravando={gravando} disabled={!vivos.length || sobram > 0} onClick={() => void promover()}>{!vivos.length ? 'Nada escolhido' : criar ? `Criar ${conta(criar, 'carta', 'cartas')}` : `Usar ${conta(ligar, 'carta que já existe', 'cartas que já existem')}`}</Botao>
      </>}>
      {empate && !Object.keys(mudadas).length && <p className="mestre-nota promover-empate"><Icone nome="alerta" tamanho="1rem" />Só cabem {CARTAS.maximo} cartas, e a última vaga está empatada: {juntarNomes(empate.map((k) => planos[k]!.grupo.nome))} {empate.length === 1 ? 'ficou' : 'ficaram'} de fora com o mesmo número de pessoas. Troque se preferir.</p>}
      <ul className="promover">
        {planos.map((p, k) => (
          <li key={p.grupo.id} data-fora={(p.acao !== 'feito' && escolha(k) === NAO) || undefined}>
            <b>{ranking[k]!.pessoas.length}<span className="so-leitor"> pessoas</span></b>
            <div><strong>{p.grupo.nome}</strong>{p.grupo.detalhe && <p>{p.grupo.detalhe}</p>}
              {p.acao === 'ligar' && !mudadas[p.grupo.id] && <p className="promover-igual"><Icone nome="alerta" tamanho="1rem" />Parece a carta "{p.indicado.nome}", que já existe. Não vou criar outra.</p>}</div>
            {p.acao === 'feito' ? <span className="grupo-carta"><Icone nome="coroa" tamanho="1.125rem" />{p.indicado.nome === p.grupo.nome ? 'Já virou carta' : `É a carta "${p.indicado.nome}"`}</span>
              : <Selecao semRotulo rotulo={`O que fazer com ${p.grupo.nome}`} valor={escolha(k)} aoMudar={(v) => setMudadas((m) => ({ ...m, [p.grupo.id]: v }))} opcoes={opcoes(p)} />}
          </li>
        ))}
      </ul>
    </Folha>
  );
}
