import { useEffect, useMemo, useRef, useState } from 'react';
import { ceu } from '@/ceu/contrato';
import { armazem } from '@/nucleo/armazem';
import { useConfig, useJogadores, usePresentes } from '@/nucleo/dados';
import { anunciar } from '@/nucleo/nome';
import { useSessao } from '@/nucleo/sessao';
import type { Jogador } from '@/nucleo/tipos';
import { som } from '@/som';
import { Contagem, Sigilo } from '@/ui';
import { useCaber } from '../letra';
import { baixo } from '../poses';
import { CEU_DE_PALCO, useCeuEm, usePalcoVivo } from '../tempo';

/** Uma corrente em ziguezague, como a cauda do dragão: cabe de 1 a 20 pessoas sem nome sobre nome. `rente`: sem altura para três fileiras. */
export function correnteDe(n: number, emPe: boolean, rente = false): { x: number; y: number }[] {
  const colunas = emPe ? (n > 12 ? 4 : 3) : n <= 8 ? n : n <= 14 || rente ? Math.ceil(n / 2) : Math.ceil(n / 3);
  const linhas = Math.ceil(n / colunas);
  const pontos = Array.from({ length: n }, (_, i) => {
    const l = Math.floor(i / colunas);
    const naLinha = l === linhas - 1 ? n - l * colunas : colunas;
    const k = i - l * colunas;
    const c = l % 2 ? naLinha - 1 - k : k;
    const onda = Math.sin(c * 1.35 + l * 2.1) * (emPe ? (n > 12 ? (rente ? 0 : 0.08) : rente ? 0.06 : 0.16) : linhas < 2 ? 0.3 : rente ? 0.08 : 0.2);
    return { x: (c + 0.5 + (colunas - naLinha) / 2) / colunas, y: (l + 0.5 + onda) / linhas };
  });
  if (linhas < 2) return pontos;
  // Com mais de uma fileira, a corrente usa a altura toda: num celular baixo, cada pixel separa um nome do brasão seguinte.
  const [topo, fundo] = [Math.min(...pontos.map((p) => p.y)), Math.max(...pontos.map((p) => p.y))];
  return pontos.map((p) => ({ x: p.x, y: (p.y - topo) / (fundo - topo) }));
}

export function Antessala({ desde }: { desde: number }) {
  const { aoVivo, w, h, emPe } = usePalcoVivo();
  const { titulo, fase, agenda } = useConfig();
  const jogadores = useJogadores();
  const presentes = usePresentes();
  const lista = useMemo(() => jogadores.filter((j) => j.nome), [jogadores]);
  const chegaram = lista.filter((j) => presentes.includes(j.id));
  const rente = emPe ? h < 700 : baixo({ w, h, emPe });
  const lugares = useMemo(() => correnteDe(lista.length, emPe, rente), [lista.length, emPe, rente]);
  const corpo = useCaber(titulo, emPe ? { largura: w * 0.9, linhas: lista.length > 12 ? 1 : 2, max: h * 0.105 } : { largura: w * 0.8, linhas: 1, max: h * (rente && lista.length > 8 ? 0.12 : 0.19) });
  const arauto = useArauto(lista, presentes);
  useCeuEm(desde, [[0, { ...CEU_DE_PALCO, veu: 0.2 }]], aoVivo);
  useEffect(() => {
    if (aoVivo) som.ambiente('aurora');
  }, [aoVivo]);

  // Quem acende na frente dos outros merece uma centelha no lugar certo.
  const nos = useRef(new Map<string, HTMLElement>());
  useEffect(() => {
    if (!arauto || !aoVivo) return;
    som.tocar('chegada', { grau: arauto.vez % 7 });
    const r = nos.current.get(arauto.quem.id)?.getBoundingClientRect();
    if (r) ceu.efeito({ tipo: 'explosao', x: r.left + r.width / 2, y: r.top + r.height / 2, cor: '#ffd27a', forca: 0.7 });
  }, [arauto, aoVivo]);

  const abre = agenda?.cerimoniaAbre;
  // A hora marcada vira a fase; daí em diante quem abre a cortina é o mestre.
  const espera = fase !== 'cerimonia' && fase !== 'encerrado' && abre;
  const area = emPe ? { w: w * 0.94, h: h * Math.min(h < 700 && lista.length > 6 ? 0.56 : 0.5, 0.17 * Math.ceil(lista.length / 3)) } : { w: w * Math.min(0.9, 0.13 * Math.max(4, lista.length)), h: h * (lista.length > 8 ? 0.42 : 0.3) };
  const aceso = (i: number) => presentes.includes(lista[i]!.id);

  return (
    <div className="cer-antessala">
      <div className="cer-antessala-topo">
        <h1 style={{ fontSize: corpo }}>{titulo}</h1>
        {!espera
          ? <p className="cer-antessala-hora">A cortina abre a qualquer momento</p>
          : <div className="cer-antessala-hora" data-conta><p>A cortina abre em</p><Contagem ate={espera} agora={() => armazem().agora()} textoFim="instantes" /></div>}
      </div>
      <div className="cer-plateia" data-muitos={lista.length > 12 || undefined} style={{ width: area.w, height: area.h }}>
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
          {lugares.slice(1).map((p, i) => {
            const q = lugares[i]!;
            return <path key={i} d={`M${q.x} ${q.y}L${p.x} ${p.y}`} data-acesa={(aceso(i) && aceso(i + 1)) || undefined} />;
          })}
        </svg>
        <ul aria-label="Quem vem">
          {lista.map((j, i) => (
            <li key={j.id} data-presente={aceso(i) || undefined} style={{ left: `${lugares[i]!.x * 100}%`, top: `${lugares[i]!.y * 100}%` }}>
              <span ref={(el) => void (el ? nos.current.set(j.id, el) : nos.current.delete(j.id))}><Sigilo indice={j.sigilo} tamanho="100%" /></span>
              <strong>{j.nome.split(' ')[0]}</strong>
              <span className="so-leitor">{aceso(i) ? 'já chegou' : 'ainda não chegou'}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="cer-arauto">
        {arauto
          ? <p key={arauto.vez}><span>Entra</span><strong>{anunciar(arauto.quem)}</strong></p>
          : <p data-parado>{chegaram.length === 0 ? 'Ninguém chegou ainda' : chegaram.length === lista.length ? 'Todos os lugares estão ocupados' : `${chegaram.length} de ${lista.length} já ${chegaram.length === 1 ? 'está no seu lugar' : 'estão nos seus lugares'}`}</p>}
      </div>
    </div>
  );
}

interface Anuncio { quem: Jogador; vez: number }
const ANUNCIO = 4200;
/** Anuncia pelo título quem chega depois de nós, um de cada vez. */
function useArauto(lista: Jogador[], presentes: string[]): Anuncio | null {
  const [atual, setAtual] = useState<Anuncio | null>(null);
  const vistos = useRef<Set<string> | null>(null);
  const fila = useRef<Jogador[]>([]);
  const vez = useRef(0);
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined);
  const eu = useSessao((s) => s.jogadorId);
  const montou = useRef(performance.now());
  const pronto = lista.length > 0;
  useEffect(() => {
    if (!pronto) return;
    // A primeira leitura traz quem já estava; desses, só nós somos novidade.
    vistos.current ??= new Set();
    if (performance.now() - montou.current < 900) presentes.forEach((id) => id !== eu && vistos.current!.add(id));
    const novos = lista.filter((j) => presentes.includes(j.id) && !vistos.current!.has(j.id));
    novos.forEach((j) => vistos.current!.add(j.id));
    // Recarregar a página não é chegar de novo; sair e voltar mais tarde, também não.
    fila.current.push(...novos);
    const chamar = () => {
      const quem = fila.current.shift();
      relogio.current = undefined;
      if (!quem) return setAtual(null);
      setAtual({ quem, vez: ++vez.current });
      relogio.current = setTimeout(chamar, ANUNCIO);
    };
    if (novos.length && !relogio.current) chamar();
  }, [presentes, lista, pronto, eu]);
  useEffect(() => () => clearTimeout(relogio.current), []);
  return atual;
}
