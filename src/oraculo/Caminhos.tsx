import { useMemo, useRef, useState } from 'react';
import { conta, copiar } from '@/mestre/pecas';
import { AreaTexto, Botao, Campo, Carregando, Icone } from '@/ui';
import { estimar, useChave } from './claude';
import { gerarTexto, type RespostaLida } from './colar';
import { type Escopo, recortar } from './ler';
import type { Entrada, Leitura } from './modelo';
import type { Leitor } from './useLeitor';

const dolar = (v: number) => `US$ ${v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Os três jeitos de ler. Mesmo resultado, mesma conferência. */
export function Caminhos({ escopo, tudo, leitura, leitor }: { escopo: Escopo; tudo: Entrada; leitura: Leitura | null; leitor: Leitor }) {
  const recorte = useMemo(() => recortar(escopo, tudo, leitura), [escopo, tudo, leitura]);
  const quantas = recorte.indicacoes.length;
  const { progresso, erro } = leitor;
  if (progresso) return <Andamento leitor={leitor} />;
  const falha = (onde: string) => erro?.onde === onde && <p className="caminho-erro" role="alert"><Icone nome="alerta" />{erro.texto}</p>;
  return (
    <div className="caminhos">
      <section>
        <h3>Aqui mesmo</h3>
        <p>Compara palavras, apelidos e nomes do Elenco. É na hora, de graça, e nada sai deste navegador.</p>
        <Botao variante="principal" icone="olho" disabled={!quantas} onClick={leitor.local}>Agrupar {conta(quantas, 'indicação', 'indicações')}</Botao>
        {falha('local')}
      </section>
      <PeloClaude recorte={recorte} leitura={escopo.tipo === 'novas' ? leitura : null} leitor={leitor}>{falha('claude')}</PeloClaude>
      <PorFora recorte={recorte} leitura={escopo.tipo === 'novas' ? leitura : null} leitor={leitor}>{falha('colar')}</PorFora>
    </div>
  );
}

function PeloClaude({ recorte, leitura, leitor, children }: { recorte: Entrada; leitura: Leitura | null; leitor: Leitor; children: React.ReactNode }) {
  const chave = useChave((s) => s.chave);
  const custo = useMemo(() => estimar(recorte, leitura ?? undefined), [recorte, leitura]);
  const estranha = chave.trim() && !chave.trim().startsWith('sk-ant-');
  return (
    <section>
      <h3>Com o Claude</h3>
      <p>Entende apelido, ironia e a mesma cena contada de outro jeito. Sai entre {dolar(custo.de)} e {dolar(custo.ate)} na sua conta{custo.partes > 1 ? `, em ${custo.partes} partes` : ''}.</p>
      <form onSubmit={(e) => { e.preventDefault(); void leitor.claude(); }}>
        <Campo rotulo="Chave da API da Anthropic" type="password" autoComplete="off" spellCheck={false} data-1p-ignore="" data-lpignore="true" placeholder="sk-ant-..." valor={chave} aoMudar={(v) => useChave.setState({ chave: v })}
          erro={estranha ? 'Uma chave da Anthropic começa por sk-ant-.' : null} />
        <Botao type="submit" icone="estrela" disabled={!chave.trim() || !recorte.indicacoes.length}>Ler com o Claude</Botao>
      </form>
      {children}
      <details>
        <summary>O que sai daqui</summary>
        <p>Vão os textos das indicações e os nomes do Elenco, sem dizer quem indicou. A Anthropic guarda o pedido por 30 dias. A chave fica só na memória desta aba e some ao recarregar. Crie uma em console.anthropic.com, com limite de gasto.</p>
      </details>
    </section>
  );
}

function PorFora({ recorte, leitura, leitor, children }: { recorte: Entrada; leitura: Leitura | null; leitor: Leitor; children: React.ReactNode }) {
  const [resposta, setResposta] = useState('');
  const [copiado, setCopiado] = useState(false);
  const naMao = useRef<RespostaLida['pedido'] | undefined>(undefined);
  const levar = async () => {
    const { texto, pedido } = gerarTexto(recorte, leitura ?? undefined);
    naMao.current = pedido;
    await copiar(texto, 'Pedido copiado. Cole em qualquer IA');
    setCopiado(true);
  };
  return (
    <section>
      <h3>Copiar e colar</h3>
      <p>Leve o pedido a qualquer IA que você já usa e traga a resposta de volta. O pedido não diz quem indicou.</p>
      <Botao icone="copiar" disabled={!recorte.indicacoes.length} onClick={() => void levar()}>{copiado ? 'Copiar o pedido de novo' : 'Copiar o pedido'}</Botao>
      <AreaTexto rotulo="Resposta da IA" linhas={copiado ? 4 : 2} linhasMaximas={7} valor={resposta} aoMudar={setResposta} placeholder="Cole aqui a resposta inteira" />
      {children}
      <Botao disabled={!resposta.trim()} onClick={() => leitor.colar(resposta, naMao.current)}>Ler a resposta</Botao>
    </section>
  );
}

export function Andamento({ leitor }: { leitor: Leitor }) {
  const p = leitor.progresso!;
  return (
    <div className="andamento" role="status">
      <Carregando tamanho="2.5rem" />
      <div>
        <strong>{p.fase === 'lendo' ? 'Claude está lendo tudo antes de responder' : `${p.feitas} de ${conta(p.total, 'indicação', 'indicações')} no lugar`}</strong>
        <span>{p.partes > 1 ? `Parte ${p.parte} de ${p.partes}. ` : ''}{p.fase === 'lendo' ? 'Pode levar um ou dois minutos. Deixe esta aba aberta.' : 'Falta pouco.'}</span>
      </div>
      <Botao variante="sutil" onClick={leitor.cancelar}>Cancelar leitura</Botao>
    </div>
  );
}
