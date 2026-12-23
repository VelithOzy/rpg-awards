import { useEffect, useState } from 'react';
import { conta, Vazio } from '@/mestre/pecas';
import { avisar, Botao, Carregando } from '@/ui';
import { atelie, useMesaDoOraculo } from './atelie';
import { Caminhos } from './Caminhos';
import { Constelacoes, type Momento } from './Constelacoes';
import { Mesa } from './MesaDoOraculo';
import type { Leitura } from './modelo';
import { useLeitor } from './useLeitor';
import './oraculo.css';

const TUDO = { tipo: 'tudo' } as const;

export default function Oraculo() {
  const mesa = useMesaDoOraculo();
  const [nova, setNova] = useState(false);
  if (mesa.carregando) return <div className="mestre-espera"><Carregando texto="Abrindo o Oráculo" /></div>;
  if (!mesa.entrada.indicacoes.length)
    return <Vazio icone="olho" titulo="O Oráculo ainda não tem o que ler">Quando as indicações chegarem, ele junta as que falam da mesma coisa e prepara os candidatos de cada categoria.</Vazio>;
  if (mesa.leitura && !nova) return <Mesa mesa={mesa} aoLerDeNovo={() => setNova(true)} />;
  return <Teatro mesa={mesa} aoAbrir={() => setNova(false)} aoVoltar={mesa.leituras.length ? () => setNova(false) : undefined} aoComecar={() => setNova(true)} />;
}

function Teatro({ mesa, aoAbrir, aoVoltar, aoComecar }: { mesa: ReturnType<typeof useMesaDoOraculo>; aoAbrir: () => void; aoVoltar?: () => void; aoComecar: () => void }) {
  const [feita, setFeita] = useState<Leitura | null>(null);
  const [momento, setMomento] = useState<Momento>('soltas');
  const { entrada } = mesa;
  const leitor = useLeitor(TUDO, entrada, null, ({ leitura, aviso }) => {
    // Segura o teatro na tela: gravar faz a mesa existir, e ela tomaria o lugar.
    aoComecar();
    setFeita(leitura);
    setMomento('juntas');
    void atelie.comecar(leitura);
    if (aviso) avisar({ tipo: 'erro', texto: aviso, duracao: 0 });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  const p = leitor.progresso;
  const agora: Momento = feita ? momento : p ? 'lendo' : 'soltas';
  useEffect(() => {
    if (momento !== 'juntas') return;
    const pular = (e: KeyboardEvent) => e.key === 'Escape' && setMomento('prontas');
    addEventListener('keydown', pular);
    return () => removeEventListener('keydown', pular);
  }, [momento]);
  const total = entrada.indicacoes.length;
  const grupos = feita ? Object.values(feita.arcanos).reduce((s, a) => s + a.grupos.length, 0) : 0;
  const duvidas = feita ? Object.values(feita.arcanos).reduce((s, a) => s + a.aConferir.length, 0) : 0;
  const categorias = new Set(entrada.indicacoes.map((i) => i.arcanoId)).size;
  return (
    <div className="oraculo" data-hora="meianoite" data-momento={agora}>
      <div className="oraculo-ceu">
        <Constelacoes arcanos={mesa.arcanos} indicacoes={entrada.indicacoes} leitura={feita} momento={agora} progresso={p && p.total ? p.feitas / p.total : 0} aoTerminar={() => setMomento('prontas')} />
        <div className="oraculo-fala" aria-live="polite">
          {agora === 'juntas' ? <Botao variante="sutil" onClick={() => setMomento('prontas')}>Pular</Botao>
            : agora === 'prontas' ? (
              <div className="oraculo-fim">
                <h1>{conta(grupos, 'candidato', 'candidatos')}</h1>
                <p>saíram de {conta(total, 'indicação', 'indicações')} em {conta(categorias, 'categoria', 'categorias')}. {duvidas ? `${conta(duvidas, 'ficou', 'ficaram')} para você conferir.` : 'Nada ficou de fora.'}</p>
                <Botao variante="principal" tamanho="g" data-foco-inicial onClick={aoAbrir}>Abrir a mesa</Botao>
              </div>
            ) : (
              <div>
                <h1>Oráculo</h1>
                <p>{conta(total, 'indicação chegou', 'indicações chegaram')}. O Oráculo junta as que falam da mesma coisa. Nada some, e a última palavra é sua.</p>
                {aoVoltar && !p && <Botao variante="sutil" icone="voltar" onClick={aoVoltar}>Voltar à leitura anterior</Botao>}
              </div>
            )}
        </div>
      </div>
      {!feita && <Caminhos escopo={TUDO} tudo={entrada} leitura={null} leitor={leitor} />}
    </div>
  );
}
