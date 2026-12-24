import { parseCsv } from '../../../common/utils/csv';
import { normaliseImportRow } from './import-row';

describe('employee import rows', () => {
  it('takes the template as is', () => {
    const [raw] = parseCsv('firstName,lastName,email,gender,dateOfJoining,department,designation,ctc\nAsha,Rao,asha.rao@company.com,FEMALE,2026-10-01,Engineering,Software Engineer,1200000\n');
    const { row, errors } = normaliseImportRow(raw);
    expect(errors).toEqual([]);
    expect(row).toMatchObject({ firstName: 'Asha', lastName: 'Rao', email: 'asha.rao@company.com', gender: 'FEMALE', dateOfJoining: '2026-10-01', department: 'Engineering', ctc: 1200000, employmentType: 'Full-time' });
  });

  it('reads a sheet saved from Excel: plain headings, day-first dates, formatted amounts', () => {
    const [raw] = parseCsv('Employee Name,Email ID,Gender,Date of Joining,DOB,Annual CTC,PAN,IFSC\nRahul Kumar Sharma,Rahul@Firm.in,M,01/10/2026,5-Mar-1995,"₹6,00,000",abcde1234f,hdfc0001234\n');
    const { row, errors } = normaliseImportRow(raw);
    expect(errors).toEqual([]);
    expect(row).toMatchObject({
      firstName: 'Rahul', middleName: 'Kumar', lastName: 'Sharma', email: 'rahul@firm.in', gender: 'MALE', dateOfJoining: '2026-10-01', dateOfBirth: '1995-03-05',
      ctc: 600000, panNumber: 'ABCDE1234F', ifscCode: 'HDFC0001234',
    });
  });

  it('defaults a blank gender to Other, as the import always has', () => {
    expect(normaliseImportRow({ firstName: 'A', email: 'a@b.in', dateOfJoining: '2026-04-01' }).row?.gender).toBe('OTHER');
  });

  it('says what to fix instead of a validator message', () => {
    const { row, errors, email } = normaliseImportRow({ firstName: '', email: 'not-an-email', dateOfJoining: '10/25/2026', gender: 'X' });
    expect(row).toBeUndefined();
    expect(email).toBe('not-an-email');
    expect(errors).toEqual([
      'First name is missing',
      '"not-an-email" is not an email address',
      expect.stringMatching(/^Date of joining: .*month-first/),
      'Gender "X" should be Male, Female or Other',
    ]);
    expect(normaliseImportRow({ firstName: 'A' }).errors).toEqual(['Email is missing', 'Date of joining is missing']);
  });
});
