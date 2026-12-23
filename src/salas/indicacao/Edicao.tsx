import { useEffect, useRef, useState } from 'react';
import { api } from '@/nucleo/api';
import { useConfig } from '@/nucleo/dados';
import type { Arcano, Indicacao, ItemElenco } from '@/nucleo/tipos';
import { som } from '@/som';
import { avisar, Botao, Icone } from '@/ui';
import { Formulario } from './Formulario';
import { comoTexto, mesmaCoisa, oQueFalta, paraNova, reabrir } from './modelo';
import { useRascunho } from './rascunho';
import { copiar, mensagemDe } from './util';

/** Edita no lugar onde a indicação está. Sair no meio guarda o que foi escrito. */
export function Edicao({ indicacao, arcano, elenco, aoFechar }: { indicacao: Indicacao; arcano: Arcano; elenco: ItemElenco[]; aoFechar: () => void }) {
  const aberta = useConfig().fase === 'indicacoes';
  const [inicio] = useState(() => reabrir(indicacao, arcano.alvo, elenco));
  const { forma } = inicio;
  const { escrita, mudar, limpar } = useRascunho(indicacao.jogadorId, `edicao:${indicacao.id}`, () => inicio.escrita);
  const [gravando, setGravando] = useState(false);
  const [falta, setFalta] = useState<ReturnType<typeof oQueFalta>>(null);
  const [falha, setFalha] = useState('');
  const raiz = useRef<HTMLFormElement>(null);

  useEffect(() => {
    // Só textarea recebe o foco: a busca abriria a lista por cima de tudo.
    const alvo = raiz.current?.querySelector<HTMLElement>('textarea') ?? raiz.current;
    alvo?.focus({ preventScroll: true });
    if (alvo instanceof HTMLTextAreaElement) alvo.setSelectionRange(alvo.value.length, alvo.value.length);
    raiz.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  const nova = paraNova(escrita, forma, elenco);
  const mudou = !mesmaCoisa(nova, paraNova(inicio.escrita, forma, elenco));
  const fechar = () => {
    limpar();
    aoFechar();
  };
  const salvar = async () => {
    if (gravando) return;
    const f = oQueFalta(escrita, forma, elenco);
    setFalta(f);
    if (f) return som.tocar('erro');
    if (!mudou) return fechar();
    setGravando(true);
    setFalha('');
    try {
      await api.editarIndicacao(indicacao, nova);
      som.tocar('sussurro', { volume: 0.6 });
      avisar({ texto: 'Mudança salva.', chave: 'edicao' });
      fechar();
    } catch (erro) {
      som.tocar('erro');
      setFalha(mensagemDe(erro));
      setGravando(false);
    }
  };
  return (
    <form ref={raiz} className="edicao" tabIndex={-1} aria-label="Editar indicação" noValidate
      onSubmit={(e) => { e.preventDefault(); void salvar(); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur();
          setTimeout(() => raiz.current?.requestSubmit());
        } else if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault();
          if (!mudou) fechar();
        }
      }}>
      <Formulario arcano={arcano} forma={forma} escrita={escrita} aoMudar={mudar} elenco={elenco} falta={falta} editando />
      {falha && <p className="sussurro-falha" role="alert"><Icone nome="alerta" />{falha} O texto continua aqui.</p>}
      {!aberta && <p className="sussurro-falha" role="alert"><Icone nome="cadeado" />As indicações fecharam antes de salvar. Vale o que estava anotado; copie se quiser guardar.</p>}
      <div className="edicao-pe">
        <Botao variante="sutil" onClick={fechar}>{mudou ? 'Deixar como estava' : 'Fechar'}</Botao>
        {aberta ? <Botao type="submit" variante="principal" gravando={gravando}>Salvar mudança</Botao>
          : <Botao icone="copiar" onClick={() => void copiar(comoTexto(nova, arcano.titulo))}>Copiar texto</Botao>}
      </div>
    </form>
  );
}
