import { Gender, MaritalStatus, TaxRegime } from '@prisma/client';
import { INDIAN_STATES } from '../core-hr/master-data';

/** Each parser returns the clean value, or an error message the dry-run shows against the row. */
export type Parsed<T> = { value?: T; error?: string };

const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

function ymd(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/** Two-digit years: anything later than this year is last century (birth dates), the rest this century. */
function fullYear(y: string, now = new Date()): number {
  if (y.length === 4) return Number(y);
  const n = Number(y);
  const cur = now.getUTCFullYear() % 100;
  return n > cur ? 1900 + n : 2000 + n;
}

/**
 * Dates as greytHR and Excel write them, read day-first (India): 15-Mar-2021, 15 Mar 2021, 15/03/2021, 15-03-21,
 * 2021-03-15, or an Excel serial number (a date cell in an .xlsx file). A month-first date such as 03/25/2021 is refused.
 */
export function parseDate(raw: string): Parsed<string> {
  const s = raw.trim();
  if (!s) return {};
  if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    const serial = Math.floor(Number(s));
    if (serial < 1000 || serial > 80000) return { error: `"${raw}" is not a date` };
    // Excel's day 0 is 1899-12-30 once its 1900 leap-year bug is accounted for
    return { value: new Date(Date.UTC(1899, 11, 30) + serial * 86400e3).toISOString().slice(0, 10) };
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/);
  if (m) {
    const v = ymd(Number(m[1]), Number(m[2]), Number(m[3]));
    return v ? { value: v } : { error: `"${raw}" is not a real date` };
  }
  m = s.match(/^(\d{1,2})[-/.\s]+([A-Za-z]{3,9})[-/.,\s]+(\d{2}|\d{4})$/);
  if (m) {
    const mon = MONTHS[m[2].toLowerCase().slice(0, 3)];
    const v = mon ? ymd(fullYear(m[3]), mon, Number(m[1])) : null;
    return v ? { value: v } : { error: `"${raw}" is not a real date` };
  }
  m = s.match(/^([A-Za-z]{3,9})[-/.\s]+(\d{1,2}),?[-/.\s]+(\d{4})$/);
  if (m) {
    const mon = MONTHS[m[1].toLowerCase().slice(0, 3)];
    const v = mon ? ymd(Number(m[3]), mon, Number(m[2])) : null;
    return v ? { value: v } : { error: `"${raw}" is not a real date` };
  }
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/);
  if (m) {
    const v = ymd(fullYear(m[3]), Number(m[2]), Number(m[1]));
    if (v) return { value: v };
    if (ymd(fullYear(m[3]), Number(m[1]), Number(m[2]))) return { error: `"${raw}" looks month-first (US style); write it as DD-MMM-YYYY, for example 15-Mar-2021` };
    return { error: `"${raw}" is not a real date` };
  }
  return { error: `"${raw}" is not a date JantaHR can read; use DD-MMM-YYYY, for example 15-Mar-2021` };
}

/**
 * Long numbers written in exponent form. Some tools store exact integers that way (1.00200300401E11 is exactly
 * 100200300401) and those are expanded; Excel's display form (1.002E+11) has lost digits for good, so it is refused.
 */
export function fromExponent(s: string): { value?: string; rounded?: boolean } {
  const m = s.trim().match(/^(\d+)(?:\.(\d+))?e\+?(\d+)$/i);
  if (!m) return {};
  const mantissa = m[1] + (m[2] ?? '');
  const digits = m[1].length + Number(m[3]);
  if (mantissa.replace(/0+$/, '').length > digits || mantissa.length < digits || digits > 20) return { rounded: true };
  return { value: mantissa.padEnd(digits, '0') };
}
export const scientific = (s: string) => /^\d+(\.\d+)?e\+?\d+$/i.test(s.trim());
const digitsOnly = (s: string) => s.replace(/[\s-]/g, '');
/** ID numbers are never echoed in full in messages: last four characters only. */
export const maskId = (s: string) => { const t = s.trim(); return t.length <= 4 ? t : `${'•'.repeat(Math.min(8, t.length - 4))}${t.slice(-4)}`; };

function idNumber(raw: string, label: string, re: RegExp, shape: string, secret = true): Parsed<string> {
  let s = raw.trim();
  if (!s || /^(na|n\/a|nil|none|-|0)$/i.test(s)) return {};
  const shown = secret ? maskId(s) : s;
  if (scientific(s)) {
    const x = fromExponent(s);
    if (!x.value) return { error: `${label} ${shown} was turned into a rounded number by Excel; format that column as Text and export again` };
    s = x.value;
  }
  const v = digitsOnly(s).toUpperCase().replace(/\.0+$/, '');
  if (/^X{4,}|\*/.test(v)) return { error: `${label} is masked (${shown}); export it with sensitive fields shown` };
  return re.test(v) ? { value: v } : { error: `${label} ${shown} should be ${shape}` };
}

export const parsePan = (raw: string) => idNumber(raw, 'PAN', /^[A-Z]{5}[0-9]{4}[A-Z]$/, '5 letters, 4 digits and a letter (ABCDE1234F)');
export const parseIfsc = (raw: string) => idNumber(raw, 'IFSC', /^[A-Z]{4}0[A-Z0-9]{6}$/, '11 characters: 4 letters, a zero, then 6 letters or digits (SBIN0001234)', false);
export const parseUan = (raw: string) => idNumber(raw, 'UAN', /^[0-9]{12}$/, '12 digits');
export const parseAadhaar = (raw: string) => idNumber(raw, 'Aadhaar', /^[2-9][0-9]{11}$/, '12 digits, not starting with 0 or 1');
/** ESIC insurance (IP) numbers are 10 digits; some payroll tools store the 17-digit employer code with them. */
export const parseEsi = (raw: string) => idNumber(raw, 'ESI number', /^([0-9]{10}|[0-9]{17})$/, '10 digits');
export const parseBankAccount = (raw: string) => idNumber(raw, 'Bank account number', /^[0-9]{6,20}$/, '6 to 20 digits');

export function parsePhone(raw: string): Parsed<string> {
  const s = raw.trim();
  if (!s) return {};
  const exact = scientific(s) ? fromExponent(s) : {};
  if (scientific(s) && !exact.value) return { error: `Mobile ${maskId(s)} was turned into a rounded number by Excel` };
  let d = (exact.value ?? s).replace(/[^\d+]/g, '');
  if (d.startsWith('+91')) d = d.slice(3);
  else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^\+?[0-9]{10,13}$/.test(d) ? { value: d } : { error: `Mobile ${maskId(s)} is not a phone number` };
}

/**
 * name@domain.tld, checked with indexOf rather than a regex: a long crafted cell must not cost quadratic time.
 * 254 characters is the longest address mail servers accept.
 */
export function isEmail(s: string): boolean {
  if (s.length > 254 || /\s/.test(s)) return false;
  const at = s.indexOf('@');
  if (at < 1 || at !== s.lastIndexOf('@')) return false;
  const dot = s.lastIndexOf('.');
  return dot > at + 1 && dot < s.length - 1;
}

export function parseEmail(raw: string): Parsed<string> {
  const s = raw.trim().toLowerCase();
  if (!s) return {};
  return isEmail(s) ? { value: s } : { error: `"${s.length > 60 ? `${s.slice(0, 60)}…` : raw}" is not an email address` };
}

export function parseGender(raw: string): Parsed<Gender> {
  const s = raw.trim().toLowerCase();
  if (!s) return {};
  if (['m', 'male', 'man'].includes(s)) return { value: 'MALE' };
  if (['f', 'female', 'woman'].includes(s)) return { value: 'FEMALE' };
  if (['o', 'other', 'others', 'transgender', 'non-binary', 'non binary'].includes(s)) return { value: 'OTHER' };
  return { error: `Gender "${raw}" should be Male, Female or Other` };
}

export function parseMarital(raw: string): Parsed<MaritalStatus> {
  const s = raw.trim().toLowerCase();
  if (!s) return {};
  if (['single', 'unmarried', 'u', 's'].includes(s)) return { value: 'SINGLE' };
  if (['married', 'm'].includes(s)) return { value: 'MARRIED' };
  if (['divorced', 'separated', 'd'].includes(s)) return { value: 'DIVORCED' };
  if (['widowed', 'widow', 'widower', 'w'].includes(s)) return { value: 'WIDOWED' };
  return { error: `Marital status "${raw}" is not one JantaHR knows` };
}

export function parseRegime(raw: string): Parsed<TaxRegime> {
  const s = raw.trim().toLowerCase();
  if (!s) return {};
  if (s.includes('old')) return { value: 'OLD' };
  if (s.includes('new') || s.includes('115bac') || s.includes('default')) return { value: 'NEW' };
  return { error: `Tax regime "${raw}" should be Old or New` };
}

/** Rupee amounts: "12,00,000", "₹ 1200000.00", "1200000". */
export function parseMoney(raw: string): Parsed<number> {
  const s = raw.trim();
  if (!s) return {};
  const n = Number(s.replace(/[₹,\s]|rs\.?|inr/gi, ''));
  return Number.isFinite(n) && n >= 0 ? { value: Math.round(n * 100) / 100 } : { error: `"${raw}" is not an amount` };
}

export function parseDays(raw: string): Parsed<number> {
  const s = raw.trim();
  if (!s) return {};
  const n = Number(s);
  if (!Number.isFinite(n)) return { error: `"${raw}" is not a number of days` };
  if (n < 0) return { error: `negative balance ${raw}; JantaHR starts balances at zero or more` };
  if (n > 999) return { error: `${raw} days is not a plausible leave balance` };
  return { value: Math.round(n * 2) / 2 === n ? n : Math.round(n * 100) / 100 };
}

const STATE_ALIASES: Record<string, string> = {
  ka: 'Karnataka', kar: 'Karnataka', mh: 'Maharashtra', tn: 'Tamil Nadu', ts: 'Telangana', tg: 'Telangana', ap: 'Andhra Pradesh', dl: 'Delhi',
  'new delhi': 'Delhi', 'nct of delhi': 'Delhi', wb: 'West Bengal', up: 'Uttar Pradesh', gj: 'Gujarat', rj: 'Rajasthan', kl: 'Kerala', hr: 'Haryana',
  pb: 'Punjab', mp: 'Madhya Pradesh', or: 'Odisha', orissa: 'Odisha', uk: 'Uttarakhand', uttaranchal: 'Uttarakhand', cg: 'Chhattisgarh',
  jh: 'Jharkhand', br: 'Bihar', as: 'Assam', ga: 'Goa', pondicherry: 'Puducherry', py: 'Puducherry', jk: 'Jammu and Kashmir', 'j and k': 'Jammu and Kashmir',
};
/** Big work cities, so a "Location" column can stand in for the state that decides professional tax. */
const CITY_STATE: Record<string, string> = {
  bangalore: 'Karnataka', bengaluru: 'Karnataka', mysore: 'Karnataka', mysuru: 'Karnataka', mangalore: 'Karnataka', mumbai: 'Maharashtra',
  'navi mumbai': 'Maharashtra', thane: 'Maharashtra', pune: 'Maharashtra', nagpur: 'Maharashtra', chennai: 'Tamil Nadu', coimbatore: 'Tamil Nadu',
  hyderabad: 'Telangana', secunderabad: 'Telangana', delhi: 'Delhi', 'new delhi': 'Delhi', gurgaon: 'Haryana', gurugram: 'Haryana', noida: 'Uttar Pradesh',
  'greater noida': 'Uttar Pradesh', lucknow: 'Uttar Pradesh', kolkata: 'West Bengal', ahmedabad: 'Gujarat', surat: 'Gujarat', vadodara: 'Gujarat',
  kochi: 'Kerala', cochin: 'Kerala', trivandrum: 'Kerala', thiruvananthapuram: 'Kerala', jaipur: 'Rajasthan', indore: 'Madhya Pradesh', bhopal: 'Madhya Pradesh',
  chandigarh: 'Chandigarh', mohali: 'Punjab', bhubaneswar: 'Odisha', visakhapatnam: 'Andhra Pradesh', vijayawada: 'Andhra Pradesh', goa: 'Goa', panaji: 'Goa',
  patna: 'Bihar', ranchi: 'Jharkhand', guwahati: 'Assam', dehradun: 'Uttarakhand', raipur: 'Chhattisgarh',
};
const key = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();

export function parseState(raw: string): Parsed<string> {
  const s = key(raw);
  if (!s) return {};
  const exact = INDIAN_STATES.find((st) => key(st) === s);
  if (exact) return { value: exact };
  if (STATE_ALIASES[s]) return { value: STATE_ALIASES[s] };
  return { error: `State "${raw}" is not an Indian state or union territory` };
}

/** The state a work location sits in, when the location is a state or a big city; undefined when unknown. */
export function stateFromLocation(raw: string): string | undefined {
  const s = key(raw);
  if (!s) return undefined;
  return INDIAN_STATES.find((st) => key(st) === s) ?? CITY_STATE[s] ?? STATE_ALIASES[s];
}

/** "Rahul Kumar Sharma" -> first Rahul, middle Kumar, last Sharma; one word -> first name only. */
export function splitName(full: string): { firstName: string; middleName?: string; lastName: string } {
  const parts = full.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (parts.length <= 1) return { firstName: parts[0] ?? '', lastName: '' };
  if (parts.length === 2) return { firstName: parts[0], lastName: parts[1] };
  return { firstName: parts[0], middleName: parts.slice(1, -1).join(' '), lastName: parts[parts.length - 1] };
}

export const nameKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * A reporting-manager cell as greytHR and spreadsheets write it: "E102", "Rahul Sharma", "Rahul Sharma (E102)",
 * "E102 - Rahul Sharma". Returns the code candidates and the name part to try, in that order.
 */
export function parseManagerRef(raw: string): { codes: string[]; name?: string } {
  const s = raw.trim();
  if (!s) return { codes: [] };
  const paren = s.match(/^(.*?)\s*[([]\s*([^)\]]+?)\s*[)\]]\s*$/);
  if (paren) return { codes: [paren[2]], name: paren[1] || undefined };
  const dash = s.match(/^(\S+)\s+[-–:|]\s+(.+)$/);
  if (dash) return { codes: [dash[1], dash[2]], name: dash[2] };
  const dashEnd = s.match(/^(.+?)\s+[-–:|]\s+(\S+)$/);
  if (dashEnd) return { codes: [dashEnd[2], dashEnd[1]], name: dashEnd[1] };
  return { codes: [s], name: s };
}

/** Status cells and leaving dates that mean the person has already left. */
export function hasLeft(status: string | undefined, leftOn: string | undefined, today: string): boolean {
  const st = (status ?? '').trim().toLowerCase();
  if (/(left|resigned|relieved|terminated|separated|exited|inactive|absconded|retired)/.test(st)) return true;
  return !!leftOn && leftOn <= today;
}
