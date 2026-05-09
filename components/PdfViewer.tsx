'use client';

import { useEffect, useRef, useState } from 'react';
import type { Filter } from '@/components/types';

type Props = {
  file: File;
  search: string;
  filter: Filter;
};

export default function PdfViewer({ file, search, filter }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageCount, setPageCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let cleanupFns: Array<() => void> = [];

    (async () => {
      setError(null);
      setLoading(true);
      try {
        const pdfjs: any = await import('pdfjs-dist');
        if (!pdfjs.GlobalWorkerOptions.workerSrc) {
          pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;
        }

        const buf = await file.arrayBuffer();
        if (cancelled) return;

        const pdf = await pdfjs.getDocument({ data: buf }).promise;
        if (cancelled) {
          pdf.destroy();
          return;
        }
        cleanupFns.push(() => pdf.destroy());

        setPageCount(pdf.numPages);
        const container = containerRef.current;
        if (!container) return;
        container.innerHTML = '';

        const scale = 1.5;

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) return;
          const page = await pdf.getPage(pageNum);
          const viewport = page.getViewport({ scale });

          const pageDiv = document.createElement('div');
          pageDiv.className = 'pdf-page';
          pageDiv.dataset.pageNumber = String(pageNum);
          pageDiv.style.width = `${viewport.width}px`;
          pageDiv.style.height = `${viewport.height}px`;

          const canvas = document.createElement('canvas');
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          pageDiv.appendChild(canvas);

          const textLayer = document.createElement('div');
          textLayer.className = 'text-layer';
          pageDiv.appendChild(textLayer);

          container.appendChild(pageDiv);

          await page.render({ canvasContext: ctx, viewport }).promise;
          if (cancelled) return;

          const textContent = await page.getTextContent();
          const styles: Record<string, any> = textContent.styles || {};

          for (const item of textContent.items as any[]) {
            if (!('str' in item) || !item.str) continue;

            const tx = pdfjs.Util.transform(viewport.transform, item.transform);
            const fontHeight = Math.hypot(tx[2], tx[3]);
            if (fontHeight === 0) continue;
            const angle = Math.atan2(tx[1], tx[0]);
            const left = tx[4];
            const top = tx[5] - fontHeight;

            const styleInfo = styles[item.fontName] || {};
            const fontFamily: string = styleInfo.fontFamily || 'sans-serif';
            const isBold = /bold|black|heavy|semibold|demi/i.test(fontFamily);
            const isItalic = /italic|oblique/i.test(fontFamily);

            const span = document.createElement('span');
            span.textContent = item.str;
            span.style.left = `${left}px`;
            span.style.top = `${top}px`;
            span.style.fontSize = `${fontHeight}px`;
            span.style.fontFamily = fontFamily;
            if (angle !== 0) {
              span.style.transform = `rotate(${angle}rad)`;
            }
            if (isBold) span.classList.add('pdf-bold');
            if (isItalic) span.classList.add('pdf-italic');
            span.dataset.text = item.str;
            textLayer.appendChild(span);
          }
        }

        if (!cancelled) setLoading(false);
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.message || String(e));
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      cleanupFns.forEach((fn) => {
        try {
          fn();
        } catch {}
      });
    };
  }, [file]);

  useEffect(() => {
    const c = containerRef.current?.parentElement;
    if (!c) return;
    c.classList.toggle('filter-bold', filter.bold);
    c.classList.toggle('filter-italic', filter.italic);
  }, [filter, loading]);

  useEffect(() => {
    const c = containerRef.current;
    if (!c) return;
    const spans = c.querySelectorAll<HTMLSpanElement>('.text-layer span');
    const q = search.trim();
    spans.forEach((s) => {
      if (q && s.dataset.text && s.dataset.text.includes(q)) {
        s.classList.add('search-hit');
      } else {
        s.classList.remove('search-hit');
      }
    });
  }, [search, loading]);

  return (
    <div className={`pdf-viewer ${filter.bold ? 'filter-bold' : ''} ${filter.italic ? 'filter-italic' : ''}`}>
      {loading && <div className="loading">PDF 로딩 중...</div>}
      {error && <div className="error">PDF 오류: {error}</div>}
      {!loading && !error && pageCount > 0 && (
        <div style={{ position: 'absolute', top: 6, right: 12, fontSize: 11, color: '#888' }}>
          {pageCount} 페이지
        </div>
      )}
      <div ref={containerRef} />
    </div>
  );
}
