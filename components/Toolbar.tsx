'use client';

import type { Filter, HwpxMode } from '@/components/types';

type Props = {
  onPdf: (file: File) => void;
  onHwpx: (file: File) => void;
  pdfName?: string;
  hwpxName?: string;
  filter: Filter;
  setFilter: (f: Filter) => void;
  search: string;
  setSearch: (s: string) => void;
  scrollSync: boolean;
  setScrollSync: (b: boolean) => void;
  hwpxMode: HwpxMode;
  setHwpxMode: (m: HwpxMode) => void;
};

export default function Toolbar(p: Props) {
  return (
    <div className="toolbar">
      <div className="group">
        <label className="file-btn">
          <input
            type="file"
            accept=".pdf,application/pdf"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) p.onPdf(f);
              e.target.value = '';
            }}
          />
          PDF 열기{p.pdfName ? ` · ${p.pdfName}` : ''}
        </label>
        <label className="file-btn">
          <input
            type="file"
            accept=".hwpx"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) p.onHwpx(f);
              e.target.value = '';
            }}
          />
          HWPX 열기{p.hwpxName ? ` · ${p.hwpxName}` : ''}
        </label>
      </div>

      <div className="group">
        <input
          type="text"
          placeholder="양쪽에서 텍스트 검색"
          value={p.search}
          onChange={(e) => p.setSearch(e.target.value)}
        />
      </div>

      <div className="group">
        <span className="label">서식 강조:</span>
        <Toggle
          label="볼드"
          checked={p.filter.bold}
          onChange={(b) => p.setFilter({ ...p.filter, bold: b })}
        />
        <Toggle
          label="밑줄"
          checked={p.filter.underline}
          onChange={(b) => p.setFilter({ ...p.filter, underline: b })}
        />
        <Toggle
          label="이탤릭"
          checked={p.filter.italic}
          onChange={(b) => p.setFilter({ ...p.filter, italic: b })}
        />
        <Toggle
          label="자간≠0"
          checked={p.filter.charSpace}
          onChange={(b) => p.setFilter({ ...p.filter, charSpace: b })}
        />
      </div>

      <div className="group">
        <Toggle
          label="스크롤 동기화"
          checked={p.scrollSync}
          onChange={p.setScrollSync}
        />
      </div>

      <div className="group">
        <span className="label">HWPX 표시:</span>
        <button
          className={p.hwpxMode === 'rendered' ? 'active' : ''}
          onClick={() => p.setHwpxMode('rendered')}
        >
          렌더
        </button>
        <button
          className={p.hwpxMode === 'inspector' ? 'active' : ''}
          onClick={() => p.setHwpxMode('inspector')}
        >
          인스펙터
        </button>
      </div>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (b: boolean) => void;
}) {
  return (
    <label className="toggle">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}
