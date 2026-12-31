// Bus arrivals: what the "Around you" section on Home knows and asks. The times come from LTA DataMall through the church's
// own Cloudflare Worker (cloudflare/bus), which holds the LTA key; nothing here does. Saved stops stay on this phone.
// A person's location, when they choose to give it, is used here to measure distances and is never sent anywhere.
import { load, save } from './local.js';

// The Worker's address. When the app runs against the local test emulators (?emulator) it never asks the real Worker:
// the tests answer for this made-up address themselves.
const TESTING = typeof location !== 'undefined' && new URLSearchParams(location.search).has('emulator');
export const BUS_API = TESTING ? 'https://bus.test.invalid' : 'https://lifecentre-bus.lifecentre-app-prototype.workers.dev';
// 3 Yishun Street 11, Singapore 768645 (looked up once, 31 Dec 2026, from OpenStreetMap).
export const CHURCH = { lat: 1.43111, lng: 103.83295 };
export const CHURCH_STOPS = 3;
export const REFRESH_MS = 30000;
export const BUS_SAVED = 'busStops'; // the stops this person saved: [{ code, name, road }]. Not set at all until they save or remove one.
export const BUS_ON = 'busOn';       // true once this phone has seen the bus section switched on
export const LICENCE_URL = 'https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html';

// ---- Distances ----

// Metres between two places ({ lat, lng }).
export function metres(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(x));
}
export const distanceText = (m) => (m < 995 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);

// The n stops nearest a place, nearest first, each with its distance in metres.
export function nearest(stops, from, n) {
  return stops.map((s) => ({ ...s, metres: metres(from, s) })).sort((a, b) => a.metres - b.metres).slice(0, n);
}

// Stops whose name, road or code has every word typed. A code that starts with what was typed comes first.
export function searchStops(stops, query, n = 30) {
  const words = String(query ?? '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const found = [];
  for (const s of stops) {
    const hay = `${s.name} ${s.road} ${s.code}`.toLowerCase();
    if (words.every((w) => hay.includes(w))) found.push(s);
  }
  const first = (s) => (s.code.startsWith(words[0]) ? 0 : s.name.toLowerCase().startsWith(words[0]) ? 1 : 2);
  return found.sort((a, b) => first(a) - first(b) || a.name.localeCompare(b.name) || a.code.localeCompare(b.code)).slice(0, n);
}

// ---- Times ----

// "Arr" under a minute, else whole minutes rounded down, as LTA's guide asks.
export function minutesText(at, now) {
  const m = Math.floor((at - now) / 60000);
  return m < 1 ? 'Arr' : `${m} min`;
}
export const minutesWords = (at, now) => { const m = Math.floor((at - now) / 60000); return m < 1 ? 'arriving' : m === 1 ? '1 minute' : `${m} minutes`; };
// How full a bus is: a colour (css class) and words for screen readers.
export const LOADS = { SEA: { key: 'sea', words: 'seats available' }, SDA: { key: 'sda', words: 'standing room' }, LSD: { key: 'lsd', words: 'nearly full' } };

// ---- Saved stops ----

const cleanStop = (s) => (s && /^\d{5}$/.test(s.code) ? { code: s.code, name: String(s.name ?? '').slice(0, 60), road: String(s.road ?? '').slice(0, 60) } : null);
// null when this person has never saved or removed a stop (the church's stops are shown); otherwise their list, which may be empty.
export function savedStops() {
  const list = load(BUS_SAVED, null);
  return Array.isArray(list) ? list.map(cleanStop).filter(Boolean).slice(0, 30) : null;
}
export const saveStops = (list) => save(BUS_SAVED, list.map(cleanStop).filter(Boolean).slice(0, 30));

// ---- The Worker ----

const get = (path, fetcher) => fetcher(`${BUS_API}${path}`, { cache: 'no-store' });

// true: switched on. false: the Worker says not yet. null: the Worker could not be reached.
export async function busReady(fetcher = fetch) {
  try {
    const res = await get('/status', fetcher);
    if (!res.ok) return null;
    return (await res.json()).ready === true;
  } catch {
    return null;
  }
}

let stopsPromise = null;
// Every bus stop: [{ code, name, road, lat, lng }]. Asked for once a visit.
export function loadStops(fetcher = fetch) {
  stopsPromise ??= (async () => {
    const res = await fetcher(`${BUS_API}/stops`);
    if (!res.ok) throw new Error('stops');
    const { stops } = await res.json();
    return stops.map(([code, name, road, lat, lng]) => ({ code, name, road, lat, lng }));
  })().catch((err) => { stopsPromise = null; throw err; });
  return stopsPromise;
}
export const forgetStops = () => { stopsPromise = null; };

// One stop's buses: { services: [{ no, buses: [{ at, load, type, wheelchair }] }], now } where `now` is the time to count
// minutes from (the Worker's clock when it asked LTA, so a wrong clock on the phone does not matter).
// Fails with an Error whose reason is 'offline' or 'down'.
export async function loadArrivals(code, fetcher = fetch) {
  let res;
  try {
    res = await get(`/arrivals?stop=${encodeURIComponent(code)}`, fetcher);
  } catch {
    throw Object.assign(new Error('offline'), { reason: typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'down' });
  }
  if (!res.ok) throw Object.assign(new Error('down'), { reason: 'down' });
  const body = await res.json();
  if (!Array.isArray(body.services) || !Number.isFinite(body.at)) throw Object.assign(new Error('down'), { reason: 'down' });
  return { services: body.services, now: body.at };
}
