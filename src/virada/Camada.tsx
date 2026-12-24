import { motion } from 'motion/react';
import { Component, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ceu } from '@/ceu/contrato';
import { som } from '@/som';
import { Botao } from '@/ui';
import { anotarQuebra, buscarTela, telaPronta, viradaQuebrou } from './estado';
import { FALAS, tituloDe } from './falas';
import type { PropsDaVirada } from './Virada';

/** Quanto se espera pela tela antes de contar só com a frase. */
const PACIENCIA = 5000;

/** A tela da virada quando ela está à mão; a frase simples se não chegar ou quebrar. Ninguém fica preso. */
export function Camada(p: PropsDaVirada) {
  const { cena, jaTrocou } = p;
  const [Tela, setTela] = useState(() => telaPronta()?.Virada ?? null);
  const [simples, setSimples] = useState(viradaQuebrou);
  useEffect(() => {
    if (Tela || simples) return;
    let vivo = true;
    const desistir = () => vivo && setSimples(true);
    const t = setTimeout(desistir, PACIENCIA);
    buscarTela().then((m) => vivo && setTela(() => m.Virada), desistir);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [Tela, simples]);
  // Enquanto ela baixa, o céu segura a hora que a pessoa deixou.
  const segura = !Tela && !simples && jaTrocou ? cena.roteiro.horaDe : null;
  useLayoutEffect(() => {
    if (!segura) return;
    ceu.ajustar({ horaForcada: segura });
    return () => ceu.ajustar({ horaForcada: null });
  }, [segura]);

  const falhar = (erro: unknown) => {
    anotarQuebra(erro);
    setSimples(true);
    p.aoFalhar(erro);
  };
  if (simples) return <Frase {...p} />;
  return Tela && <Limite aoFalhar={falhar}><Tela {...p} aoFalhar={falhar} /></Limite>;
}

class Limite extends Component<{ children: ReactNode; aoFalhar: (erro: unknown) => void }, { caiu: boolean }> {
  override state = { caiu: false };
  static getDerivedStateFromError() {
    return { caiu: true };
  }
  override componentDidCatch(erro: Error) {
    this.props.aoFalhar(erro);
  }
  override render() {
    return this.state.caiu ? null : this.props.children;
  }
}

/** Sem canvas, sem peça: o título, o texto e o botão. */
function Frase({ cena, perda, acao, recusa, espera, aoFechar, aoPousar }: PropsDaVirada) {
  const { para } = cena.roteiro;
  const botao = useRef<HTMLButtonElement>(null);
  const vivo = useRef({ aoFechar, aoPousar });
  vivo.current = { aoFechar, aoPousar };
  useEffect(() => {
    som.tocar('gongo', { volume: 0.7 });
    ceu.efeito({ tipo: 'cadente' });
    botao.current?.focus({ preventScroll: true });
    const t = setTimeout(() => vivo.current.aoPousar(), 420);
    return () => {
      clearTimeout(t);
      if (cena.foco?.isConnected) cena.foco.focus({ preventScroll: true });
    };
  }, [cena]);
  // O chamado espera resposta; a passagem comum segue sozinha.
  useEffect(() => {
    if (espera) return;
    const t = setTimeout(() => vivo.current.aoFechar(false), 8500);
    return () => clearTimeout(t);
  }, [espera]);
  return (
    <motion.div className="casca-frase" role="alertdialog" aria-modal="true" aria-labelledby="casca-frase-t" aria-describedby="casca-frase-d"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.45 } }} transition={{ duration: 0.8 }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        e.preventDefault();
        aoFechar(false);
      }}>
      <h2 id="casca-frase-t">{tituloDe(para)}</h2>
      <p id="casca-frase-d">{perda ?? FALAS[para].texto}</p>
      <div>
        <Botao ref={botao} variante="principal" tamanho="g" onClick={() => aoFechar(true)}>{acao}</Botao>
        {recusa && <Botao variante="sutil" onClick={() => aoFechar(false)}>{recusa}</Botao>}
      </div>
    </motion.div>
  );
}
