import './sorte.css';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Carta } from '@/carta';
import { gravar, ler } from '@/casca/guardado';
import { agora } from '@/casca/prazo';
import { ceu } from '@/ceu/contrato';
import { api } from '@/nucleo/api';
import { useCartasAbertas, useConfig, useJogadores, useTodosArcanos } from '@/nucleo/dados';
import { jaDefinida } from '@/nucleo/regras';
import type { Arcano, Jogador } from '@/nucleo/tipos';
import { som } from '@/som';
import { Botao, Folha, Sigilo, useMovimentoReduzido } from '@/ui';
import { useRespirar } from '@/ui/respirar';
import { useCoberta } from '@/virada/estado';
import { Dado } from './Dado';
import { falaDoDado, PRESSAGIOS } from './pressagios';
import { ateAmanha, dadoDe, diaDaMesa, guardarVisitas, lerVisitas, somarVisita, type Sorte, sorteDe } from './sorte';

/** O dia da mesa, que vira sozinho com a página aberta. */
function useDia(): number {
  const [dia, setDia] = useState(() => diaDaMesa(agora()));
  useEffect(() => {
    const t = setTimeout(() => setDia(diaDaMesa(agora())), ateAmanha(agora()) + 500);
    return () => clearTimeout(t);
  }, [dia]);
  return dia;
}

const RESPIRO = 3600;
const BALANCO: Keyframe[] = [{ transform: 'rotate(-3deg)', easing: 'ease-in-out' }, { transform: 'translateY(-4px) rotate(2deg)', easing: 'ease-in-out' }, { transform: 'rotate(-3deg)' }];
const CLARAO: Keyframe[] = [{ opacity: 0.45, easing: 'ease-in-out' }, { opacity: 1, easing: 'ease-in-out' }, { opacity: 0.45 }];

/** A carta que espera no canto do mapa: de costas até ser aberta, e depois com o número do dia. */
export function CartaDoDia({ quem, aoEntrar }: { quem: string; aoEntrar: ((arcanoId: string) => void) | null }) {
  const dia = useDia();
  // Todas as cartas, até a que o mestre desligou: a sorte não muda porque uma categoria saiu.
  const arcanos = useTodosArcanos();
  const baralho = useMemo(() => arcanos.map((a) => a.id), [arcanos]);
  const chave = `rpga:sorte:${quem}`;
  const [visitas, setVisitas] = useState(() => lerVisitas(ler(chave)));
  const [aberta, setAberta] = useState(false);
  const [ritual, setRitual] = useState(false);
  const [respiro, halo] = [useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)];
  // A mesa só vê o dado de quem já tirou a carta. Quem abriu e ficou sem rede avisa na próxima vez.
  const { abertas, carregando } = useCartasAbertas();
  const falta = visitas?.dia === dia && !carregando && quem !== 'mestre' && diaDaMesa(abertas[quem] ?? 0) !== dia;
  useEffect(() => {
    if (falta) api.abrirCarta(quem).catch(() => {});
  }, [falta, quem]);
  const espera = !useCoberta() && !!baralho.length && visitas?.dia !== dia;
  useRespirar(respiro, BALANCO, RESPIRO, espera);
  useRespirar(halo, CLARAO, RESPIRO, espera);
  if (!baralho.length) return null;
  const sorte = sorteDe(quem, dia, baralho);
  const arcano = arcanos.find((a) => a.id === sorte.carta)!;
  const vista = visitas?.dia === dia;
  const abrir = () => {
    setRitual(!vista);
    setAberta(true);
    if (vista) return som.tocar('toque');
    som.tocar('distribuir');
    const v = somarVisita(visitas, dia);
    setVisitas(v);
    gravar(chave, guardarVisitas(v));
  };
  return (
    <>
      <button type="button" className="sorte-canto" data-obstaculo="" data-sem-arrasto="" data-vista={vista || undefined} onClick={abrir}
        aria-label={vista ? `A sua carta de hoje: ${arcano.nome}, d20 ${sorte.dado}` : 'Abrir a sua carta de hoje'}>
        {!vista && <span ref={halo} className="sorte-halo" />}
        <span ref={respiro} className="sorte-respira"><Carta key={dia} arcano={arcano} virada={!vista} largura="var(--sorte-carta)" sizes="80px" rotulo="" comSom={false} /></span>
        {vista ? <b aria-hidden="true">{sorte.dado}</b> : <span className="sorte-nome" aria-hidden="true">Carta do dia</span>}
      </button>
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} titulo="A sua carta de hoje" posicao="palco" tamanho="g">
        <Leitura key={`${dia}:${ritual}`} quem={quem} dia={dia} arcano={arcano} sorte={sorte} seguidos={visitas?.seguidos ?? 1} ritual={ritual}
          aoEntrar={aoEntrar && (() => { setAberta(false); aoEntrar(arcano.id); })} />
      </Folha>
    </>
  );
}

const VIRA = 900, FALA = 1700;

function Leitura({ quem, dia, arcano, sorte, seguidos, ritual, aoEntrar }: {
  quem: string; dia: number; arcano: Arcano; sorte: Sorte; seguidos: number; ritual: boolean; aoEntrar: (() => void) | null;
}) {
  const reduzido = useMovimentoReduzido();
  const { fase } = useConfig();
  /** 0 de costas, 1 virou, 2 falou e o dado rola, 3 tudo à vista. */
  const [passo, setPasso] = useState(ritual ? 0 : 3);
  useEffect(() => {
    if (!ritual) return;
    const ts = [setTimeout(() => setPasso(1), reduzido ? 250 : VIRA), setTimeout(() => setPasso(2), reduzido ? 600 : VIRA + FALA)];
    return () => ts.forEach(clearTimeout);
  }, [ritual, reduzido]);
  const pressagio = PRESSAGIOS[arcano.id]?.[sorte.pressagio] ?? '';
  const parou = () => {
    setPasso(3);
    if (sorte.dado !== 20) return;
    som.tocar('revelacao', { volume: 0.5 });
    ceu.efeito({ tipo: 'chuva', ms: 2600 });
  };
  const abre = { initial: reduzido ? { opacity: 0 } : { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { type: 'spring', stiffness: 160, damping: 22 } } as const;
  return (
    <div className="sorte-leitura" data-passo={passo}>
      <div className="sorte-carta">
        <Carta arcano={arcano} virada={passo === 0} interativa largura="var(--sorte-grande)" prioridade vencedora={passo === 3 && sorte.dado === 20} />
      </div>
      <div className="sorte-texto">
        {passo >= 1 && <motion.p {...abre} transition={{ ...abre.transition, delay: ritual && !reduzido ? 0.75 : 0 }} className="sorte-pressagio">{pressagio}</motion.p>}
        {passo >= 2 && (
          <motion.div {...abre} className="sorte-rolagem">
            <Dado numero={sorte.dado} rolar={ritual} aoParar={parou} />
            <p aria-live="polite">{passo === 3 && falaDoDado(sorte.dado)}</p>
          </motion.div>
        )}
        <AnimatePresence>
          {passo === 3 && (
            <motion.div key="mesa" {...abre} transition={{ ...abre.transition, delay: ritual ? 0.5 : 0 }} className="sorte-pe">
              <Mesa quem={quem} dia={dia} />
              {aoEntrar && !(fase === 'indicacoes' && jaDefinida(arcano)) && arcano.ativo && (
                <div className="sorte-acoes">
                  <Botao onClick={aoEntrar}>{fase === 'votacao' ? 'Ver os indicados' : 'Indicar'} em {arcano.titulo}</Botao>
                </div>
              )}
              <p className="sorte-volta">{seguidos > 1 ? `${seguidos} dias seguidos. ` : ''}Amanhã tem outra.</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** A sorte de cada um hoje, da maior à menor. Quem ainda não abriu a carta fica no fim, sem o número. */
function Mesa({ quem, dia }: { quem: string; dia: number }) {
  const jogadores = useJogadores();
  const { abertas } = useCartasAbertas();
  const mesa = useMemo(() => jogadores.map((j): [Jogador, number] => [j, j.id === quem || diaDaMesa(abertas[j.id] ?? 0) === dia ? dadoDe(j.id, dia) : 0]).sort((a, b) => b[1] - a[1] || a[0].nome.localeCompare(b[0].nome)), [jogadores, abertas, quem, dia]);
  if (mesa.length < 2) return null;
  return (
    <div className="sorte-mesa">
      <h3>A sorte da mesa hoje</h3>
      <ul>
        {mesa.map(([j, n]) => (
          <li key={j.id} data-eu={j.id === quem || undefined} data-n={n === 20 ? 'vinte' : n === 1 ? 'um' : n ? undefined : 'nada'} title={n ? undefined : `${j.nome} ainda não tirou a carta de hoje`}>
            <Sigilo indice={j.sigilo} tamanho="2rem" /><b>{n || <><span aria-hidden="true">?</span><span className="so-leitor">ainda não tirou</span></>}</b><span>{j.nome.split(' ')[0]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
