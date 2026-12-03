import { addressLine, contentWidth, createDoc, footer, header, INK, longDate, MUTED } from '../../common/pdf/layout';

export interface LetterData {
  kind: 'relieving' | 'experience';
  company: { name: string; legalName?: string | null; address?: string | null; city?: string | null; state?: string | null; pincode?: string | null; logo?: Buffer | null };
  employee: { name: string; code: string; designation?: string | null; department?: string | null; dateOfJoining: Date; lastWorkingDate: Date };
  issuedOn: Date;
}

/** Relieving letter or experience certificate on the company's letterhead, with a signature block. */
export function letterPdf(d: LetterData): Promise<Buffer> {
  const relieving = d.kind === 'relieving';
  const title = relieving ? 'Relieving letter' : 'Experience certificate';
  const company = d.company.legalName || d.company.name;
  const { doc, done } = createDoc(`${title} - ${d.employee.name}`, 64);
  const x = doc.page.margins.left;
  const W = contentWidth(doc);

  let y = header(doc, {
    name: company,
    address: addressLine([d.company.address, d.company.city, d.company.state, d.company.pincode]),
    logo: d.company.logo,
    title: '',
  });
  const ref = `${relieving ? 'REL' : 'EXP'}/${d.employee.code}/${d.issuedOn.toISOString().slice(0, 4)}`;
  doc.font('Helvetica').fontSize(10).fillColor(INK);
  doc.text(`Ref: ${ref}`, x, y, { width: W / 2 });
  doc.text(`Date: ${longDate(d.issuedOn)}`, x + W / 2, y, { width: W / 2, align: 'right' });
  y += 40;

  doc.font('Helvetica-Bold').fontSize(13).text(title.toUpperCase(), x, y, { width: W, align: 'center', characterSpacing: 0.6 });
  y = doc.y + 24;

  const designation = d.employee.designation || 'Employee';
  const body = relieving
    ? [
      'To whom it may concern,',
      `This is to certify that ${d.employee.name} (Employee ID ${d.employee.code}), working with us as ${designation}${d.employee.department ? ` in the ${d.employee.department} department` : ''}, has been relieved from the services of ${company} with effect from the close of business hours on ${longDate(d.employee.lastWorkingDate)}.`,
      'All dues have been settled and there are no outstanding obligations from either side as of the date of this letter.',
      `We thank ${d.employee.name} for the contributions made during the tenure with us and wish them success in their future endeavours.`,
    ]
    : [
      'To whom it may concern,',
      `This is to certify that ${d.employee.name} (Employee ID ${d.employee.code}) was employed with ${company} as ${designation}${d.employee.department ? ` in the ${d.employee.department} department` : ''} from ${longDate(d.employee.dateOfJoining)} to ${longDate(d.employee.lastWorkingDate)}.`,
      `During this tenure, ${d.employee.name}'s conduct was found to be satisfactory.`,
      'We wish them all the best in their future endeavours.',
    ];
  doc.font('Helvetica').fontSize(11).fillColor(INK);
  for (const p of body) {
    doc.text(p, x, y, { width: W, align: 'justify', lineGap: 4 });
    y = doc.y + 12;
  }

  y += 28;
  doc.font('Helvetica').fontSize(11).text(`For ${company}`, x, y, { width: W });
  y = doc.y + 48;
  doc.moveTo(x, y).lineTo(x + 170, y).lineWidth(0.75).strokeColor(INK).stroke();
  doc.font('Helvetica-Bold').fontSize(10.5).fillColor(INK).text('Authorised signatory', x, y + 6);
  doc.font('Helvetica').fontSize(9).fillColor(MUTED).text('Human Resources', x, doc.y + 2);

  footer(doc, `${company}${d.company.city ? `, ${d.company.city}` : ''}`, { pageNumbers: false });
  doc.end();
  return done;
}
