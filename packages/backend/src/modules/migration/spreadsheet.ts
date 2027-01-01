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
/** greytHR exports have well under 100 columns; anything wider is refused before memory is spent on it. */
export const MAX_SHEET_COLUMNS = 500;
/** Zip bomb guards: the XML parts read may inflate to this much in total, and a workbook may list this many entries. */
const MAX_INFLATED_BYTES = 20 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 2000;

export function readSpreadsheet(fileName: string, data: Buffer): string[][] {
  const name = fileName.toLowerCase();
  const isZip = data.length > 4 && data.readUInt32LE(0) === 0x04034b50;
  if (name.endsWith('.xls') && !isZip) throw new BadRequestException(`${fileName}: old .xls files are not supported. Open it in Excel and save as .xlsx or .csv.`);
  const rows = isZip ? readXlsx(data, fileName) : parseCsvRows(data.toString('utf8'));
  if (rows.length > MAX_SHEET_ROWS + 20) throw new BadRequestException(`${fileName}: more than ${MAX_SHEET_ROWS} rows; split the file`);
  if (rows.some((r) => r.length > MAX_SHEET_COLUMNS)) throw new BadRequestException(`${fileName}: more than ${MAX_SHEET_COLUMNS} columns; remove the extra columns`);
  // blank rows stay in place so row numbers match what the person sees in Excel
  return rows.map((r) => r.map((c) => (c ?? '').trim()));
}

// ---- zip -------------------------------------------------------------------

interface ZipEntry { method: number; compSize: number; localOffset: number }

/** The zip's directory: entry name -> where its data sits. Nothing is inflated here. */
function zipDirectory(buf: Buffer): Map<string, ZipEntry> {
  // End of central directory: the last 0x06054b50 signature (a trailing comment can follow it)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(eocd + 10);
  if (count > MAX_ZIP_ENTRIES) throw new Error('too many parts');
  let p = buf.readUInt32LE(eocd + 16);
  const out = new Map<string, ZipEntry>();
  for (let n = 0; n < count; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new Error('broken zip directory');
    const nameLen = buf.readUInt16LE(p + 28);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    out.set(name, { method: buf.readUInt16LE(p + 10), compSize: buf.readUInt32LE(p + 20), localOffset: buf.readUInt32LE(p + 42) });
    p += 46 + nameLen + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}

/** Inflates named parts on demand, refusing once all of them together pass the byte budget. */
function zipReader(buf: Buffer) {
  const dir = zipDirectory(buf);
  let budget = MAX_INFLATED_BYTES;
  return (name: string): Buffer | undefined => {
    const e = dir.get(name);
    if (!e) return undefined;
    const lo = e.localOffset;
    if (lo + 30 > buf.length || buf.readUInt32LE(lo) !== 0x04034b50) throw new Error('broken zip entry');
    const start = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28);
    const raw = buf.subarray(start, start + e.compSize);
    let out: Buffer;
    if (e.method === 0) out = raw;
    else if (e.method === 8) {
      try {
        out = inflateRawSync(raw, { maxOutputLength: budget });
      } catch {
        throw new Error('the file unpacks to more than 20 MB');
      }
    } else throw new Error(`unsupported zip compression ${e.method}`);
    budget -= out.length;
    if (budget < 0) throw new Error('the file unpacks to more than 20 MB');
    return out;
  };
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

/**
 * Each `<name ...>body</name>` or `<name .../>` in order, in one pass over the text: an unclosed tag ends the scan, so
 * a broken or crafted file costs no more time than a good one of the same size.
 */
export function* elements(xml: string, name: string): Generator<{ tag: string; body: string }> {
  const open = `<${name}`;
  const close = `</${name}>`;
  let at = 0;
  while ((at = xml.indexOf(open, at)) >= 0) {
    const after = at + open.length;
    if (!/[\s/>]/.test(xml.charAt(after))) { at = after; continue; } // a longer name, such as <cols> for <c
    const end = xml.indexOf('>', after);
    if (end < 0) return;
    const tag = xml.slice(at, end + 1);
    if (tag.endsWith('/>')) { yield { tag, body: '' }; at = end + 1; continue; }
    const stop = xml.indexOf(close, end + 1);
    if (stop < 0) return;
    yield { tag, body: xml.slice(end + 1, stop) };
    at = stop + close.length;
  }
}

const firstBody = (xml: string, name: string): string | undefined => {
  for (const e of elements(xml, name)) return e.body;
  return undefined;
};

/** All <t> runs inside a fragment, joined: covers plain and rich-text strings. */
const textOf = (xml: string) => [...elements(xml, 't')].map((e) => decodeXml(e.body)).join('');

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

function colIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/i)?.[0].toUpperCase() ?? 'A';
  let n = 0;
  for (const ch of letters.slice(0, 4)) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function readXlsx(data: Buffer, fileName: string): string[][] {
  // only the workbook, its relationships, the shared strings and the first sheet are ever unpacked
  let part: (name: string) => Buffer | undefined;
  let workbook: string | undefined;
  let rels = '';
  const unreadable = (e: unknown) => new BadRequestException(`${fileName}: could not read the Excel file (${(e as Error).message}). Save it again as .xlsx or .csv.`);
  try {
    part = zipReader(data);
    workbook = part('xl/workbook.xml')?.toString('utf8');
    rels = part('xl/_rels/workbook.xml.rels')?.toString('utf8') ?? '';
  } catch (e) {
    throw unreadable(e);
  }
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const firstSheet = workbook && elements(workbook, 'sheet').next().value?.tag;
  const rid = firstSheet && (attr(firstSheet, 'r:id') ?? attr(firstSheet, 'id'));
  if (rid) {
    const rel = [...elements(rels, 'Relationship')].map((e) => e.tag).find((r) => attr(r, 'Id') === rid);
    const target = rel && attr(rel, 'Target');
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  }
  let sheet: string | undefined;
  let sharedXml = '';
  try {
    sheet = part(sheetPath)?.toString('utf8');
    sharedXml = part('xl/sharedStrings.xml')?.toString('utf8') ?? '';
  } catch (e) {
    throw unreadable(e);
  }
  if (!sheet) throw new BadRequestException(`${fileName}: the workbook has no readable first sheet`);

  const shared = [...elements(sharedXml, 'si')].map((e) => textOf(e.body));
  const rows: string[][] = [];
  for (const row of elements(sheet, 'row')) {
    const cells: string[] = [];
    let next = 0;
    for (const { tag, body } of elements(row.body, 'c')) {
      const ref = attr(tag, 'r');
      const idx = ref ? colIndex(ref) : next;
      // bounds before any padding: a crafted r="ZZZZZZZ1" must not allocate millions of cells
      if (idx >= MAX_SHEET_COLUMNS) throw new BadRequestException(`${fileName}: more than ${MAX_SHEET_COLUMNS} columns; remove the extra columns`);
      next = idx + 1;
      const type = attr(tag, 't');
      const v = firstBody(body, 'v');
      let value = '';
      if (type === 's') value = v !== undefined ? shared[Number(v)] ?? '' : '';
      else if (type === 'inlineStr') value = textOf(body);
      else if (type === 'b') value = v === '1' ? 'TRUE' : 'FALSE';
      else value = v !== undefined ? decodeXml(v) : '';
      while (cells.length < idx) cells.push('');
      cells[idx] = value;
    }
    // keep Excel's row numbers: a row sits at its r index, gaps stay as empty rows
    const r = Number(attr(row.tag, 'r'));
    const at = Number.isInteger(r) && r > 0 ? r - 1 : rows.length;
    // a crafted r="300000000" must not allocate that many rows
    if (at >= MAX_SHEET_ROWS + 20) throw new BadRequestException(`${fileName}: more than ${MAX_SHEET_ROWS} rows; split the file`);
    while (rows.length < at) rows.push([]);
    rows[at] = cells;
  }
  while (rows.length && !rows[rows.length - 1].some((c) => c.trim() !== '')) rows.pop();
  return rows;
}
