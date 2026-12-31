// "Say hello": the short form a visitor fills in on their own phone (the QR code on the Newcomers poster).
// The words in every language, the choices and the checks. The screen is js/views/newcomers.js.

// The one thing offered after "So glad you're here": 'events' (a button to Events), 'gift' (a line about the
// Welcome Desk) or null for nothing.
export const NEXT_STEP = 'events';

// What the sheet gets. These stay in English whichever language the visitor reads.
export const VISITS = ['First time', '2nd or 3rd time', 'Been coming a while'];
export const FOLLOW_UPS = ['WhatsApp hello', 'Email', 'Coffee or chat with a leader', 'No follow-up'];
export const NO_FOLLOW_UP = 'No follow-up';
export const HELLO_LIMITS = { name: 100, mobile: 24, email: 254, notes: 1000 };

// The languages on offer, in the order of the buttons. `sheet` is what the Language column says; the Apps Script project
// has the same list and refuses any other. To add one: a line here, its words in TEXT, and its name in the script.
export const LANGUAGES = [
  { code: 'en', label: 'English', sheet: 'English' },
  { code: 'ta', label: 'தமிழ்', sheet: 'Tamil' },
  { code: 'te', label: 'తెలుగు', sheet: 'Telugu' },
  { code: 'th', label: 'ไทย', sheet: 'Thai' },
];

// `title` is two lines: light, then medium, like the greeting on Home.
export const TEXT = {
  en: {
    title: ['Welcome to', 'Life Centre!'],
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
  ta: {
    title: ['Life Centre-\u2060க்கு', 'வரவேற்கிறோம்!'],
    intro: 'நீங்கள் வந்ததில் எங்களுக்கு மிக்க மகிழ்ச்சி. 30 வினாடிகளில் ஒரு வணக்கம் சொல்லுங்கள். தேவையற்ற செய்திகள் வராது, எங்கள் குழுவின் அன்பான வணக்கம் மட்டுமே.',
    name: 'பெயர்', namePh: 'உங்களை எப்படி அழைக்கலாம்?',
    contact: 'உங்களைத் தொடர்புகொள்ள சிறந்த வழி எது?', contactOne: 'ஏதேனும் ஒன்று போதும்.',
    mobileTab: 'WhatsApp / மொபைல்', emailTab: 'மின்னஞ்சல்', mobile: 'WhatsApp அல்லது மொபைல் எண்', email: 'மின்னஞ்சல் முகவரி',
    visit: 'நீங்கள் வருவது…', visits: ['முதல் முறை', '2 அல்லது 3-வது முறை', 'சில காலமாக வருகிறேன்'],
    followUp: 'நாங்கள் உங்களை எப்படித் தொடர்புகொள்ளலாம்?',
    followUps: ['WhatsApp-இல் ஒரு சிறு வணக்கம்', 'மின்னஞ்சல்', 'ஒரு தலைவருடன் காபி அல்லது உரையாடல்', 'இப்போதைக்கு வணக்கம் மட்டும் (தொடர்பு தேவையில்லை)'],
    pray: 'இந்த வாரம் உங்களுக்காக எதற்கு ஜெபிக்கலாம்?', optional: 'விருப்பமெனில்',
    send: 'வணக்கம் சொல்லுங்கள்', sending: 'அனுப்புகிறது…', privacy: 'உங்கள் விவரங்கள் எங்கள் போதகர் குழுவிடம் மட்டுமே இருக்கும்.',
    consent: '“வணக்கம் சொல்லுங்கள்” என்பதைத் தட்டுவதன் மூலம், Life Centre இந்த விவரங்களை வைத்திருக்கவும், நீங்கள் தேர்ந்தெடுத்த வழியில் தொடர்புகொள்ளவும் சம்மதிக்கிறீர்கள்.',
    done: (name) => `நீங்கள் வந்ததில் மிக்க மகிழ்ச்சி, ${name}!`,
    doneBody: 'வணக்கம் சொன்னதற்கு நன்றி. எங்கள் குழுவில் ஒருவர் இந்த வாரம் உங்களுக்கு ஒரு சிறு செய்தி அனுப்புவார்.',
    doneQuiet: 'வணக்கம் சொன்னதற்கு நன்றி. நீங்கள் கேட்டபடி, நாங்கள் தொடர்புகொள்ள மாட்டோம். உங்களுக்குத் தேவைப்படும்போது நாங்கள் இங்கே இருக்கிறோம்.',
    events: 'Life Centre நிகழ்ச்சிகளைப் பாருங்கள்', gift: 'வரவேற்பு மேசையில் உங்கள் அன்பளிப்பைப் பெற்றுக்கொள்ளுங்கள்', again: 'வேறொருவருக்காக வணக்கம் சொல்லுங்கள்',
    errors: {
      name: 'உங்களை எப்படி அழைக்கலாம் என்று சொல்லுங்கள்.', mobile: 'மொபைல் எண்ணைச் சரிபார்க்கவும்.', email: 'மின்னஞ்சல் முகவரியைச் சரிபார்க்கவும்.',
      followUp: 'ஒன்றைத் தேர்ந்தெடுக்கவும்.', long: 'இது சற்று நீளமாக உள்ளது.',
      network: 'அனுப்பப்படவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயற்சிக்கவும்.', other: 'அனுப்பப்படவில்லை. மீண்டும் முயற்சிக்கவும்.',
    },
  },
  te: {
    title: ['Life Centreకు', 'స్వాగతం!'],
    intro: 'మీరు వచ్చినందుకు మాకు చాలా సంతోషం. 30 సెకన్లలో ఒక హలో చెప్పండి. అనవసరమైన సందేశాలు ఉండవు, మా బృందం నుండి ఆత్మీయ పలకరింపు మాత్రమే.',
    name: 'పేరు', namePh: 'మిమ్మల్ని ఏమని పిలవాలి?',
    contact: 'మిమ్మల్ని సంప్రదించడానికి ఉత్తమ మార్గం ఏది?', contactOne: 'ఏదో ఒకటి ఇస్తే చాలు.',
    mobileTab: 'WhatsApp / మొబైల్', emailTab: 'ఇమెయిల్', mobile: 'WhatsApp లేదా మొబైల్ నంబర్', email: 'ఇమెయిల్ చిరునామా',
    visit: 'మీరు రావడం…', visits: ['మొదటిసారి', '2వ లేదా 3వ సారి', 'కొంతకాలంగా వస్తున్నాను'],
    followUp: 'మేము మిమ్మల్ని ఎలా సంప్రదించాలి?',
    followUps: ['WhatsAppలో ఒక చిన్న హలో', 'ఇమెయిల్', 'ఒక నాయకునితో కాఫీ లేదా మాటామంతీ', 'ప్రస్తుతానికి హలో మాత్రమే (సంప్రదించనవసరం లేదు)'],
    pray: 'ఈ వారం మీ కోసం దేని గురించి ప్రార్థించమంటారు?', optional: 'ఐచ్ఛికం',
    send: 'హలో చెప్పండి', sending: 'పంపుతోంది…', privacy: 'మీ వివరాలు మా పాస్టర్ల బృందం వద్ద మాత్రమే ఉంటాయి.',
    consent: '“హలో చెప్పండి” నొక్కడం ద్వారా, Life Centre ఈ వివరాలను ఉంచుకోవడానికి, మీరు ఎంచుకున్న విధంగా మిమ్మల్ని సంప్రదించడానికి అంగీకరిస్తున్నారు.',
    done: (name) => `మీరు వచ్చినందుకు చాలా సంతోషం, ${name}!`,
    doneBody: 'హలో చెప్పినందుకు ధన్యవాదాలు. మా బృందంలో ఒకరు ఈ వారం మీకు ఒక చిన్న సందేశం పంపుతారు.',
    doneQuiet: 'హలో చెప్పినందుకు ధన్యవాదాలు. మీరు కోరినట్లే, మేము సంప్రదించము. మీకు అవసరమైనప్పుడు మేము ఇక్కడే ఉంటాము.',
    events: 'Life Centre కార్యక్రమాలు చూడండి', gift: 'స్వాగత డెస్క్ వద్ద మీ బహుమతిని తీసుకోండి', again: 'మరొకరి కోసం హలో చెప్పండి',
    errors: {
      name: 'మిమ్మల్ని ఏమని పిలవాలో చెప్పండి.', mobile: 'మొబైల్ నంబర్‌ను సరిచూడండి.', email: 'ఇమెయిల్ చిరునామాను సరిచూడండి.',
      followUp: 'ఒకటి ఎంచుకోండి.', long: 'ఇది కొంచెం పొడవుగా ఉంది.',
      network: 'పంపబడలేదు. మీ ఇంటర్నెట్ కనెక్షన్‌ను సరిచూసి మళ్లీ ప్రయత్నించండి.', other: 'పంపబడలేదు. దయచేసి మళ్లీ ప్రయత్నించండి.',
    },
  },
  th: {
    title: ['ยินดีต้อนรับสู่', 'Life Centre!'],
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
    language: (LANGUAGES.find((l) => l.code === input.language) ?? LANGUAGES[0]).sheet,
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
