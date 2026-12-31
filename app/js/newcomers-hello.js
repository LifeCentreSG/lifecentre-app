// "Say hello": the short form a visitor fills in on their own phone (the QR code on the Newcomers poster).
// The words in both languages, the choices and the checks. The screen is js/views/newcomers.js.

// The one thing offered after "So glad you're here": 'events' (a button to Events), 'gift' (a line about the
// Welcome Desk) or null for nothing.
export const NEXT_STEP = 'events';

// What the sheet gets. These stay in English whichever language the visitor reads.
export const VISITS = ['First time', '2nd or 3rd time', 'Been coming a while'];
export const FOLLOW_UPS = ['WhatsApp hello', 'Email', 'Coffee or chat with a leader', 'No follow-up'];
export const NO_FOLLOW_UP = 'No follow-up';
export const HELLO_LIMITS = { name: 100, mobile: 24, email: 254, notes: 1000 };

export const TEXT = {
  en: {
    title: 'Welcome to Life Centre!', titleExtra: 'ยินดีต้อนรับ',
    intro: "We're so glad you're here. Take 30 seconds to say hi — no spam, just a warm hello from our team.",
    name: 'Name', namePh: 'What should we call you?',
    contact: "What's the best way to reach you?", contactOne: 'Just one is fine.',
    mobileTab: 'WhatsApp / Mobile', emailTab: 'Email', mobile: 'WhatsApp or mobile number', email: 'Email address',
    visit: 'Is this your…', visits: ['First time', '2nd or 3rd time', 'Been coming a while'],
    followUp: 'How would you like us to reach out?',
    followUps: ['A quick WhatsApp hello', 'An email', 'Coffee or chat with a leader', 'Just saying hi for now (no follow-up needed)'],
    pray: 'How can we pray for you this week?', optional: 'Optional',
    send: 'Say Hello', sending: 'Sending…', privacy: 'Your details stay private with our pastoral team.',
    consent: 'By tapping Say Hello, you agree to Life Centre keeping these details and contacting you the way you chose.',
    done: (name) => `So glad you're here, ${name}!`,
    doneBody: 'Thanks for saying hi. Someone from our team will drop you a quick message this week.',
    doneQuiet: "Thanks for saying hi. No follow-up, just as you asked. We're here whenever you need us.",
    events: "See what's happening at Life Centre", gift: 'Claim your welcome gift at the Welcome Desk', again: 'Say hello for someone else',
    errors: {
      name: 'Tell us what to call you.', mobile: 'Check the mobile number.', email: 'Check the email address.',
      followUp: 'Choose one.', long: 'That is a little too long.',
      network: 'Not sent. Check your connection and try again.', other: 'Not sent. Please try again.',
    },
  },
  th: {
    title: 'ยินดีต้อนรับสู่ Life Centre!', titleExtra: '',
    intro: 'เราดีใจมากที่คุณมา ใช้เวลาเพียง 30 วินาทีทักทายเรา ไม่มีสแปม มีแต่คำทักทายอบอุ่นจากทีมของเรา',
    name: 'ชื่อ', namePh: 'ให้เราเรียกคุณว่าอะไรดี',
    contact: 'ติดต่อคุณทางไหนสะดวกที่สุด', contactOne: 'เลือกเพียงอย่างเดียวก็พอ',
    mobileTab: 'WhatsApp / มือถือ', emailTab: 'อีเมล', mobile: 'หมายเลข WhatsApp หรือมือถือ', email: 'อีเมล',
    visit: 'คุณมาที่นี่เป็น…', visits: ['ครั้งแรก', 'ครั้งที่ 2 หรือ 3', 'มาสักพักแล้ว'],
    followUp: 'อยากให้เราติดต่อคุณอย่างไร',
    followUps: ['ข้อความทักทายสั้น ๆ ทาง WhatsApp', 'อีเมล', 'ดื่มกาแฟหรือพูดคุยกับผู้นำ', 'แค่ทักทายก่อน (ไม่ต้องติดต่อกลับ)'],
    pray: 'สัปดาห์นี้ให้เราอธิษฐานเผื่อคุณเรื่องอะไรดี', optional: 'ไม่บังคับ',
    send: 'ทักทายเลย', sending: 'กำลังส่ง…', privacy: 'ข้อมูลของคุณเป็นส่วนตัว เฉพาะทีมอภิบาลของเราเท่านั้น',
    consent: 'เมื่อแตะ “ทักทายเลย” คุณยินยอมให้ Life Centre เก็บข้อมูลนี้และติดต่อคุณตามวิธีที่คุณเลือก',
    done: (name) => `ดีใจที่คุณมานะ ${name}!`,
    doneBody: 'ขอบคุณที่ทักทายเรา ทีมของเราจะส่งข้อความสั้น ๆ ถึงคุณภายในสัปดาห์นี้',
    doneQuiet: 'ขอบคุณที่ทักทายเรา เราจะไม่ติดต่อกลับตามที่คุณเลือก หากต้องการอะไร เราอยู่ตรงนี้เสมอ',
    events: 'ดูกิจกรรมที่ Life Centre', gift: 'รับของขวัญต้อนรับที่โต๊ะต้อนรับ', again: 'ทักทายแทนคนอื่น',
    errors: {
      name: 'บอกเราหน่อยว่าให้เรียกคุณว่าอะไร', mobile: 'โปรดตรวจสอบหมายเลขมือถือ', email: 'โปรดตรวจสอบอีเมล',
      followUp: 'โปรดเลือกหนึ่งข้อ', long: 'ข้อความยาวเกินไป',
      network: 'ยังไม่ได้ส่ง โปรดตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง', other: 'ยังไม่ได้ส่ง โปรดลองอีกครั้ง',
    },
  },
};

const clean = (v) => String(v ?? '').trim();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A Singapore mobile with or without +65, or any other country's number written with its + code (visitors come from everywhere).
export function helloMobile(value) {
  const digits = clean(value).replace(/[\s\-().]/g, '');
  const sg = /^(?:\+?65)?([89]\d{3})(\d{4})$/.exec(digits);
  if (sg) return `+65 ${sg[1]} ${sg[2]}`;
  return /^\+(?!65)[1-9]\d{7,14}$/.test(digits) ? digits : null;
}

// Takes what was typed. Returns { fields } ready to send, or { errors: { fieldName: key in TEXT.errors } }.
// Only the contact on show is checked and sent.
export function checkHello(input, today) {
  const errors = {};
  const by = input.contactBy === 'email' ? 'email' : 'mobile';
  const fields = {
    form: 'hello',
    name: clean(input.name),
    mobile: by === 'mobile' ? helloMobile(input.mobile) : '',
    email: by === 'email' ? clean(input.email) : '',
    visit: VISITS.includes(input.visit) ? input.visit : '',
    followUp: clean(input.followUp),
    notes: clean(input.notes),
    firstVisit: input.visit === VISITS[0] ? today : '',
    language: input.language === 'th' ? 'Thai' : 'English',
    consent: true, // given by sending: the line under the button says so
  };
  if (!fields.name) errors.name = 'name';
  else if (fields.name.length > HELLO_LIMITS.name) errors.name = 'long';
  if (by === 'mobile' && !fields.mobile) errors.mobile = 'mobile';
  if (by === 'email' && (!EMAIL.test(fields.email) || fields.email.length > HELLO_LIMITS.email)) errors.email = 'email';
  if (!FOLLOW_UPS.includes(fields.followUp)) errors.followUp = 'followUp';
  if (fields.notes.length > HELLO_LIMITS.notes) errors.notes = 'long';
  return Object.keys(errors).length ? { errors } : { fields };
}
