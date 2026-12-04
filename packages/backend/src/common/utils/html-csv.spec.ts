import { escapeHtml } from './html';
import { neutraliseFormula, toCsv } from './csv';

describe('escapeHtml', () => {
  it('escapes markup and quotes', () => {
    expect(escapeHtml(`<a href="x">Reset</a> & 'y'`)).toBe('&lt;a href=&quot;x&quot;&gt;Reset&lt;/a&gt; &amp; &#39;y&#39;');
    expect(escapeHtml(undefined)).toBe('');
  });
});

describe('CSV formula injection', () => {
  it('neutralises cells a spreadsheet would run', () => {
    for (const v of ['=HYPERLINK("http://x")', '+1+1', '-2+3', '@SUM(A1)', '\t=1', '\r=1']) expect(neutraliseFormula(v).startsWith("'")).toBe(true);
  });
  it('leaves plain text and numbers alone', () => {
    for (const v of ['Sick leave', '-1500.50', '42', '']) expect(neutraliseFormula(v)).toBe(v);
  });
  it('toCsv applies it to string cells only', () => {
    expect(toCsv([{ reason: '=1+1', amount: -5 }])).toBe("reason,amount\n'=1+1,-5");
  });
});
