import { useCallback, useEffect, useRef, useState } from 'react';
import { avisar, Botao, Carregando, Icone, Interruptor } from '@/ui';
import { abrirImagem, type Corte, exportar, PROPORCAO, recorte, ZOOM_MAXIMO } from './imagem';

const CENTRO: Corte = { x: 0.5, y: 0.42, zoom: 1 };

/** Escolher, colar ou arrastar; depois enquadrar. `aoMudar` recebe a imagem pronta para gravar, ou null ao tirar. */
export function EditorImagem({ atual, aoMudar }: { atual?: string | null; aoMudar: (dataUrl: string | null) => void }) {
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [corte, setCorte] = useState(CENTRO);
  const [gravura, setGravura] = useState(true);
  const [abrindo, setAbrindo] = useState(false);
  const [sobre, setSobre] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const avisarPai = useRef(aoMudar);
  avisarPai.current = aoMudar;

  const abrir = useCallback(async (b: Blob | null | undefined) => {
    if (!b) return;
    setAbrindo(true);
    try {
      setImg(await abrirImagem(b));
      setCorte(CENTRO);
    } catch (e) {
      avisar({ tipo: 'erro', texto: (e as Error).message });
    } finally {
      setAbrindo(false);
    }
  }, []);

  useEffect(() => {
    const colar = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      if (!item) return;
      e.preventDefault();
      void abrir(item.getAsFile());
    };
    document.addEventListener('paste', colar);
    return () => document.removeEventListener('paste', colar);
  }, [abrir]);

  // O enquadramento desenha na hora; a versão final, que é cara, espera a mão parar.
  useEffect(() => {
    const t = tela.current;
    if (!img || !t) return;
    const r = recorte(img.width, img.height, corte);
    const c = t.getContext('2d')!;
    c.imageSmoothingQuality = 'high';
    c.clearRect(0, 0, t.width, t.height);
    c.drawImage(img, r.sx, r.sy, r.w, r.h, 0, 0, t.width, t.height);
    const espera = setTimeout(() => {
      try {
        avisarPai.current(exportar(img, corte, gravura));
      } catch (e) {
        avisar({ tipo: 'erro', texto: (e as Error).message });
      }
    }, 180);
    return () => clearTimeout(espera);
  }, [img, corte, gravura]);

  const mexer = useCallback((f: (c: Corte) => Corte) => img && setCorte((c) => recorte(img.width, img.height, f(c)).corte), [img]);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const mover = (e: React.PointerEvent) => {
    const antes = dedos.current.get(e.pointerId);
    if (!antes || !img) return;
    const outros = [...dedos.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    const agora = { x: e.clientX, y: e.clientY };
    dedos.current.set(e.pointerId, agora);
    const largura = e.currentTarget.clientWidth;
    if (outros[0]) {
      const d = (p: { x: number; y: number }) => Math.hypot(p.x - outros[0]!.x, p.y - outros[0]!.y) || 1;
      return mexer((c) => ({ ...c, zoom: Math.min(ZOOM_MAXIMO, Math.max(1, (c.zoom * d(agora)) / d(antes))) }));
    }
    mexer((c) => {
      const { w } = recorte(img.width, img.height, c);
      const k = w / largura;
      return { ...c, x: c.x - ((agora.x - antes.x) * k) / img.width, y: c.y - ((agora.y - antes.y) * k) / img.height };
    });
  };
  const largar = (e: React.PointerEvent) => void dedos.current.delete(e.pointerId);
  const teclar = (e: React.KeyboardEvent) => {
    const p = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!p) return;
    e.preventDefault();
    mexer((c) => ({ ...c, x: c.x + p[0]! * 0.02, y: c.y + p[1]! * 0.02 }));
  };

  return (
    <div className="enquadrar" data-sobre={sobre || undefined}
      onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)}
      onDrop={(e) => { e.preventDefault(); setSobre(false); void abrir(e.dataTransfer.files[0]); }}>
      <input ref={arquivo} type="file" accept="image/*" hidden onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = ''; }} />
      {img ? (
        <>
          <div className="enquadrar-palco" style={{ aspectRatio: String(PROPORCAO) }} tabIndex={0} role="application" aria-label="Enquadrar a imagem. Arraste ou use as setas para mover."
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
            onPointerMove={mover} onPointerUp={largar} onPointerCancel={largar} onKeyDown={teclar}>
            <canvas ref={tela} width={420} height={720} />
            <span className="enquadrar-nome">Aqui fica o nome</span>
          </div>
          <div className="enquadrar-lado">
            <label className="enquadrar-zoom">Aproximar
              <input type="range" min={1} max={ZOOM_MAXIMO} step={0.01} value={corte.zoom} onChange={(e) => mexer((c) => ({ ...c, zoom: Number(e.target.value) }))} />
            </label>
            <Interruptor ligado={gravura} aoMudar={setGravura} rotulo="Tratar como gravura" ajuda="Estica claros e escuros para a impressão nas tintas do arcano. Desligue se a foto já tiver bom contraste." />
            <div className="mestre-acoes">
              <Botao tamanho="p" icone="imagem" onClick={() => arquivo.current!.click()}>Trocar imagem</Botao>
              <Botao tamanho="p" variante="sutil" icone="lixeira" onClick={() => { setImg(null); aoMudar(null); }}>Tirar</Botao>
            </div>
          </div>
        </>
      ) : (
        <button type="button" className="enquadrar-vazio" onClick={() => arquivo.current!.click()}>
          {abrindo ? <Carregando texto="Abrindo a imagem" /> : <><Icone nome="imagem" tamanho="2rem" /><strong>{atual ? 'Trocar a imagem' : 'Escolher uma imagem'}</strong><span>Também dá para arrastar para cá ou colar com Ctrl+V.</span></>}
        </button>
      )}
      {!img && atual && <Botao tamanho="p" variante="sutil" icone="lixeira" onClick={() => aoMudar(null)}>Tirar a imagem atual</Botao>}
    </div>
  );
}
