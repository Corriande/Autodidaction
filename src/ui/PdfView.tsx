import { useEffect, useRef, useState } from 'react';
import { TextLayer } from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PdfReader } from '../reader/PdfReader';
import { HighlightLayer } from './HighlightLayer';
import type { Highlight, Region, ReaderState } from '../domain';
interface Props {
  reader: PdfReader;
  state: ReaderState;
  onSelectedText: (text: string, region?: Region) => void;
  highlights: Highlight[];
  drawing: boolean;
  onHighlight: (region: Region) => void;
  onSelectHighlight: (id: string) => void;
}
export function PdfView({
  reader,
  state,
  onSelectedText,
  highlights,
  drawing,
  onHighlight,
  onSelectHighlight,
}: Props) {
  const host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    textHost = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700),
    [error, setError] = useState(''),
    [ready, setReady] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver((entries) => setWidth(entries[0].contentRect.width));
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    let cancelled = false;
    let layer: TextLayer | undefined;
    let task: ReturnType<Awaited<ReturnType<PdfReader['getPage']>>['render']> | undefined;
    setReady(false);
    setError('');
    void (async () => {
      const page = await reader.getPage(state.pageNumber);
      if (cancelled || !canvas.current || !textHost.current) return;
      const base = page.getViewport({ scale: 1 });
      const scale = Math.max(0.2, (width - 40) / base.width) * state.zoom;
      const viewport = page.getViewport({ scale });
      const context = canvas.current.getContext('2d')!;
      const dpr = window.devicePixelRatio || 1;
      canvas.current.width = Math.ceil(viewport.width * dpr);
      canvas.current.height = Math.ceil(viewport.height * dpr);
      canvas.current.style.width = `${viewport.width}px`;
      canvas.current.style.height = `${viewport.height}px`;
      textHost.current.replaceChildren();
      textHost.current.style.setProperty('--scale-factor', String(scale));
      textHost.current.parentElement!.style.width = `${viewport.width}px`;
      textHost.current.parentElement!.style.height = `${viewport.height}px`;
      task = page.render({
        canvas: canvas.current,
        canvasContext: context,
        viewport,
        transform: [dpr, 0, 0, dpr, 0, 0],
      });
      await task.promise;
      if (cancelled) return;
      layer = new TextLayer({
        textContentSource: await page.getTextContent(),
        container: textHost.current,
        viewport,
      });
      await layer.render();
      if (!cancelled) setReady(true);
    })().catch((e) => {
      if (!cancelled && e.name !== 'RenderingCancelledException') setError(String(e.message || e));
    });
    return () => {
      cancelled = true;
      task?.cancel();
      layer?.cancel();
    };
  }, [reader, state.pageNumber, state.zoom, width]);
  function capture() {
    const selection = window.getSelection();
    if (
      !selection?.rangeCount ||
      !textHost.current?.contains(selection.anchorNode) ||
      !textHost.current.contains(selection.focusNode)
    )
      return onSelectedText('');
    const page = canvas.current!.getBoundingClientRect(),
      box = selection.getRangeAt(0).getBoundingClientRect();
    const x = Math.max(0, (box.left - page.left) / page.width),
      y = Math.max(0, (box.top - page.top) / page.height);
    const width = Math.min(1, (box.right - page.left) / page.width) - x,
      height = Math.min(1, (box.bottom - page.top) / page.height) - y;
    onSelectedText(
      selection.toString(),
      width >= 0.002 && height >= 0.002 ? { x, y, width, height } : undefined,
    );
  }
  return (
    <div ref={host} className="pdf-scroll" onMouseUp={capture} onTouchEnd={capture}>
      <div className="pdf-page" data-testid="pdf-page" data-ready={ready}>
        <canvas ref={canvas} aria-label={`Textbook page ${state.pageNumber}`} />
        <div className="textLayer" ref={textHost} />
        {ready && (
          <HighlightLayer
            key={`${state.pageNumber}-${drawing}`}
            highlights={highlights.filter((h) => h.pageNumber === state.pageNumber)}
            drawing={drawing}
            onCreate={onHighlight}
            onSelect={onSelectHighlight}
          />
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
