'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Toolbar from '@/components/Toolbar';
import { parseHwpx, type HwpxDocument } from '@/lib/hwpx';
import type { Filter, HwpxMode } from '@/components/types';

const PdfViewer = dynamic(() => import('@/components/PdfViewer'), { ssr: false });
const HwpxViewer = dynamic(() => import('@/components/HwpxViewer'), { ssr: false });

export default function Page() {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [hwpxFile, setHwpxFile] = useState<File | null>(null);
  const [hwpxDoc, setHwpxDoc] = useState<HwpxDocument | null>(null);
  const [hwpxError, setHwpxError] = useState<string | null>(null);
  const [hwpxMode, setHwpxMode] = useState<HwpxMode>('rendered');
  const [filter, setFilter] = useState<Filter>({
    bold: false,
    underline: false,
    italic: false,
    charSpace: false,
  });
  const [search, setSearch] = useState('');
  const [scrollSync, setScrollSync] = useState(false);

  const pdfPaneRef = useRef<HTMLDivElement>(null);
  const hwpxPaneRef = useRef<HTMLDivElement>(null);
  const syncing = useRef(false);

  const onPdf = useCallback((f: File) => setPdfFile(f), []);
  const onHwpx = useCallback(async (f: File) => {
    setHwpxFile(f);
    setHwpxError(null);
    setHwpxDoc(null);
    try {
      const doc = await parseHwpx(f);
      setHwpxDoc(doc);
    } catch (e: any) {
      setHwpxError(e?.message || String(e));
    }
  }, []);

  const handleScroll = useCallback(
    (source: 'pdf' | 'hwpx') => {
      if (!scrollSync || syncing.current) return;
      const src = source === 'pdf' ? pdfPaneRef.current : hwpxPaneRef.current;
      const tgt = source === 'pdf' ? hwpxPaneRef.current : pdfPaneRef.current;
      if (!src || !tgt) return;
      const srcMax = Math.max(1, src.scrollHeight - src.clientHeight);
      const tgtMax = Math.max(1, tgt.scrollHeight - tgt.clientHeight);
      const ratio = src.scrollTop / srcMax;
      syncing.current = true;
      tgt.scrollTop = ratio * tgtMax;
      requestAnimationFrame(() => {
        syncing.current = false;
      });
    },
    [scrollSync],
  );

  useEffect(() => {
    if (!hwpxDoc?.warnings?.length) return;
    console.warn('HWPX 파서 경고:', hwpxDoc.warnings);
  }, [hwpxDoc]);

  return (
    <div className="app">
      <Toolbar
        onPdf={onPdf}
        onHwpx={onHwpx}
        pdfName={pdfFile?.name}
        hwpxName={hwpxFile?.name}
        filter={filter}
        setFilter={setFilter}
        search={search}
        setSearch={setSearch}
        scrollSync={scrollSync}
        setScrollSync={setScrollSync}
        hwpxMode={hwpxMode}
        setHwpxMode={setHwpxMode}
      />
      <div className="panes">
        <div
          className="pane"
          ref={pdfPaneRef}
          onScroll={() => handleScroll('pdf')}
        >
          {pdfFile ? (
            <PdfViewer file={pdfFile} search={search} filter={filter} />
          ) : (
            <Placeholder text="왼쪽에 표시할 PDF 파일을 선택하세요" />
          )}
        </div>
        <div
          className="pane"
          ref={hwpxPaneRef}
          onScroll={() => handleScroll('hwpx')}
        >
          {hwpxError ? (
            <div className="hwpx-empty" style={{ color: '#f87171' }}>
              HWPX 오류: {hwpxError}
            </div>
          ) : hwpxDoc ? (
            <HwpxViewer
              doc={hwpxDoc}
              mode={hwpxMode}
              filter={filter}
              search={search}
            />
          ) : hwpxFile ? (
            <Placeholder text="HWPX 파싱 중..." />
          ) : (
            <Placeholder text="오른쪽에 표시할 HWPX 파일을 선택하세요" />
          )}
        </div>
      </div>
      <Legend />
    </div>
  );
}

function Placeholder({ text }: { text: string }) {
  return <div className="placeholder">{text}</div>;
}

function Legend() {
  return (
    <div className="legend">
      <div>
        <span className="swatch" style={{ background: 'rgba(99,102,241,0.4)' }} />
        볼드
      </div>
      <div>
        <span className="swatch" style={{ background: 'rgba(34,197,94,0.4)' }} />
        밑줄
      </div>
      <div>
        <span className="swatch" style={{ background: 'rgba(244,114,182,0.4)' }} />
        이탤릭
      </div>
      <div>
        <span
          className="swatch"
          style={{ background: 'transparent', border: '1px dashed #f59e0b' }}
        />
        자간 ≠ 0
      </div>
      <div>
        <span className="swatch" style={{ background: 'rgba(255,235,59,0.6)' }} />
        검색 매치
      </div>
    </div>
  );
}
