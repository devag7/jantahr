import { BadRequestException } from '@nestjs/common';
import { inflateRawSync } from 'zlib';
import { parseCsvRows } from '../../common/utils/csv';

/**
 * Reads the first sheet of an uploaded spreadsheet (.xlsx or .csv) as rows of text cells.
 *
 * The .xlsx reader is deliberately small and dependency-free: an .xlsx file is a zip of XML parts, and we only need
 * the shared strings and the first worksheet's cell values. Cell text is returned exactly as stored, so long numbers
 * (bank accounts, UANs) keep their digits, and date cells arrive as Excel serial numbers for the date parser to convert.
 */
export const MAX_SHEET_ROWS = 5000;
const MAX_PART_BYTES = 40 * 1024 * 1024; // a zip bomb guard: no single XML part may inflate beyond this

export function readSpreadsheet(fileName: string, data: Buffer): string[][] {
  const name = fileName.toLowerCase();
  const isZip = data.length > 4 && data.readUInt32LE(0) === 0x04034b50;
  if (name.endsWith('.xls') && !isZip) throw new BadRequestException(`${fileName}: old .xls files are not supported. Open it in Excel and save as .xlsx or .csv.`);
  const rows = isZip ? readXlsx(data, fileName) : parseCsvRows(data.toString('utf8'));
  if (rows.length > MAX_SHEET_ROWS) throw new BadRequestException(`${fileName}: more than ${MAX_SHEET_ROWS} rows; split the file`);
  // blank rows stay in place so row numbers match what the person sees in Excel
  return rows.map((r) => r.map((c) => (c ?? '').trim()));
}

// ---- zip -------------------------------------------------------------------

function unzip(buf: Buffer, wanted: (name: string) => boolean): Map<string, Buffer> {
  // End of central directory: the last 0x06054b50 signature (a trailing comment can follow it)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const out = new Map<string, Buffer>();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('broken zip directory');
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (!wanted(name)) continue;
    if (buf.readUInt32LE(localOffset) !== 0x04034b50) throw new Error('broken zip entry');
    const start = localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
    const raw = buf.subarray(start, start + compSize);
    if (method === 0) out.set(name, raw);
    else if (method === 8) out.set(name, inflateRawSync(raw, { maxOutputLength: MAX_PART_BYTES }));
    else throw new Error(`unsupported zip compression ${method}`);
  }
  return out;
}

// ---- xml -------------------------------------------------------------------

export function decodeXml(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#[0-9]+|amp|lt|gt|quot|apos);/gi, (_m, e: string) => {
    const k = e.toLowerCase();
    if (k === 'amp') return '&';
    if (k === 'lt') return '<';
    if (k === 'gt') return '>';
    if (k === 'quot') return '"';
    if (k === 'apos') return "'";
    return String.fromCodePoint(k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
  });
}

/** All <t> runs inside a fragment, joined: covers plain and rich-text strings. */
const textOf = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1])).join('');

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

function colIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? 'A';
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function readXlsx(data: Buffer, fileName: string): string[][] {
  let parts: Map<string, Buffer>;
  try {
    parts = unzip(data, (n) => n === 'xl/workbook.xml' || n === 'xl/_rels/workbook.xml.rels' || n === 'xl/sharedStrings.xml' || /^xl\/worksheets\/[^/]+\.xml$/.test(n));
  } catch (e) {
    throw new BadRequestException(`${fileName}: could not read the Excel file (${(e as Error).message}). Save it again as .xlsx or .csv.`);
  }
  const workbook = parts.get('xl/workbook.xml')?.toString('utf8');
  const rels = parts.get('xl/_rels/workbook.xml.rels')?.toString('utf8') ?? '';
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const firstSheet = workbook?.match(/<sheet\s[^>]*>/)?.[0];
  const rid = firstSheet && (attr(firstSheet, 'r:id') ?? attr(firstSheet, 'id'));
  if (rid) {
    const rel = [...rels.matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]).find((r) => attr(r, 'Id') === rid);
    const target = rel && attr(rel, 'Target');
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }
  const sheet = parts.get(sheetPath)?.toString('utf8');
  if (!sheet) throw new BadRequestException(`${fileName}: the workbook has no readable first sheet`);

  const shared = [...(parts.get('xl/sharedStrings.xml')?.toString('utf8') ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1]));
  const rows: string[][] = [];
  for (const rm of sheet.matchAll(/<row(?:\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const cells: string[] = [];
    let next = 0;
    for (const cm of (rm[1] ?? '').matchAll(/<c(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const tag = cm[1] ?? '';
      const body = cm[2] ?? '';
      const ref = attr(tag, 'r');
      const idx = ref ? colIndex(ref) : next;
      next = idx + 1;
      const type = attr(tag, 't');
      const v = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
      let value = '';
      if (type === 's') value = v !== undefined ? shared[Number(v)] ?? '' : '';
      else if (type === 'inlineStr') value = textOf(body);
      else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE';
      else value = v !== undefined ? decodeXml(v) : '';
      while (cells.length < idx) cells.push('');
      cells[idx] = value;
    }
    // keep Excel's row numbers: a row sits at its r index, gaps stay as empty rows
    const r = Number(attr(rm[0], 'r'));
    const at = Number.isInteger(r) && r > 0 ? r - 1 : rows.length;
    while (rows.length < at) rows.push([]);
    rows[at] = cells;
  }
  while (rows.length && !rows[rows.length - 1].some((c) => c.trim() !== '')) rows.pop();
  return rows;
}
