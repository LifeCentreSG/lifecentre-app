// Newcomer registration: the choices, the checks and the usher's name kept on this phone.
// The same checks run again in the Apps Script project, which is the one that decides.

export const SERVICES = ['English', 'Thai', 'Telugu', 'Malayalam', 'Myanmar', 'Other'];
export const HEARD = ['Friend or family', 'Social media', 'Walked in', 'Online search', 'Other'];
export const CONSENT = 'I agree to Life Centre contacting me and keeping these details for church follow-up.';
export const LIMITS = { name: 100, mobile: 20, email: 254, notes: 1000, usher: 100 };
// What the sheet's Usher column says for someone who filled the form in themselves (they came from the banner on Home).
export const SELF_REGISTERED = 'Self-registered';

const USHER_KEY = 'lc:v1:newcomers-usher';
export function savedUsher() { try { return localStorage.getItem(USHER_KEY) ?? ''; } catch { return ''; } }
export function saveUsher(name) { try { localStorage.setItem(USHER_KEY, name); } catch { /* storage may be blocked */ } }

// A Singapore mobile number: eight digits starting with 8 or 9, with or without +65, spaces or dashes.
// Returns it as "+65 9123 4567", or null when it is not one.
export function sgMobile(value) {
  const digits = String(value ?? '').replace(/[\s\-()]/g, '');
  const m = /^(?:\+?65)?([89]\d{3})(\d{4})$/.exec(digits);
  return m ? `+65 ${m[1]} ${m[2]}` : null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const clean = (v) => String(v ?? '').trim();

// Takes what was typed. Returns { fields } ready to send, or { errors: { fieldName: message } }.
export function checkNewcomer(input) {
  const fields = {
    name: clean(input.name),
    mobile: sgMobile(input.mobile),
    email: clean(input.email),
    service: clean(input.service),
    firstVisit: clean(input.firstVisit),
    heard: clean(input.heard),
    notes: clean(input.notes),
    consent: input.consent === true,
    usher: clean(input.usher),
  };
  const errors = {};
  if (!fields.name) errors.name = 'Enter the full name.';
  if (!clean(input.mobile)) errors.mobile = 'Enter the mobile number.';
  else if (!fields.mobile) errors.mobile = 'Enter a Singapore mobile number, such as 9123 4567.';
  if (fields.email && !EMAIL.test(fields.email)) errors.email = 'Check the email address.';
  if (!SERVICES.includes(fields.service)) errors.service = 'Choose the service attended.';
  if (!DATE.test(fields.firstVisit) || Number.isNaN(Date.parse(`${fields.firstVisit}T00:00:00Z`))) errors.firstVisit = 'Choose the first visit date.';
  if (fields.heard && !HEARD.includes(fields.heard)) errors.heard = 'Choose one from the list.';
  if (!fields.consent) errors.consent = 'Consent is needed before registering.';
  if (!fields.usher) errors.usher = "Enter the usher's name.";
  for (const [key, max] of Object.entries(LIMITS)) if (!errors[key] && String(fields[key] ?? '').length > max) errors[key] = `Keep this to ${max} characters.`;
  return Object.keys(errors).length ? { errors } : { fields };
}
