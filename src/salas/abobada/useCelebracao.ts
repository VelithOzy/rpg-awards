import { useCallback, useEffect, useRef, useState } from 'react';
import { enquadreDoMapa } from '@/casca/camera';
import { gravar, ler } from '@/casca/guardado';
import { ceu, paraTela } from '@/ceu/contrato';
import { ESTRELAS } from '@/dados/constelacao';
import type { Arcano } from '@/nucleo/tipos';
import { som } from '@/som';

/** O que o mapa já mostrou nesta visita, por pessoa e fase. Só o que é novo merece festa. */
const vistas = new Map<string, Map<string, number>>();
const chaveInteiro = (ciclo: string) => `rpga:dragao:${ciclo}`;

export interface Celebracao {
  mostradas: ReadonlySet<string>;
  nascendo: ReadonlySet<string>;
  onda: number;
  /** O dragão acaba de se completar diante da pessoa. */
  acordou: boolean;
}

/**
 * Segura as estrelas novas até a câmera chegar e então as acende uma a uma, na tela.
 * `ciclo` identifica pessoa e fase; `pronto` é falso enquanto os dados não vieram.
 */
export function useCelebracao(ciclo: string, arcanos: Arcano[], acesas: ReadonlySet<string>, quantas: (id: string) => number, pronto: boolean, reduzido: boolean): Celebracao {
  const [mostradas, setMostradas] = useState<ReadonlySet<string>>(() => new Set(vistas.get(ciclo)?.keys()));
  const [nascendo, setNascendo] = useState<ReadonlySet<string>>(new Set());
  const [onda, setOnda] = useState(0);
  const [acordou, setAcordou] = useState(false);
  const relogios = useRef(new Set<ReturnType<typeof setTimeout>>());
  /** O que já tem hora marcada. Só entra em `vistas` depois de aparecer: quem sai antes vê na volta. */
  const marcadas = useRef(new Set<string>());
  const chegou = useRef(performance.now());
  const depois = useCallback((ms: number, f: () => void) => {
    const t = setTimeout(() => {
      relogios.current.delete(t);
      f();
    }, ms);
    relogios.current.add(t);
  }, []);
  useEffect(() => {
    const r = relogios.current;
    const m = marcadas.current;
    chegou.current = performance.now();
    return () => {
      r.forEach(clearTimeout);
      r.clear();
      m.clear();
    };
  }, []);

  const refs = useRef({ arcanos, quantas });
  refs.current = { arcanos, quantas };
  const cicloDe = useRef(ciclo);

  // Conta como dependência: uma segunda indicação na mesma estrela também aparece.
  const assinatura = arcanos.map((a) => (acesas.has(a.id) ? quantas(a.id) || 1 : 0)).join(',');
  useEffect(() => {
    if (!pronto) return;
    const { arcanos: lista, quantas: conta } = refs.current;
    if (cicloDe.current !== ciclo) {
      cicloDe.current = ciclo;
      setMostradas(new Set());
      setAcordou(false);
    }
    const antes = vistas.get(ciclo);
    const agora = new Map(lista.filter((a) => acesas.has(a.id)).map((a) => [a.id, conta(a.id) || 1]));
    const todas = lista.length > 0 && agora.size === lista.length;

    if (!antes) {
      // Primeira visita: elas surgem com o mapa, sem alarde.
      vistas.set(ciclo, agora);
      if (todas) gravar(chaveInteiro(ciclo), 'sim');
      setMostradas(new Set(agora.keys()));
      return;
    }
    const novas = lista.filter((a) => (agora.get(a.id) ?? 0) > (antes.get(a.id) ?? 0) && !marcadas.current.has(a.id));
    const minhas = new Map([...agora].filter(([id]) => antes.has(id)).map(([id, n]) => [id, Math.min(n, antes.get(id)!)]));
    vistas.set(ciclo, minhas);
    setMostradas(new Set(minhas.keys()));

    // Quem volta de uma sala espera o voo terminar; quem já está no mapa vê na hora.
    const espera = Math.max(120, 950 - (performance.now() - chegou.current));
    novas.forEach((a, i) => {
      marcadas.current.add(a.id);
      depois((reduzido ? 0 : espera) + i * 430, () => {
        marcadas.current.delete(a.id);
        vistas.get(ciclo)?.set(a.id, agora.get(a.id)!);
        setMostradas((m) => new Set(m).add(a.id));
        setNascendo((n) => new Set(n).add(a.id));
        const p = paraTela(ceu.cameraAtual(), ceu.viewport(), ESTRELAS[a.lugar]!);
        ceu.efeito({ tipo: 'explosao', ...p, cor: a.tintas.papel, forca: 0.85 });
        som.tocar('acender', { frase: { i, n: novas.length, semente: a.id, passo: 0.43 }, lado: (p.x / window.innerWidth) * 2 - 1 });
        depois(1500, () => setNascendo((n) => new Set([...n].filter((x) => x !== a.id))));
      });
    });

    if (!todas || marcadas.current.has('dragao') || ler(chaveInteiro(ciclo))) return;
    marcadas.current.add('dragao');
    depois((reduzido ? 0 : espera) + novas.length * 430 + 1100, () => {
      marcadas.current.delete('dragao');
      gravar(chaveInteiro(ciclo), 'sim');
      setAcordou(true);
      const c = enquadreDoMapa();
      ceu.mirar(c.x, c.y, c.zoom);
      ceu.ajustar({ energia: 0.85 });
      depois(reduzido ? 0 : 900, () => {
        setOnda((o) => o + 1);
        lista.forEach((a, i) => depois(i * 62, () => som.tocar('acender', { frase: { i, n: lista.length, semente: 'dragao', passo: 0.062 }, volume: 0.8, lado: (ESTRELAS[a.lugar]!.x / 1600) * 2 - 1 })));
        depois(lista.length * 62 + 120, () => {
          som.tocar('revelacao', { volume: 0.7 });
          ceu.efeito({ tipo: 'chuva', ms: 3200 });
        });
      });
      depois(5200, () => ceu.ajustar({ energia: 0.2 }));
      depois(9000, () => setAcordou(false));
    });
    // `acesas` e `quantas` já estão na assinatura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinatura, ciclo, pronto, reduzido, depois]);

  return { mostradas, nascendo, onda, acordou };
}
