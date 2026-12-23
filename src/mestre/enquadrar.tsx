/** Escolher uma imagem e enquadrá-la na própria carta. A versão final só é feita ao guardar. */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Carta } from '@/carta';
import type { CartaProps } from '@/carta/contrato';
import { api } from '@/nucleo/api';
import { apagarDoCofre, porNoCofre, tirarDoCofre } from '@/nucleo/cofre';
import { avisar, Botao, Carregando, Icone, Interruptor } from '@/ui';
import { abrirImagem, aproximar, type Corte, deslocar, exportar, guardarOriginal, JANELA, type Original, pintar, PROPORCAO, ZOOM_MAXIMO } from './imagem';

const CENTRO: Corte = { x: 0.5, y: 0.42, zoom: 1 };
const igual = (a: Corte, b: Corte) => a.x === b.x && a.y === b.y && a.zoom === b.zoom;

export type Enquadrar = ReturnType<typeof useEnquadrar>;

/**
 * `ativa`: a folha está aberta, e a imagem colada ou solta em qualquer ponto da página é para ela.
 * `aoChegar` recebe os arquivos no lugar do editor (envio de várias).
 */
export function useEnquadrar({ midiaId, ativa, aoChegar }: { midiaId?: string; ativa: boolean; aoChegar?: (arquivos: File[]) => void }) {
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [corte, setCorte] = useState(CENTRO);
  const [cores, setCores] = useState(false);
  const [tirada, setTirada] = useState(false);
  const [abrindo, setAbrindo] = useState(false);
  const [sobre, setSobre] = useState(false);
  const [original, setOriginal] = useState<Original | null>(null);
  /** De onde a imagem aberta veio, quando é só um novo recorte da que já está na carta. */
  const refazendo = useRef<Original | null>(null);
  const vez = useRef(0);

  useEffect(() => {
    let vivo = true;
    setOriginal(null);
    if (midiaId) void tirarDoCofre<Original>('originais', midiaId).then((o) => vivo && setOriginal(o ?? null));
    return () => void (vivo = false);
  }, [midiaId]);
  // Cada imagem aberta ocupa uns 15 MB: solta a anterior sem esperar a faxina do navegador.
  useEffect(() => () => img?.close(), [img]);

  const abrir = useCallback(async (arquivo: Blob, guardado?: Original) => {
    const minha = ++vez.current;
    setAbrindo(true);
    try {
      const nova = await abrirImagem(arquivo);
      if (minha !== vez.current) return nova.close();
      refazendo.current = guardado ?? null;
      setCorte(guardado?.corte ?? CENTRO);
      if (guardado) setCores(guardado.cores);
      setTirada(false);
      setImg(nova);
    } catch (e) {
      if (minha === vez.current) avisar({ tipo: 'erro', texto: (e as Error).message });
    } finally {
      if (minha === vez.current) setAbrindo(false);
    }
  }, []);
  const limpar = useCallback(() => {
    vez.current++;
    setAbrindo(false);
    setImg(null);
    setTirada(false);
  }, []);
  const receber = useRef((_: File[]) => {});
  receber.current = (arquivos) => {
    if (!arquivos.length) return;
    if (aoChegar) aoChegar(arquivos);
    else void abrir(arquivos[0]!);
  };

  useEffect(() => {
    if (!ativa) return;
    const colar = (e: ClipboardEvent) => {
      const d = e.clipboardData;
      const arquivos = [...(d?.files ?? [])].filter((f) => f.type.startsWith('image/'));
      // Copiar do Word traz texto e figura: num campo, vale o texto.
      if (!arquivos.length || ((e.target as Element).closest?.('input, textarea') && d?.types.includes('text/plain'))) return;
      e.preventDefault();
      receber.current(arquivos);
    };
    const temArquivo = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const passar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      e.preventDefault();
      setSobre(true);
    };
    const sair = (e: DragEvent) => !e.relatedTarget && setSobre(false);
    const soltar = (e: DragEvent) => {
      if (!temArquivo(e)) return;
      // Sem isto o navegador abriria a imagem no lugar do site.
      e.preventDefault();
      setSobre(false);
      receber.current([...e.dataTransfer!.files]);
    };
    document.addEventListener('paste', colar);
    document.addEventListener('dragover', passar);
    document.addEventListener('dragleave', sair);
    document.addEventListener('drop', soltar);
    return () => {
      setSobre(false);
      document.removeEventListener('paste', colar);
      document.removeEventListener('dragover', passar);
      document.removeEventListener('dragleave', sair);
      document.removeEventListener('drop', soltar);
    };
  }, [ativa]);

  const mexer = useCallback((f: (largura: number, altura: number, c: Corte) => Corte) => img && setCorte((c) => f(img.width, img.height, c)), [img]);

  /** Grava a imagem e a põe nos lugares de `usos`. O original fica neste navegador, para refazer o recorte. */
  const salvar = async (usos: string[] = [], largar: string[] = []) => {
    const id = await api.salvarMidia(exportar(img!, corte, cores), usos, largar);
    void (refazendo.current ? Promise.resolve(refazendo.current.arquivo) : guardarOriginal(img!))
      .then((arquivo) => arquivo && porNoCofre('originais', id, { arquivo, corte, cores } satisfies Original));
    for (const velha of largar) void apagarDoCofre('originais', velha);
    return id;
  };
  const de = refazendo.current;
  /** Há imagem nova para gravar. */
  const nova = img !== null && !(de && de.cores === cores && igual(de.corte, corte));
  return {
    img, corte, cores, setCores, tirada, abrindo, sobre, mexer, abrir, limpar, salvar,
    receber: useCallback((a: File[]) => receber.current(a), []),
    varias: Boolean(aoChegar),
    tirar: () => { limpar(); setTirada(true); },
    ajustar: original && !tirada ? () => void abrir(original.arquivo, original) : undefined,
    nova, mudou: tirada || nova,
  };
}

/** Apaga as imagens que ninguém mais usa, e os originais guardados aqui. */
export async function largarMidias(ids: string[]) {
  for (const id of ids) {
    await api.apagarMidia(id);
    void apagarDoCofre('originais', id);
  }
}

function Quadro({ img, corte, cores }: { img: ImageBitmap; corte: Corte; cores: boolean }) {
  const tela = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => pintar(tela.current!, img, corte, cores), [img, corte, cores]);
  return <canvas ref={tela} width={480} height={Math.round(480 / PROPORCAO)} />;
}

const PASSO: Record<string, [number, number]> = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] };

/** A carta de verdade. Com uma imagem aberta, arrastar e aproximar mexem no recorte dela. */
export function CartaEditavel({ ed, ...carta }: { ed: Enquadrar } & CartaProps) {
  const { img, corte, cores, mexer } = ed;
  const caixa = useRef<HTMLDivElement>(null);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const [mexeu, setMexeu] = useState(false);
  const quadro = useMemo(() => (img ? { tela: <Quadro img={img} corte={corte} cores={cores} />, cores } : undefined), [img, corte, cores]);
  /** Em fração da janela da imagem. */
  const ponto = (e: { clientX: number; clientY: number }) => {
    const r = caixa.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / (r.height * JANELA) };
  };
  useEffect(() => {
    const el = caixa.current!;
    if (!img) return;
    // O React registra a roda como passiva, e a folha rolaria junto.
    const rodar = (e: WheelEvent) => {
      e.preventDefault();
      setMexeu(true);
      const p = ponto(e);
      mexer((l, a, c) => aproximar(l, a, c, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), p.x, p.y));
    };
    el.addEventListener('wheel', rodar, { passive: false });
    return () => el.removeEventListener('wheel', rodar);
  }, [img, mexer]);

  const mover = (e: React.PointerEvent) => {
    const antes = dedos.current.get(e.pointerId);
    if (!antes) return;
    const agora = ponto(e);
    const outro = [...dedos.current].find(([id]) => id !== e.pointerId)?.[1];
    dedos.current.set(e.pointerId, agora);
    setMexeu(true);
    mexer((l, a, c) => {
      const [dx, dy] = [agora.x - antes.x, agora.y - antes.y];
      if (!outro) return deslocar(l, a, c, dx, dy);
      const longe = (p: { x: number; y: number }) => Math.hypot(p.x - outro.x, (p.y - outro.y) / PROPORCAO) || 0.01;
      return aproximar(l, a, deslocar(l, a, c, dx / 2, dy / 2), longe(agora) / longe(antes), (agora.x + outro.x) / 2, (agora.y + outro.y) / 2);
    });
  };
  const largar = (e: React.PointerEvent) => void dedos.current.delete(e.pointerId);
  const teclar = (e: React.KeyboardEvent) => {
    const passo = PASSO[e.key];
    const zoom = { '+': 1.12, '=': 1.12, '-': 1 / 1.12 }[e.key];
    if (!passo && !zoom) return;
    e.preventDefault();
    setMexeu(true);
    mexer((l, a, c) => (passo ? deslocar(l, a, c, ...passo) : aproximar(l, a, c, zoom!)));
  };
  return (
    <div ref={caixa} className="editavel" style={{ width: carta.largura }} data-aberta={img ? '' : undefined}
      {...(img && {
        tabIndex: 0, role: 'application', 'aria-label': 'Enquadrar a imagem. Arraste ou use as setas para mover, mais e menos para aproximar.',
        onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, ponto(e)); },
        onPointerMove: mover, onPointerUp: largar, onPointerCancel: largar, onKeyDown: teclar,
        onDoubleClick: (e: React.MouseEvent) => { const p = ponto(e); mexer((l, a, c) => aproximar(l, a, c, c.zoom > 1.05 ? 1 / c.zoom : 2, p.x, p.y)); },
      })}>
      <Carta {...carta} largura="100%" interativa={!img} quadro={quadro} />
      {img && <span className="editavel-dica" data-some={mexeu || undefined} aria-hidden="true">Arraste para enquadrar</span>}
    </div>
  );
}

/** Os botões ao lado da carta. `atual` diz se ela já tem imagem guardada. */
export function ControlesDaImagem({ ed, atual }: { ed: Enquadrar; atual: boolean }) {
  const arquivo = useRef<HTMLInputElement>(null);
  const escolher = () => arquivo.current!.click();
  const { img, corte } = ed;
  return (
    <section className="enquadrar" aria-label="Imagem" data-sobre={ed.sobre || undefined}>
      <input ref={arquivo} type="file" accept="image/*" multiple={ed.varias} hidden onChange={(e) => { ed.receber([...(e.target.files ?? [])]); e.target.value = ''; }} />
      {ed.abrindo ? <div className="enquadrar-vazio"><Carregando texto="Abrindo a imagem" /></div> : img ? (
        <>
          <label className="enquadrar-zoom">Aproximar
            <input type="range" min={1} max={ZOOM_MAXIMO} step={0.01} value={corte.zoom} onChange={(e) => { const z = Number(e.target.value); ed.mexer((l, a, c) => aproximar(l, a, c, z / c.zoom)); }} />
          </label>
          <Interruptor ligado={ed.cores} aoMudar={ed.setCores} rotulo="Manter as cores da imagem" ajuda="Desligado, ela sai nas duas tintas da carta, como as gravuras." />
          {!ed.varias && (
            <div className="mestre-acoes">
              <Botao tamanho="p" icone="imagem" onClick={escolher}>Escolher outra</Botao>
              <Botao tamanho="p" variante="sutil" onClick={ed.limpar}>Desfazer</Botao>
            </div>
          )}
        </>
      ) : atual ? (
        <div className="mestre-acoes">
          {ed.ajustar && <Botao tamanho="p" icone="editar" onClick={ed.ajustar}>Ajustar o recorte</Botao>}
          <Botao tamanho="p" icone="imagem" onClick={escolher}>Trocar a imagem</Botao>
          <Botao tamanho="p" variante="sutil" icone="lixeira" onClick={ed.tirar}>Tirar</Botao>
        </div>
      ) : (
        <button type="button" className="enquadrar-vazio" onClick={escolher}>
          <Icone nome="imagem" tamanho="2rem" /><strong>{ed.varias ? 'Escolher as imagens' : 'Escolher uma imagem'}</strong>
          <span>Também dá para arrastar para cá ou colar com Ctrl+V.</span>
        </button>
      )}
      {ed.tirada && <Botao tamanho="p" variante="sutil" onClick={ed.limpar}>Voltar com a imagem de antes</Botao>}
    </section>
  );
}
