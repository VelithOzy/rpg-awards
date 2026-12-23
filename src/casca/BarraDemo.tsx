import { useState } from 'react';
import { useLocation } from 'wouter';
import { JOGADORES_DEMO, MESTRE_DEMO, uidDemo } from '@/dados/demoJogadores';
import { api } from '@/nucleo/api';
import { armazemDemo } from '@/nucleo/armazem';
import { useConfig, useJogadores } from '@/nucleo/dados';
import { useSessao } from '@/nucleo/sessao';
import { FASES, type Fase } from '@/nucleo/tipos';
import { avisar, Botao, Icone, Sigilo } from '@/ui';
import { Balao } from './Balao';
import { gravar, ler } from './guardado';

const NOME_CURTO: Record<Fase, string> = {
  vespera: 'Véspera', indicacoes: 'Indicações', votacao: 'Votação', apuracao: 'Apuração', cerimonia: 'Cerimônia', encerrado: 'Vencedores',
};
const CHAVE = 'rpga:demo:recolhida';

/** Só na demonstração: trocar de pessoa e de fase sem precisar do mestre. */
export function BarraDemo() {
  const demo = armazemDemo();
  const { fase, prazos } = useConfig();
  const uid = useSessao((s) => s.uid);
  const jogadores = useJogadores();
  const [local, navegar] = useLocation();
  const [recolhida, setRecolhida] = useState(() => ler(CHAVE) === 'sim');
  if (!demo) return null;

  const recolher = (r: boolean) => {
    gravar(CHAVE, r ? 'sim' : 'nao');
    setRecolhida(r);
  };
  /** O prazo da semente já passou; ao voltar uma fase, ele volta junto. */
  const mudarFase = async (f: Fase) => {
    const dias = { indicacoes: 13, votacao: 6, apuracao: 2 }[f as string];
    const chave = f === 'apuracao' ? 'cerimonia' : f;
    if (dias) await api.configurar({ prazos: { ...prazos, [chave]: Date.now() + dias * 86_400_000 } });
    await api.mudarFase(f);
  };
  const assumir = (id: string) => {
    demo.assumirIdentidade(id);
    // Quem está no portal ou na mesa do mestre passa ao céu com a nova pessoa.
    if (local === '/' || local.startsWith('/c/') || (local.startsWith('/mestre') && id !== MESTRE_DEMO)) navegar('/ceu');
  };
  return (
    <Balao rotulo="Demonstração" lado="esquerda" botao={(p) => (
      <button {...p} type="button" className="casca-demo ui-chapa" data-recolhida={recolhida || undefined} aria-label="Demonstração: trocar de pessoa e de fase">
        <Icone nome="jogador" />
        {!recolhida && <span>Demonstração</span>}
      </button>
    )}>
      {(fechar) => (
        <div className="casca-demo-corpo">
          <p>Grupo inventado, dados só neste navegador. Abra duas abas, uma como mestre e outra como jogador, e veja uma mudar a outra.</p>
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
                <button key={f} type="button" aria-pressed={f === fase} onClick={() => { fechar(); void mudarFase(f); }}>{NOME_CURTO[f]}</button>
              ))}
            </div>
          </fieldset>
          <div className="casca-demo-pe">
            <Botao tamanho="p" onClick={() => { demo.reiniciar(); fechar(); avisar({ texto: 'Demonstração reiniciada.' }); }}>Reiniciar</Botao>
            <Botao tamanho="p" variante="sutil" onClick={() => { recolher(!recolhida); fechar(); }}>{recolhida ? 'Mostrar o nome do botão' : 'Deixar o botão menor'}</Botao>
          </div>
        </div>
      )}
    </Balao>
  );
}
