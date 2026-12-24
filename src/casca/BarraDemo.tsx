import { useState } from 'react';
import { useLocation } from 'wouter';
import { agendaDeExemplo } from '@/dados/demoAgenda';
import { JOGADORES_DEMO, MESTRE_DEMO, uidDemo } from '@/dados/demoJogadores';
import { api } from '@/nucleo/api';
import { armazemDemo, sairDaDemo, temFirebase } from '@/nucleo/armazem';
import { useConfig, useJogadores } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import { FASES, type Fase } from '@/nucleo/tipos';
import { avisar, Botao, Icone, Sigilo } from '@/ui';
import { Marca } from '@/ui/marca';
import { ensaiar } from '@/virada/estado';
import { Balao } from './Balao';
import { gravar, ler } from './guardado';

const NOME_CURTO: Record<Fase, string> = {
  vespera: 'Véspera', indicacoes: 'Indicações', montagem: 'Montagem', votacao: 'Votação', apuracao: 'Apuração', cerimonia: 'Cerimônia', encerrado: 'Vencedores',
};
const FALTAM: [string, number][] = [['5 dias', 5 * 24 * 60], ['20 horas', 20 * 60], ['40 min', 40], ['5 min', 5], ['1 min', 1.1], ['15 s', 0.25]];
const CHAVE = 'rpga:demo:recolhida';

/** Só na demonstração: trocar de pessoa e de fase sem precisar do mestre. */
export function BarraDemo() {
  const demo = armazemDemo();
  const { fase } = useConfig();
  const uid = useSessao((s) => s.uid);
  const jogadores = useJogadores();
  const [local, navegar] = useLocation();
  const [recolhida, setRecolhida] = useState(() => ler(CHAVE) === 'sim');
  if (!demo) return null;

  const recolher = (r: boolean) => {
    gravar(CHAVE, r ? 'sim' : 'nao');
    setRecolhida(r);
  };
  /** Troca o calendário inteiro: a fase pedida fica em curso, com o tempo que falta à escolha. */
  const irPara = (f: Fase, minutos?: number) => void api.salvarAgenda(agendaDeExemplo(f, demo.agora(), minutos && minutos * 60_000));
  const assumir = (id: string) => {
    demo.assumirIdentidade(id);
    // Quem está no portal ou na mesa do mestre passa ao céu com a nova pessoa.
    if (local === '/' || local.startsWith('/c/') || (local.startsWith('/mestre') && id !== MESTRE_DEMO)) navegar('/ceu');
  };
  return (
    <Balao rotulo="Demonstração" lado="esquerda" botao={(p) => (
      <button {...p} type="button" className="casca-demo ui-chapa" data-recolhida={recolhida || undefined} aria-label="Demonstração: trocar de pessoa e de fase">
        <Marca nome="demo" />
        <Icone nome="jogador" />
        {!recolhida && <span>Demonstração</span>}
      </button>
    )}>
      {(fechar) => (
        <div className="casca-demo-corpo">
          <p>Grupo inventado, dados só neste navegador.</p>
          <fieldset>
            <legend>Ver como</legend>
            <div className="casca-demo-gente">
              {JOGADORES_DEMO.map((j) => (
                <button key={j.jogadorId} type="button" aria-pressed={uid === uidDemo(j.jogadorId)} onClick={() => assumir(uidDemo(j.jogadorId))}>
                  <Sigilo indice={jogadores.find((x) => x.id === j.jogadorId)?.sigilo ?? 0} tamanho="1.875rem" />{j.nome.split(' ')[0]}
                </button>
              ))}
              <button type="button" aria-pressed={uid === MESTRE_DEMO} onClick={() => { assumir(MESTRE_DEMO); navegar('/mestre'); fechar(); }}>
                <Icone nome="coroa" tamanho="1.875rem" />Mestre
              </button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Hora da noite</legend>
            <div className="casca-demo-fases">
              {FASES.map((f) => (
                <button key={f} type="button" aria-pressed={f === fase} onClick={() => { fechar(); irPara(f); }}>{NOME_CURTO[f]}</button>
              ))}
            </div>
          </fieldset>
          {fase !== 'encerrado' && (
            <fieldset>
              <legend>Quanto falta para a próxima hora</legend>
              <div className="casca-demo-fases">
                {FALTAM.map(([rotulo, minutos]) => <button key={rotulo} type="button" onClick={() => { fechar(); irPara(fase, minutos); }}>{rotulo}</button>)}
              </div>
            </fieldset>
          )}
          <fieldset>
            <legend>Assistir a uma virada, sem mudar a hora</legend>
            <div className="casca-demo-fases">
              {FASES.slice(1).map((f) => <button key={f} type="button" onClick={() => { fechar(); ensaiar(f); }}>{NOME_CURTO[f]}</button>)}
            </div>
          </fieldset>
          <div className="casca-demo-pe">
            {temFirebase && <Botao tamanho="p" icone="sair" onClick={sairDaDemo}>Sair da demonstração</Botao>}
            <Botao tamanho="p" onClick={() => { demo.reiniciar(); fechar(); avisar({ texto: 'Demonstração reiniciada.' }); }}>Reiniciar</Botao>
            <Botao tamanho="p" variante="sutil" onClick={() => { recolher(!recolhida); fechar(); }}>{recolhida ? 'Mostrar o nome do botão' : 'Deixar o botão menor'}</Botao>
          </div>
        </div>
      )}
    </Balao>
  );
}
