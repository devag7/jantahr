import { BillingInvoice } from '@prisma/client';
import { PLANS, PlanKey } from './plans';
import { amountInWords } from '../../common/utils/money';
import { amountBox, createDoc, detailGrid, footer, header, longDate, money, note, table } from '../../common/pdf/layout';

const rs = (paise: number) => money(paise / 100);

export interface Seller { name: string; address: string; state: string; gstin: string; sac: string }

/**
 * GST tax invoice (Rule 46 fields: supplier & recipient details, number, date, SAC, taxable value, tax split, total).
 * A seller without a GSTIN is not registered under GST: the document is then a plain invoice with no tax lines.
 */
export function invoicePdf(inv: BillingInvoice, seller: Seller): Promise<Buffer> {
  const title = seller.gstin ? 'Tax invoice' : 'Invoice';
  const { doc, done } = createDoc(`${title} ${inv.number}`, 48);

  let y = header(doc, {
    name: seller.name,
    address: seller.address,
    lines: [`State: ${seller.state}`, ...(seller.gstin ? [`GSTIN: ${seller.gstin}`] : [])],
    title,
    subtitle: `No. ${inv.number}`,
    meta: [`Date: ${longDate(inv.issuedAt)}`],
  });

  y = detailGrid(doc, y, [
    ['Billed to', inv.buyerName], ['Invoice number', inv.number],
    ['Buyer GSTIN', inv.buyerGstin || 'Not provided'], ['Invoice date', longDate(inv.issuedAt)],
    ['Place of supply', inv.buyerState], ['Service period', `${longDate(inv.periodStart)} to ${longDate(inv.periodEnd)}`],
  ]);

  const plan = PLANS[inv.plan as PlanKey]?.name ?? inv.plan;
  const rows: { cells: string[]; bold?: boolean }[] = [
    { cells: [`JantaHR ${plan} plan, ${inv.cycle === 'ANNUAL' ? 'yearly' : 'monthly'} subscription`, seller.sac, String(inv.seats), rs(inv.taxablePaise)] },
  ];
  const tax = inv.igstPaise + inv.cgstPaise + inv.sgstPaise;
  if (tax) {
    rows.push({ cells: ['Taxable value', '', '', rs(inv.taxablePaise)], bold: true });
    if (inv.igstPaise) rows.push({ cells: ['IGST @ 18%', '', '', rs(inv.igstPaise)] });
    else rows.push({ cells: ['CGST @ 9%', '', '', rs(inv.cgstPaise)] }, { cells: ['SGST @ 9%', '', '', rs(inv.sgstPaise)] });
  }
  rows.push({ cells: ['Total', '', '', rs(inv.totalPaise)], bold: true });
  y = table(doc, y, [
    { label: 'Description', width: 0.52 }, { label: 'SAC', width: 0.14 }, { label: 'Employees', width: 0.14, align: 'right' }, { label: 'Amount (Rs.)', width: 0.2, align: 'right' },
  ], rows);

  y = amountBox(doc, y, 'Amount paid', `Rs. ${rs(inv.totalPaise)}`, amountInWords(Math.round(inv.totalPaise / 100)));
  const lines = [
    `Paid via ${inv.provider}${inv.providerPaymentId ? ` (payment ${inv.providerPaymentId})` : ''}.`,
    seller.gstin ? 'Tax payable on reverse charge: No.' : 'GST not charged: the supplier is not registered under GST.',
  ];
  note(doc, y, lines.join('\n'), 8.5);

  footer(doc, 'This is a computer-generated invoice and does not require a signature.');
  doc.end();
  return done;
}
