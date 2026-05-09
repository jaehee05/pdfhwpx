'use client';

import type { CSSProperties } from 'react';
import type { HwpxDocument } from '@/lib/hwpx';
import type { Filter, HwpxMode } from '@/components/types';

type Props = {
  doc: HwpxDocument;
  mode: HwpxMode;
  filter: Filter;
  search: string;
};

export default function HwpxViewer({ doc, mode, filter, search }: Props) {
  if (doc.paragraphs.length === 0) {
    return (
      <div className="hwpx-viewer">
        <div className="hwpx-empty">표시할 본문 단락이 없습니다.</div>
      </div>
    );
  }

  const query = search.trim();

  return (
    <div className="hwpx-viewer">
      {doc.paragraphs.map((p, i) => (
        <div className="hwpx-para" key={i}>
          {p.runs.length === 0 ? (
            ' '
          ) : (
            p.runs.map((r, j) => {
              const cp = r.charPr;
              const isBold = !!cp?.bold;
              const isItalic = !!cp?.italic;
              const isUnderline = !!cp?.underline;
              const isStrike = !!cp?.strikeout;
              const cs = cp?.charSpace ?? 0;

              const matched = !!query && r.text.includes(query);
              const hlBold = filter.bold && isBold;
              const hlUnderline = filter.underline && isUnderline;
              const hlItalic = filter.italic && isItalic;
              const hlCs = filter.charSpace && cs !== 0;

              const style: CSSProperties = {};
              if (mode === 'rendered') {
                if (isBold) style.fontWeight = 700;
                if (isItalic) style.fontStyle = 'italic';
                const decorations: string[] = [];
                if (isUnderline) decorations.push('underline');
                if (isStrike) decorations.push('line-through');
                if (decorations.length) style.textDecoration = decorations.join(' ');
                if (cs) style.letterSpacing = `${cs / 100}em`;
                if (cp?.fontSize) style.fontSize = `${Math.max(8, Math.min(28, cp.fontSize))}pt`;
                if (cp?.textColor) style.color = cp.textColor;
              }

              const cls = [
                'hwpx-run',
                mode === 'inspector' ? 'inspector-mode' : '',
                hlBold ? 'hl-bold' : '',
                hlUnderline ? 'hl-underline' : '',
                hlItalic ? 'hl-italic' : '',
                hlCs ? 'hl-cs' : '',
                matched ? 'hl-search' : '',
              ]
                .filter(Boolean)
                .join(' ');

              const tipParts: string[] = [];
              if (cp) {
                tipParts.push(`charPr#${cp.id}`);
                if (isBold) tipParts.push('bold');
                if (isItalic) tipParts.push('italic');
                if (isUnderline) tipParts.push('underline');
                if (isStrike) tipParts.push('strike');
                if (cs) tipParts.push(`자간 ${cs}`);
                if (cp.fontSize) tipParts.push(`${cp.fontSize}pt`);
                if (cp.fontFamily) tipParts.push(cp.fontFamily);
              }
              const title = tipParts.join(' · ');

              return (
                <span key={j} className={cls} style={style} title={title}>
                  {r.text}
                  {mode === 'inspector' && cs !== 0 && (
                    <span className="cs-tag">자간 {cs}</span>
                  )}
                </span>
              );
            })
          )}
        </div>
      ))}
    </div>
  );
}
