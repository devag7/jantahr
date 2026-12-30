import { inflateSync } from 'node:zlib';
import PDFDocument = require('pdfkit');

/**
 * Shared layout for every PDF the API produces (payslips, tax statements, invoices, letters).
 * Plain, print-first documents in the style of Indian payroll and billing paperwork: company header,
 * hairline-ruled tables, right-aligned amounts with Indian digit grouping, no colour fills beyond a light header tint.
 * Built-in Helvetica only, so nothing has to ship with the serverless bundle (it has no rupee glyph: amounts say "Rs.").
 */
export type Doc = InstanceType<typeof PDFDocument>;

export const INK = '#1d1d1f';
export const MUTED = '#6e6e73';
export const RULE = '#c7c7cc';
export const SOFT = '#f5f5f7';

export const MARGIN = 40;
/** Space kept free at the bottom of every page for the footer. */
const FOOTER_SPACE = 56;
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Largest logo side, in pixels: sharp in a 96 x 44 point header many times over, and cheap to embed in every PDF. */
export const MAX_LOGO_SIDE = 3000;

/** PNG or JPEG, judged by the file's bytes rather than its name or declared type. */
export function logoKind(buf: Buffer): 'png' | 'jpeg' | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  return null;
}

/**
 * Why a logo cannot go on a PDF, or null when it can. pdfkit decodes PNG data only when the document is written, after any
 * try/catch around `doc.image` has returned, so a damaged file would fail the whole PDF: check the size and decode it here first.
 */
export function logoProblem(buf: Buffer): string | null {
  return logoInfo(buf).problem;
}

/** The logo's pixel size, or the reason it cannot be used. */
export function logoInfo(buf: Buffer): { problem: string | null; width: number; height: number } {
  const bad = (problem: string) => ({ problem, width: 0, height: 0 });
  const kind = logoKind(buf);
  if (!kind) return bad('That file is not a PNG or JPEG image');
  let w = 0, h = 0;
  if (kind === 'png') {
    if (buf.length < 33 || buf.toString('latin1', 12, 16) !== 'IHDR') return bad('That PNG file is damaged');
    w = buf.readUInt32BE(16); h = buf.readUInt32BE(20);
    if (buf[28] !== 0) return bad('Save the logo as a non-interlaced PNG');
    const idat: Buffer[] = [];
    for (let i = 8; i + 8 <= buf.length;) {
      const len = buf.readUInt32BE(i);
      const type = buf.toString('latin1', i + 4, i + 8);
      if (i + 12 + len > buf.length) return bad('That PNG file is damaged');
      if (type === 'IDAT') idat.push(buf.subarray(i + 8, i + 8 + len));
      if (type === 'IEND') break;
      i += 12 + len;
    }
    if (w < 1 || h < 1 || w > MAX_LOGO_SIDE || h > MAX_LOGO_SIDE) return bad(`The logo must be at most ${MAX_LOGO_SIDE} pixels on each side`);
    try { inflateSync(Buffer.concat(idat), { maxOutputLength: 4 * (w * 8 + 1) * h }); } catch { return bad('That PNG file is damaged'); }
    return { problem: null, width: w, height: h };
  }
  // JPEG: find the frame header (SOFn) for the size; pdfkit embeds JPEG data as it is, without decoding it
  for (let i = 2; i + 9 < buf.length;) {
    if (buf[i] !== 0xff) return bad('That JPEG file is damaged');
    const marker = buf[i + 1];
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7);
      if (w < 1 || h < 1 || w > MAX_LOGO_SIDE || h > MAX_LOGO_SIDE) return bad(`The logo must be at most ${MAX_LOGO_SIDE} pixels on each side`);
      return { problem: null, width: w, height: h };
    }
    i += 2 + len;
  }
  return bad('That JPEG file is damaged');
}

export function createDoc(title: string, margin = MARGIN): { doc: Doc; done: Promise<Buffer> } {
  const doc = new PDFDocument({ size: 'A4', margin, bufferPages: true, info: { Title: title, Producer: 'JantaHR', Creator: 'JantaHR' } });
  const done = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  return { doc, done };
}

export const contentWidth = (doc: Doc) => doc.page.width - doc.page.margins.left - doc.page.margins.right;
const bottom = (doc: Doc) => doc.page.height - FOOTER_SPACE;

/** 1,55,109.00 (Indian digit grouping, always two decimals). */
export function money(n: number): string {
  return new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number.isFinite(n) ? n : 0);
}

/** 16 Aug 2023 from a Date or an ISO date string; '' for nothing. */
export function longDate(d?: Date | string | null): string {
  if (!d) return '';
  const iso = typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10);
  const [y, m, day] = iso.split('-').map(Number);
  if (!y || !m || !day) return String(d);
  return `${day} ${MONTHS_SHORT[m - 1]} ${y}`;
}

/** Masked identifiers read better with a short run: ******005E -> XXXXXX005E, **********6005 -> XXXXXX6005. */
export function masked(v?: string | null): string {
  if (!v) return '';
  return v.replace(/\*+/g, (run) => 'X'.repeat(Math.min(run.length, 6)));
}

export function addressLine(parts: (string | null | undefined)[]): string {
  return parts.map((p) => (p ?? '').trim()).filter(Boolean).join(', ');
}

/** Moves to a new page when `need` points do not fit above the footer; returns the y to draw at. */
export function ensureSpace(doc: Doc, y: number, need: number): number {
  if (y + need <= bottom(doc)) return y;
  doc.addPage();
  return doc.page.margins.top;
}

export interface HeaderInfo {
  name: string;
  address?: string;
  /** Extra identity lines under the address (e.g. "GSTIN 27AAAAA0000A1Z5"). */
  lines?: string[];
  /** The company's logo (PNG or JPEG), drawn left of the name. A missing or unreadable image is skipped, never fatal. */
  logo?: Buffer | null;
  title: string;
  subtitle?: string;
  /** Small lines under the subtitle on the right (e.g. invoice number and date). */
  meta?: string[];
}

/** Company name and address on the left, document title on the right, a hairline under both. Returns the next y. */
export function header(doc: Doc, h: HeaderInfo): number {
  const x = doc.page.margins.left;
  const W = contentWidth(doc);
  const top = doc.page.margins.top;
  const rightW = h.title ? 190 : 0;
  let tx = x;
  let logoBottom = top;
  const logo = h.logo?.length ? logoInfo(h.logo) : null;
  if (h.logo && logo && !logo.problem) {
    try {
      // fit inside a 96 x 44 box, so wide wordmarks and square marks both read at a sensible size
      const scale = Math.min(96 / logo.width, 44 / logo.height);
      doc.image(h.logo, x, top, { width: logo.width * scale, height: logo.height * scale });
      tx = x + logo.width * scale + 12;
      logoBottom = top + logo.height * scale;
    } catch { /* pdfkit could not read it after all: leave it out */ }
  }
  const leftW = W - rightW - 16 - (tx - x);

  doc.font('Helvetica-Bold').fontSize(14).fillColor(INK).text(h.name, tx, top, { width: leftW });
  let ly = doc.y + 3;
  doc.font('Helvetica').fontSize(8.5).fillColor(MUTED);
  if (h.address) { doc.text(h.address, tx, ly, { width: leftW, lineGap: 1 }); ly = doc.y + 1; }
  for (const l of h.lines ?? []) { doc.text(l, tx, ly, { width: leftW }); ly = doc.y + 1; }
  ly = Math.max(ly, logoBottom);

  let ry = top;
  if (h.title) { doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(h.title, x + W - rightW, top + 1, { width: rightW, align: 'right' }); ry = doc.y + 3; }
  doc.font('Helvetica').fontSize(9).fillColor(MUTED);
  if (h.subtitle) { doc.text(h.subtitle, x + W - rightW, ry, { width: rightW, align: 'right' }); ry = doc.y + 1; }
  for (const m of h.meta ?? []) { doc.text(m, x + W - rightW, ry, { width: rightW, align: 'right' }); ry = doc.y + 1; }

  const y = Math.max(ly, ry) + 10;
  doc.moveTo(x, y).lineTo(x + W, y).lineWidth(1).strokeColor(INK).stroke();
  return y + 14;
}

/** Small uppercase label above a block. Returns the next y. */
export function sectionLabel(doc: Doc, y: number, label: string): number {
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(MUTED).text(label.toUpperCase(), doc.page.margins.left, y, { characterSpacing: 0.4 });
  return y + 12;
}

/**
 * Label/value pairs in a ruled box, `columns` pairs per row (default 2), each value wrapping in its cell.
 * Empty values print as "-" so the grid keeps its shape. Returns the next y.
 */
export function detailGrid(doc: Doc, y: number, pairs: [string, string | null | undefined][], columns = 2): number {
  const x = doc.page.margins.left;
  const W = contentWidth(doc);
  const cellW = W / columns;
  const labelW = Math.min(96, cellW * 0.42);
  const pad = 8;
  const rows: [string, string][][] = [];
  for (let i = 0; i < pairs.length; i += columns) rows.push(pairs.slice(i, i + columns).map(([k, v]) => [k, v && String(v).trim() ? String(v) : '-']));

  const rowH = (row: [string, string][]) => Math.max(...row.map(([k, v]) => {
    doc.font('Helvetica').fontSize(8.5);
    const kh = doc.heightOfString(k, { width: labelW - 6 });
    doc.font('Helvetica-Bold').fontSize(9);
    const vh = doc.heightOfString(v, { width: cellW - labelW - pad * 2 });
    return Math.max(kh, vh);
  })) + 9;

  const total = rows.reduce((t, r) => t + rowH(r), 0) + 6;
  y = ensureSpace(doc, y, Math.min(total, 200));
  const startY = y;
  let cy = y + 4;
  for (const row of rows) {
    const h = rowH(row);
    if (cy + h > bottom(doc)) { // grid split across pages: close this box, open a new one
      doc.rect(x, startY, W, cy - startY + 2).lineWidth(0.75).strokeColor(RULE).stroke();
      doc.addPage();
      return detailGrid(doc, doc.page.margins.top, rows.slice(rows.indexOf(row)).flat(), columns);
    }
    row.forEach(([k, v], i) => {
      const cx = x + i * cellW + pad;
      doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(k, cx, cy + 4, { width: labelW - 6 });
      doc.font('Helvetica-Bold').fontSize(9).fillColor(INK).text(v, cx + labelW, cy + 3.5, { width: cellW - labelW - pad * 2 });
    });
    cy += h;
  }
  const endY = cy + 2;
  doc.rect(x, startY, W, endY - startY).lineWidth(0.75).strokeColor(RULE).stroke();
  for (let i = 1; i < columns; i++) doc.moveTo(x + i * cellW, startY).lineTo(x + i * cellW, endY).stroke();
  return endY + 16;
}

export interface Column { label: string; width: number; align?: 'left' | 'right' | 'center' }

/**
 * Ruled table with a tinted header row, measured row heights (long names wrap) and page breaks that repeat the header.
 * `widths` are fractions of the content width. `bold` rows (totals) get a rule above and bold text. Returns the next y.
 */
export function table(doc: Doc, y: number, columns: Column[], rows: { cells: string[]; bold?: boolean; muted?: boolean }[], opts: { dividers?: number[] } = {}): number {
  const x = doc.page.margins.left;
  const W = contentWidth(doc);
  const ws = columns.map((c) => c.width * W);
  const xs = ws.map((_, i) => x + ws.slice(0, i).reduce((a, b) => a + b, 0));
  const pad = 7;
  const headH = 20;

  const drawHead = (hy: number) => {
    doc.rect(x, hy, W, headH).fill(SOFT);
    doc.font('Helvetica-Bold').fontSize(8).fillColor(INK);
    columns.forEach((c, i) => doc.text(c.label, xs[i] + pad, hy + 6.5, { width: ws[i] - pad * 2, align: c.align ?? 'left' }));
    doc.moveTo(x, hy).lineTo(x + W, hy).moveTo(x, hy + headH).lineTo(x + W, hy + headH).lineWidth(0.75).strokeColor(RULE).stroke();
    return hy + headH;
  };
  const heightOf = (r: { cells: string[]; bold?: boolean }) => Math.max(...r.cells.map((cell, i) => {
    doc.font(r.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
    return doc.heightOfString(cell || ' ', { width: ws[i] - pad * 2 });
  })) + 10;

  y = ensureSpace(doc, y, headH + heightOf(rows[0] ?? { cells: [' '] }));
  let top = y;
  y = drawHead(y);
  const closeBox = (endY: number) => {
    doc.lineWidth(0.75).strokeColor(RULE);
    doc.moveTo(x, top).lineTo(x, endY).moveTo(x + W, top).lineTo(x + W, endY).stroke();
    for (const d of opts.dividers ?? []) doc.moveTo(xs[d], top).lineTo(xs[d], endY).stroke();
  };
  for (const r of rows) {
    const h = heightOf(r);
    if (y + h > bottom(doc)) {
      closeBox(y);
      doc.addPage();
      top = doc.page.margins.top;
      y = drawHead(top);
    }
    if (r.bold) doc.moveTo(x, y).lineTo(x + W, y).lineWidth(0.75).strokeColor(INK).stroke();
    doc.font(r.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(r.muted ? MUTED : INK);
    r.cells.forEach((cell, i) => { if (cell) doc.text(cell, xs[i] + pad, y + 5.5, { width: ws[i] - pad * 2, align: columns[i].align ?? 'left' }); });
    y += h;
    doc.moveTo(x, y).lineTo(x + W, y).lineWidth(0.5).strokeColor(RULE).stroke();
  }
  closeBox(y);
  return y + 16;
}

/** A ruled box with a label and a big amount on the left and supporting text on the right (net pay, invoice total). */
export function amountBox(doc: Doc, y: number, label: string, amount: string, note?: string): number {
  const x = doc.page.margins.left;
  const W = contentWidth(doc);
  const leftW = 220;
  doc.font('Helvetica').fontSize(8.5);
  const noteH = note ? doc.heightOfString(note, { width: W - leftW - 24 }) : 0;
  const h = Math.max(48, noteH + 22);
  y = ensureSpace(doc, y, h);
  doc.rect(x, y, W, h).lineWidth(1).strokeColor(INK).stroke();
  doc.font('Helvetica').fontSize(8.5).fillColor(MUTED).text(label, x + 12, y + 10, { width: leftW });
  doc.font('Helvetica-Bold').fontSize(15).fillColor(INK).text(amount, x + 12, y + 23, { width: leftW });
  if (note) doc.font('Helvetica').fontSize(8.5).fillColor(INK).text(note, x + leftW + 12, y + (h - noteH) / 2, { width: W - leftW - 24, align: 'right' });
  return y + h + 14;
}

/** Muted paragraph in the content width. Returns the next y. */
export function note(doc: Doc, y: number, text: string, size = 8): number {
  const W = contentWidth(doc);
  doc.font('Helvetica').fontSize(size);
  y = ensureSpace(doc, y, doc.heightOfString(text, { width: W }) + 4);
  doc.fillColor(MUTED).text(text, doc.page.margins.left, y, { width: W, lineGap: 1 });
  return doc.y + 8;
}

/** Footer on every page: a hairline, the left text and "Page n of m". Call once, right before doc.end(). */
/** The line at the foot of a document that names the software that made it, with a link to it. */
export interface Credit { text: string; url: string }

export function footer(doc: Doc, left: string, opts: { pageNumbers?: boolean; credit?: Credit } = {}) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const x = doc.page.margins.left;
    const W = contentWidth(doc);
    const fy = doc.page.height - 40;
    // writing below the bottom margin would make pdfkit add a page: lift it for the footer only
    const keep = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.moveTo(x, fy - 6).lineTo(x + W, fy - 6).lineWidth(0.5).strokeColor(RULE).stroke();
    doc.font('Helvetica').fontSize(7.5).fillColor(MUTED).text(left, x, fy, { width: W - 90, height: 20, ellipsis: true });
    if (opts.pageNumbers !== false) doc.text(`Page ${i - range.start + 1} of ${range.count}`, x + W - 80, fy, { width: 80, align: 'right', lineBreak: false });
    if (opts.credit) doc.fontSize(7).text(opts.credit.text, x, fy + 11, { width: W, lineBreak: false, link: opts.credit.url });
    doc.page.margins.bottom = keep;
  }
}
