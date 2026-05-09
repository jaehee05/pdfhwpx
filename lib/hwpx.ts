import JSZip from 'jszip';
import { XMLParser } from 'fast-xml-parser';

export type CharPr = {
  id: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeout: boolean;
  charSpace: number;
  fontSize?: number;
  textColor?: string;
  fontFamily?: string;
};

export type Run = {
  text: string;
  charPr?: CharPr;
};

export type Paragraph = {
  runs: Run[];
};

export type HwpxDocument = {
  paragraphs: Paragraph[];
  charPrs: Record<string, CharPr>;
  warnings: string[];
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseAttributeValue: false,
  trimValues: false,
  textNodeName: '#text',
  isArray: (name) => ['p', 'run', 't', 'charPr', 'fontRef', 'sec'].includes(name),
});

export async function parseHwpx(file: File): Promise<HwpxDocument> {
  const warnings: string[] = [];
  const buf = await file.arrayBuffer();
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buf);
  } catch (e) {
    throw new Error('HWPX 파일을 ZIP으로 열 수 없습니다. 올바른 HWPX 파일인지 확인하세요.');
  }

  const charPrs = await parseCharProperties(zip, warnings);
  const paragraphs = await parseSections(zip, charPrs, warnings);

  return { paragraphs, charPrs, warnings };
}

async function parseCharProperties(
  zip: JSZip,
  warnings: string[],
): Promise<Record<string, CharPr>> {
  const result: Record<string, CharPr> = {};
  const headerEntry = findFile(zip, /^Contents\/header\.xml$/i);
  if (!headerEntry) {
    warnings.push('Contents/header.xml 을 찾지 못했습니다. 서식 정보가 제한됩니다.');
    return result;
  }
  const xml = await headerEntry.async('string');
  const obj = parser.parse(xml);
  const charPrEls = collectByTag(obj, 'charPr');

  for (const cp of charPrEls) {
    const id = cp['@_id'];
    if (id === undefined || id === null) continue;
    const heightAttr = cp['@_height'];
    const fontSize = heightAttr ? Number(heightAttr) / 100 : undefined;

    const charSpaceAttr = cp['@_charSpace'];
    const charSpace = charSpaceAttr ? Number(charSpaceAttr) : 0;

    let bold = false;
    let italic = false;
    let underline = false;
    let strikeout = false;

    if (cp.bold !== undefined) bold = true;
    if (cp.italic !== undefined) italic = true;
    if (cp.underline !== undefined) {
      const u = Array.isArray(cp.underline) ? cp.underline[0] : cp.underline;
      const type = u && typeof u === 'object' ? u['@_type'] : undefined;
      underline = type ? type !== 'NONE' : true;
    }
    if (cp.strikeout !== undefined) {
      const s = Array.isArray(cp.strikeout) ? cp.strikeout[0] : cp.strikeout;
      const shape = s && typeof s === 'object' ? s['@_shape'] : undefined;
      strikeout = shape ? shape !== 'NONE' : true;
    }

    let fontFamily: string | undefined;
    const fontRefs = collectByTag(cp, 'fontRef');
    if (fontRefs.length > 0) {
      fontFamily = fontRefs[0]['@_face'] || fontRefs[0]['@_font'];
    }

    result[String(id)] = {
      id: String(id),
      bold,
      italic,
      underline,
      strikeout,
      charSpace,
      fontSize,
      textColor: cp['@_textColor'],
      fontFamily,
    };
  }

  return result;
}

async function parseSections(
  zip: JSZip,
  charPrs: Record<string, CharPr>,
  warnings: string[],
): Promise<Paragraph[]> {
  const paragraphs: Paragraph[] = [];
  const sectionFiles = Object.keys(zip.files)
    .filter((n) => /^Contents\/section\d+\.xml$/i.test(n))
    .sort((a, b) => a.localeCompare(b));

  if (sectionFiles.length === 0) {
    warnings.push('Contents/section*.xml 섹션 파일을 찾지 못했습니다.');
    return paragraphs;
  }

  for (const name of sectionFiles) {
    const entry = zip.file(name);
    if (!entry) continue;
    const xml = await entry.async('string');
    const obj = parser.parse(xml);
    const paraEls = collectByTag(obj, 'p');
    for (const pEl of paraEls) {
      paragraphs.push(parseParagraph(pEl, charPrs));
    }
  }

  return paragraphs;
}

function parseParagraph(
  pEl: any,
  charPrs: Record<string, CharPr>,
): Paragraph {
  const runs: Run[] = [];
  const runEls = collectByTag(pEl, 'run');
  for (const r of runEls) {
    const charPrId = r['@_charPrIDRef'];
    const charPr = charPrId !== undefined ? charPrs[String(charPrId)] : undefined;
    const tEls = ensureArray(r.t);
    for (const t of tEls) {
      const text = extractText(t);
      if (text) runs.push({ text, charPr });
    }
  }
  return { runs };
}

function extractText(t: any): string {
  if (t === undefined || t === null) return '';
  if (typeof t === 'string') return t;
  if (typeof t === 'number') return String(t);
  if (typeof t === 'object') {
    const direct = t['#text'];
    if (typeof direct === 'string') return direct;
    if (typeof direct === 'number') return String(direct);
    return '';
  }
  return '';
}

function ensureArray<T>(x: T | T[] | undefined | null): T[] {
  if (x === undefined || x === null) return [];
  return Array.isArray(x) ? x : [x];
}

function collectByTag(root: any, tag: string): any[] {
  const out: any[] = [];
  const visit = (node: any) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item);
      return;
    }
    for (const [key, val] of Object.entries(node)) {
      if (key.startsWith('@_') || key === '#text') continue;
      if (key === tag) {
        if (Array.isArray(val)) out.push(...val);
        else out.push(val);
      } else {
        visit(val);
      }
    }
  };
  visit(root);
  return out;
}

function findFile(zip: JSZip, pattern: RegExp): JSZip.JSZipObject | null {
  for (const name of Object.keys(zip.files)) {
    if (pattern.test(name)) {
      const entry = zip.file(name);
      if (entry) return entry;
    }
  }
  return null;
}
