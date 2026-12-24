import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Carta } from '@/carta';
import { ceu } from '@/ceu/contrato';
import { useConfig, useMidia } from '@/nucleo/dados';
import type { Arcano, Indicado, Revelado } from '@/nucleo/tipos';
import { som } from '@/som';
import {
  ABRE, BATIDAS, batidaEm, CONTAGEM, eclipseDe, EMBARALHOU, FECHAM, iniciosDe, JUNTAM, larguraBase, misturar, passagem, type Papel, PLACAR,
  type Pose, posesDaRevelacao, posesDoSuspense, recorteDoDisco, posesDosIndicados, RODA, ROMPE, VIRA_EM,
} from './poses';
import { maoDe } from './mao';
import { montarPlacar, temposDaContagem } from './placar';
import { CEU_DE_PALCO, decorrido, type Passo, useCeuEm, useMarco, usePalcoVivo, useRoteiro } from './tempo';
import { TextoDaRevelacao, TextoDoSuspense, TextoDosIndicados } from './textos';

export type CenaDeMesa = 'indicados' | 'suspense' | 'revelacao';
interface Props { arcano: Arcano; indicados: Indicado[]; cena: CenaDeMesa; desde: number; revelado?: Revelado }

/** Uma mola cega: a cena nova parte de onde as cartas estiverem. */
const COSTURA = 0.9;

/**
 * As mesmas cartas atravessam indicados, suspense e revelação: ficam montadas e só mudam de lugar.
 * O lugar é conta pura de `poses.ts`, pintada a cada quadro fora do React.
 */
export function MesaDasCartas({ arcano, indicados, cena, desde, revelado }: Props) {
  const { w, h, emPe, aoVivo, reduzido } = usePalcoVivo();
  const { titulo } = useConfig();
  const n = indicados.length;
  const mesa = useMemo(() => ({ w, h, emPe, n }), [w, h, emPe, n]);
  const inicios = useMemo(() => iniciosDe(indicados), [indicados]);
  const papeis = useMemo<Papel[]>(() => {
    const venceu = (i: Indicado) => !!revelado?.vencedores[i.id];
    const quantas = Math.max(1, indicados.filter(venceu).length);
    const conta = { sim: 0, nao: 0 };
    return indicados.map((i) => ({ vence: venceu(i), ordem: venceu(i) ? conta.sim++ : conta.nao++, quantas, comPlacar: !!revelado?.placar }));
  }, [indicados, revelado]);

  // ---------- lados e papéis que mudam na hora certa ----------
  const marcos = useMemo(() => {
    if (cena === 'indicados') return inicios.slice(0, n).map((s) => s + VIRA_EM);
    if (cena === 'suspense') return indicados.map((_, i) => 0.12 + i * 0.09);
    return [ROMPE, ROMPE + 0.42, ABRE];
  }, [cena, inicios, indicados, n]);
  const passou = useMarco(desde, marcos);
  const virada = (i: number) => (cena === 'indicados' ? i >= passou : cena === 'suspense' ? i < passou : papeis[i]!.vence ? passou < 1 : passou < 3);
  const emOuro = (i: number) => cena === 'revelacao' && papeis[i]!.vence && passou >= 2;

  // ---------- pintura ----------
  const nos = useRef<(HTMLDivElement | null)[]>([]);
  const atuais = useRef<Pose[]>([]);
  const costura = useRef<{ de: Pose[]; em: number } | null>(null);
  const brilho = useRef<HTMLDivElement>(null);
  const antes = useRef('');
  const batida = useRef(-1);

  useLayoutEffect(() => {
    const chave = `${cena}:${desde}`;
    // Quem acabou de chegar não vê costura: já nasce no lugar.
    if (antes.current && antes.current !== chave && atuais.current.length === n) costura.current = { de: atuais.current.map((p) => ({ ...p })), em: performance.now() };
    antes.current = chave;
    batida.current = batidaEm(decorrido(desde));
    const fim = cena === 'indicados' ? inicios[n]! + 2 : cena === 'suspense' ? Infinity : CONTAGEM + 2;
    let pedido = 0;
    const quadro = () => {
      const agora = decorrido(desde);
      const t = reduzido ? parado(cena, agora, inicios) : agora;
      let k = 1;
      if (costura.current) {
        k = passagem((performance.now() - costura.current.em) / 1000, 0, reduzido ? 0.001 : COSTURA);
        if (k >= 1) costura.current = null;
      }
      for (let i = 0; i < n; i++) {
        const el = nos.current[i];
        if (!el) continue;
        let p = cena === 'indicados' ? posesDosIndicados(t, i, inicios, mesa) : cena === 'suspense' ? posesDoSuspense(t, i, mesa) : posesDaRevelacao(t, i, papeis[i]!, mesa);
        const de = costura.current?.de[i];
        if (de) p = misturar(de, p, k);
        const velha = atuais.current[i];
        if (reduzido && velha && Math.hypot(velha.x - p.x, velha.y - p.y) > 6) el.animate([{ opacity: 0 }, { opacity: p.luz }], { duration: 420 });
        atuais.current[i] = p;
        el.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,0) rotate(${p.giro.toFixed(2)}deg) scale(${p.escala.toFixed(4)})`;
        el.style.opacity = p.luz.toFixed(3);
        el.style.visibility = p.luz < 0.004 ? 'hidden' : '';
        el.style.zIndex = String(p.z);
        const recorte = recorteDoDisco(p, mesa);
        if (el.style.maskImage !== recorte) el.style.maskImage = recorte;
      }
      if (cena === 'suspense') {
        const b = batidaEm(agora);
        if (b > batida.current) {
          batida.current = b;
          const forca = 0.35 + 0.65 * passagem(BATIDAS[b]!, 3, 26);
          if (agora - BATIDAS[b]! < 0.4) {
            brilho.current?.animate([{ opacity: 0, transform: 'scale(0.94)' }, { opacity: 0.75 * forca, transform: 'scale(1)', offset: 0.18 }, { opacity: 0, transform: 'scale(1.1)' }], { duration: 560, easing: 'ease-out' });
            if (aoVivo) som.tocar('batida', { volume: 0.45 + 0.55 * forca });
          }
        }
      }
      if (agora < fim || costura.current) pedido = requestAnimationFrame(quadro);
    };
    quadro();
    return () => cancelAnimationFrame(pedido);
  }, [cena, desde, mesa, inicios, papeis, n, reduzido, aoVivo]);

  // ---------- som e céu ----------
  const lado = (i: number) => (n > 1 ? (i / (n - 1)) * 1.2 - 0.6 : 0);
  const passos = useMemo<Passo[]>(() => {
    const mao = maoDe(arcano, titulo);
    if (cena === 'indicados') {
      return indicados.flatMap((_, i): Passo[] => [
        [inicios[i]!, () => som.tocar('distribuir', { frase: { i, n, ...mao }, lado: 0.3 })],
        [inicios[i]! + VIRA_EM, () => som.tocar('virar', { frase: { i, n, ...mao }, lado: -0.3 })],
      ]).concat([[inicios[n]!, () => som.tocar('distribuir', { volume: 0.7 })]]);
    }
    if (cena === 'suspense') {
      return [
        // Fecham sem nota: a melodia dos indicados acabou, e o silêncio já é do suspense.
        ...indicados.map((_, i): Passo => [0.12 + i * 0.09, () => som.tocar('virar', { lado: lado(i), volume: 0.7 })]),
        ...[0, 1, 2, 3].map((c): Passo => [JUNTAM + (c * (EMBARALHOU - JUNTAM)) / 4, () => som.tocar('embaralhar', { volume: 0.8 })]),
        [EMBARALHOU, () => som.tocar('pousar', { volume: 0.9 })],
      ];
    }
    const centro = () => {
      const e = eclipseDe(mesa);
      return { x: e.x * w, y: e.y * h };
    };
    const placar = revelado?.placar ? montarPlacar(indicados, revelado) : null;
    const conta = placar && temposDaContagem(placar);
    const maior = (qual: 'primeiras' | 'segundas') => Math.max(0, ...placar!.linhas.map((l) => l.escolhas?.[qual] ?? 0));
    const [np, ns] = placar ? [maior('primeiras'), maior('segundas')] : [0, 0];
    const contagem: Passo[] = !conta ? [[PLACAR + 6, () => ceu.efeito({ tipo: 'chuva', ms: 2500 })]] : [
      ...Array.from({ length: np }, (_, k): Passo => [conta.primeira(k), () => som.tocar('conta', { frase: { i: k, n: np + ns, ...mao } })]),
      ...Array.from({ length: ns }, (_, k): Passo => [conta.segunda(k), () => som.tocar('conta', { frase: { i: np + k, n: np + ns, ...mao } })]),
      [conta.troca, () => {
        // A linha da contagem fica em aberto na última escolha; quem resolve é a ordem final.
        if (placar.efeito === 'viraram') som.tocar('revelacao', { volume: 0.55 });
        else som.tocar('acender', { frase: { i: 0, n: 1, ...mao } });
        ceu.efeito({ tipo: 'chuva', ms: placar.efeito ? 4000 : 2500 });
      }],
    ];
    return [
      [ROMPE - 0.05, () => som.tocar('revelacao')],
      [ROMPE, () => ceu.efeito({ tipo: 'explosao', ...centro(), cor: '#ffd27a', forca: mesa.emPe ? 1.3 : 2 })],
      [ROMPE + 0.25, () => ceu.efeito({ tipo: 'explosao', ...centro(), cor: arcano.tintas.papel, forca: mesa.emPe ? 0.9 : 1.4 })],
      [ABRE - 0.3, () => som.tocar('fanfarra')],
      [ABRE, () => ceu.efeito({ tipo: 'chuva', ms: 7000 })],
      ...contagem,
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cena, indicados, inicios, n, mesa, arcano, revelado, titulo]);
  useRoteiro(desde, passos, aoVivo);

  const eclipseEm = eclipseDe(mesa);
  useCeuEm(desde, cena === 'indicados'
    ? [[0, { ...CEU_DE_PALCO, veu: 0.62, eclipseEm }]]
    : cena === 'suspense'
      ? [[0, { ...CEU_DE_PALCO, veu: 0.3, energia: 0.1, eclipseEm }], [1.6, { eclipse: 1, veu: 0.1 }], [12, { energia: 0.35 }], [30, { energia: 0.6 }]]
      : [[0, { ...CEU_DE_PALCO, eclipse: 1, veu: 0, energia: 0.2, eclipseEm }], [ROMPE - 0.02, { eclipse: 0, energia: 1 }], [ABRE + 0.2, { veu: 0.55, energia: 0.5 }], [PLACAR + 4, { energia: 0.25 }]],
  aoVivo);
  useEffect(() => {
    if (!aoVivo) return;
    if (cena !== 'revelacao') return som.ambiente(cena === 'suspense' ? 'suspense' : 'aurora');
    const falta = ABRE - decorrido(desde);
    if (falta <= 0) return som.ambiente('triunfo');
    // O silêncio antes do golpe faz metade do trabalho.
    som.ambiente('silencio');
    const t = setTimeout(() => som.ambiente('triunfo'), falta * 1000);
    return () => clearTimeout(t);
  }, [cena, desde, aoVivo]);

  const c = larguraBase(mesa);
  return (
    <>
      {cena !== 'indicados' && <div ref={brilho} className="cer-coracao" style={{ left: `${eclipseEm.x * 100}%`, top: `${eclipseEm.y * 100}%` }} />}
      <div className="cer-mesa">
        {indicados.map((x, i) => (
          <div key={x.id} ref={(el) => void (nos.current[i] = el)} className="cer-mesa-carta" style={{ width: c, height: (c * 12) / 7, margin: `${(-c * 6) / 7}px 0 0 ${-c / 2}px` }}>
            <CartaDoIndicado arcano={arcano} indicado={x} largura={c} virada={virada(i)} ouro={emOuro(i)} apagada={cena === 'revelacao' && !papeis[i]!.vence && passou >= 3} />
          </div>
        ))}
      </div>
      {cena === 'indicados' && <TextoDosIndicados key={desde} arcano={arcano} indicados={indicados} inicios={inicios} desde={desde} mesa={mesa} />}
      {cena === 'suspense' && <TextoDoSuspense key={desde} arcano={arcano} quantas={indicados.length} desde={desde} />}
      {cena === 'revelacao' && revelado && <TextoDaRevelacao key={desde} arcano={arcano} indicados={indicados} revelado={revelado} desde={desde} mesa={mesa} />}
    </>
  );
}

/** Movimento reduzido: o mesmo roteiro em quadros parados, com fusão entre um e outro. */
function parado(cena: CenaDeMesa, t: number, inicios: number[]): number {
  if (cena === 'indicados') {
    const n = inicios.length - 1;
    if (t >= inicios[n]!) return inicios[n]! + 3;
    for (let i = n - 1; i >= 0; i--) if (t >= inicios[i]!) return inicios[i]! + 1.4;
    return 0;
  }
  if (cena === 'suspense') return t < FECHAM ? 0 : t < EMBARALHOU ? JUNTAM : RODA + 3;
  return t < 0.6 ? 0 : t < ROMPE ? 1.2 : t < ABRE ? ABRE : t < PLACAR ? PLACAR - 1.2 : t < CONTAGEM ? PLACAR + 1 : CONTAGEM + 3;
}

function CartaDoIndicado({ arcano, indicado, largura, virada, ouro, apagada }: { arcano: Arcano; indicado: Indicado; largura: number; virada: boolean; ouro: boolean; apagada: boolean }) {
  const imagem = useMidia(indicado.midiaId);
  const carta = useMemo(() => ({ nome: indicado.nome, origem: indicado.origem, imagem }), [indicado.nome, indicado.origem, imagem]);
  return (
    <Carta arcano={arcano} indicado={carta} largura={`${largura}px`} sizes={`${largura}px`} virada={virada} vencedora={ouro} apagada={apagada} prioridade comSom={false}
      rotulo={virada ? 'Carta virada para baixo' : undefined} />
  );
}
