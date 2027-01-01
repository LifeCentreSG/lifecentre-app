// The church's announcement slides, shown in Events as event cards. They live here until they are added as real events.
// Each gives one event: its next date. It drops out by itself once its last date is over.
// Private details (home addresses, Zoom links, group invitations) are never put here or on the pictures: the app is public.
import { dateKey, addDays, dayStart, sgInputToMs } from './util.js';
import { TYPES } from './sites.js';

const ASK = 'Contact us and we will send it to you.';
const DAILY = [1, 2, 3, 4, 5, 6];
// days: 0 is Sunday. An end at or before the start is the next morning.
const SLIDES = [
  { id: 'praise-and-prayer', title: '10 Hour Praise and Prayer', type: 'prayer', on: '2027-01-01', from: '19:00', to: '05:00', when: 'Fri 1 Jan · 7pm to 5am', time: '7pm to 5am', location: 'yishun', description: 'Come and be blessed: praise, pray together and experience His presence.' },
  { id: 'online-prayer', title: 'Online Prayer Meetings', type: 'prayer', times: [[DAILY, '05:00', '06:00'], [[1, 2, 3, 4, 5], '19:55', '21:00']], when: 'Mon to Sat · 5am and 7.55pm', time: '5am and 7.55pm', location: 'other', place: 'On Zoom', description: `Monday in English. Tuesday to Saturday in Tamil and English.\n\nMorning prayer is 5am to 6am and evening prayer is 7.55pm to 9pm. No prayer meetings on Saturday evenings.\n\nFor the Zoom link: ${ASK}` },
  { id: 'igen-exercise', title: 'iGen Exercise for Seniors', type: 'special', kind: 'exercise', times: [[[3], '11:00', '12:00']], when: 'Every Wednesday · 11am', time: '11am', location: 'yishun', description: 'Come and stay active together.' },
  { id: 'secret-agent-carnival', title: 'Secret Agent Carnival', type: 'kids', on: '2027-01-09', from: '12:45', to: '16:00', when: 'Sat 9 Jan · 12.45pm to 4pm', time: '12.45pm to 4pm', location: 'other', place: 'Tengah Community Club', registerUrl: 'https://youth-teenchallenge.netlify.app/volunteer', registerLabel: 'Volunteer', banner: 'images/events/secret-agent-carnival-banner.jpg', description: 'A carnival for children aged 5 to 12, at 119 Plantation Crescent, Singapore 690119.\n\nVolunteers wanted: tap Volunteer to sign up.' },
  { id: 'river-zin', title: 'River Zin Fellowship', type: 'cell', kind: 'fellowship', on: '2027-01-16', from: '15:00', to: '17:00', when: 'Sat 16 Jan · 3pm', time: '3pm', location: 'other', place: 'Address on request', description: `With Holy Communion.\n\nFor the address: ${ASK}` },
  { id: 'malayalam-fellowship', title: 'Malayalam Fellowship', type: 'cell', kind: 'fellowship', on: '2027-01-16', from: '00:00', to: '23:59', when: 'Sat 16 Jan · Time to be announced', time: 'Time to be announced', open: true, location: 'other', place: 'Venue to be announced', description: 'Every third Saturday of the month.' },
  { id: 'home-prayer', title: 'Home Prayer Fellowship', type: 'cell', kind: 'fellowship', on: '2027-01-22', from: '19:30', to: '21:30', when: 'Fri 22 Jan · 7.30pm', time: '7.30pm', location: 'other', place: 'Venue to be announced', description: 'Would you like to open your home for prayer? Please contact us.' },
  { id: 'ladies-dance', title: 'Ladies Christian Dance Workout', type: 'special', kind: 'exercise', times: [[[4], '19:00', '20:00']], when: 'Thursdays · 7pm, starting soon', time: '7pm', open: true, soon: true, location: 'yishun', description: 'A new fellowship, starting soon.\n\nTo join the group: contact us.' },
];
export const SLIDE_IDS = SLIDES.map((s) => s.id);

const span = (key, from, to) => {
  const start = sgInputToMs(`${key}T${from}`);
  const end = sgInputToMs(`${key}T${to}`);
  return { start, end: end > start ? end : sgInputToMs(`${addDays(key, 1)}T${to}`) };
};
function next(s, now) {
  if (s.on) { const one = span(s.on, s.from, s.to); return one.end > now ? one : null; }
  const found = [];
  for (let i = 0; i < 8; i++) {
    const key = addDays(dateKey(now), i);
    const day = new Date(`${key}T00:00:00Z`).getUTCDay();
    for (const [days, from, to] of s.times) if (days.includes(day)) found.push(span(key, from, to));
  }
  return found.filter((o) => o.end > now).sort((a, b) => a.start - b.start)[0] ?? null;
}

// The slides still to come, as events (see data.js), soonest first; "starting soon" ones last. `open` means the date or time is not settled.
export function slideEvents(now = Date.now()) {
  return SLIDES.map((s) => {
    const at = next(s, now);
    if (!at) return null;
    return { id: `slide-${s.id}`, title: s.title, ...at, type: s.type, kind: s.kind, when: s.when, timeText: s.time, open: !!s.open, soon: !!s.soon, location: s.location, place: s.place, host: 'Life Centre', registerUrl: s.registerUrl, registerLabel: s.registerLabel, banner: s.banner, description: s.description, published: true, slide: `images/events/${s.id}.jpg` };
  }).filter(Boolean).sort((a, b) => a.soon - b.soon || a.start - b.start);
}
// The slide shown as Home's "Coming up" banner, while nothing is pinned.
export const bannerSlide = (now) => (SLIDES_ON ? slideEvents(now).find((e) => e.banner) ?? null : null);
export const slideEvent = (id, now) => slideEvents(now).find((e) => e.id === id) ?? null;

// The automated tests bring their own events, so there the slides are only added on request (?slides).
const params = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search);
export const SLIDES_ON = !params.has('emulator') || params.has('slides');
// Adds the slides to a list of events from the database. Within `days` from today when given, and then only settled dates.
export function withSlides(events, { days } = {}) {
  if (!SLIDES_ON) return events;
  const limit = days ? dayStart(addDays(dateKey(), days)) : Infinity;
  const names = new Set(events.map((e) => e.title.trim().toLowerCase())); // a slide that has become a real event is not shown twice
  const slides = slideEvents().filter((e) => e.start < limit && !(days && e.open) && !names.has(e.title.toLowerCase()));
  return [...events, ...slides].sort((a, b) => Boolean(a.soon) - Boolean(b.soon) || a.start - b.start);
}

// The groups on the small pill in Events.
const KINDS = { service: 'Services', prayer: 'Prayer', fellowship: 'Fellowship', exercise: 'Exercise', kids: 'Kids', youth: 'Youth', cell: TYPES.cell, special: 'Special' };
export const kindOf = (ev) => (KINDS[ev.kind] ? ev.kind : KINDS[ev.type] ? ev.type : 'special');
export const kindLabel = (ev) => KINDS[kindOf(ev)];
export function kindsIn(events) {
  return Object.entries(KINDS).map(([id, label]) => ({ id, label, count: events.filter((e) => kindOf(e) === id).length })).filter((k) => k.count);
}
