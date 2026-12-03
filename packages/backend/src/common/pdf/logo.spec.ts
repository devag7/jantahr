import { deflateSync } from 'node:zlib';
import { PdfService } from '../../modules/payroll/reports/pdf.service';
import { CompanyService, logoKind } from '../../modules/core-hr/company/company.service';

/** A real 2 x 2 PNG (RGB, or RGBA with `alpha`), built here so the test needs no fixture file. Options make broken ones. */
function png(o: { alpha?: boolean; idat?: Buffer; size?: number; interlace?: boolean } = {}): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const sum = Buffer.alloc(4); sum.writeUInt32BE(crc(body));
    return Buffer.concat([len, body, sum]);
  };
  const side = o.size ?? 2;
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(side, 0); ihdr.writeUInt32BE(side, 4); ihdr[8] = 8; ihdr[9] = o.alpha ? 6 : 2; ihdr[12] = o.interlace ? 1 : 0;
  const px = o.alpha ? 4 : 3;
  const raw = Buffer.alloc((side * px + 1) * side, 0x80);
  for (let r = 0; r < side; r++) raw[r * (side * px + 1)] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', o.idat ?? deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const slip = (logo: Buffer | null) => ({
  company: { name: 'Sahyadri Softworks', address: 'Pune', logo },
  employee: { code: 'E1', name: 'Vikram Singh', doj: '2024-01-01' },
  month: 11, year: 2026, paymentDays: 30, totalDays: 30, lop: 0,
  earnings: [{ name: 'Basic', amount: 50000 }], deductions: [{ name: 'PF', amount: 1800 }],
  gross: 50000, totalDeductions: 1800, net: 48200, employer: { pf: 1800, esi: 0 }, regime: 'NEW',
});

describe('company logo on PDFs', () => {
  const pdf = new PdfService();

  it('draws a PNG logo into the payslip', async () => {
    const out = (await pdf.payslip(slip(png()))).toString('latin1');
    expect(out.startsWith('%PDF')).toBe(true);
    expect(out).toMatch(/\/Subtype \/Image/);
  });

  it('draws a transparent (RGBA) PNG', async () => {
    const out = (await pdf.payslip(slip(png({ alpha: true })))).toString('latin1');
    expect(out).toMatch(/\/Subtype \/Image/);
  });

  it('a PNG with damaged image data is left out instead of failing the PDF later', async () => {
    const out = (await pdf.payslip(slip(png({ idat: Buffer.from('garbage, not zlib data') })))).toString('latin1');
    expect(out.startsWith('%PDF')).toBe(true);
    expect(out).not.toMatch(/\/Subtype \/Image/);
  });

  it('a broken logo is left out and the payslip still renders', async () => {
    const out = (await pdf.payslip(slip(Buffer.from('not an image at all')))).toString('latin1');
    expect(out.startsWith('%PDF')).toBe(true);
    expect(out).not.toMatch(/\/Subtype \/Image/);
  });

  it('no logo: no image, same as before', async () => {
    const out = (await pdf.payslip(slip(null))).toString('latin1');
    expect(out).not.toMatch(/\/Subtype \/Image/);
  });
});

describe('logo upload checks', () => {
  it('recognises PNG and JPEG by their bytes', () => {
    expect(logoKind(png())).toBe('png');
    expect(logoKind(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBe('jpeg');
    expect(logoKind(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
  });

  const svc = () => {
    const saved: string[] = [];
    const prisma = { company: { findUnique: async () => ({ id: 'c1', logo: null }), update: async () => ({}) } };
    const storage = { saveDataUrl: async (_f: string, d: string) => { saved.push(d); return 'company-logos/c1/x.png'; }, remove: async () => undefined };
    return { s: new CompanyService(prisma as any, storage as any, {} as any), saved };
  };

  it('accepts a PNG data URL and stores it', async () => {
    const { s, saved } = svc();
    await expect(s.setLogo('c1', `data:image/png;base64,${png().toString('base64')}`)).resolves.toEqual({ logo: 'company-logos/c1/x.png' });
    expect(saved).toHaveLength(1);
  });

  it('refuses a file whose bytes do not match the declared type', async () => {
    const { s } = svc();
    await expect(s.setLogo('c1', `data:image/png;base64,${Buffer.from('GIF89a....').toString('base64')}`)).rejects.toThrow(/not a PNG or JPEG/);
  });

  it('refuses damaged, interlaced and oversized PNGs', async () => {
    const { s } = svc();
    const up = (b: Buffer) => s.setLogo('c1', `data:image/png;base64,${b.toString('base64')}`);
    await expect(up(png({ idat: Buffer.from('garbage') }))).rejects.toThrow(/damaged/);
    await expect(up(png({ interlace: true }))).rejects.toThrow(/non-interlaced/);
    await expect(up(png({ size: 30000, idat: deflateSync(Buffer.alloc(10)) }))).rejects.toThrow(/3000 pixels/);
  });

  it('refuses other image types and oversize files', async () => {
    const { s } = svc();
    await expect(s.setLogo('c1', 'data:image/svg+xml;base64,PHN2Zy8+')).rejects.toThrow(/PNG or JPEG/);
    const big = Buffer.concat([png(), Buffer.alloc(600 * 1024)]);
    await expect(s.setLogo('c1', `data:image/png;base64,${big.toString('base64')}`)).rejects.toThrow(/512 KB/);
  });
});
