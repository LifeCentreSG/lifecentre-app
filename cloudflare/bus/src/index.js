// The bus arrivals Worker. It stands between the app and LTA DataMall, so the church's LTA Account Key is never in the app.
//   GET /            one plain sentence for a person: is the key in, and does LTA accept it?
//   GET /status      { ready } for the app: true only after a real LTA call has succeeded
//   GET /stops       every bus stop in Singapore: { updated, stops: [[code, name, road, latitude, longitude], ...] }
//   GET /arrivals?stop=12345   the next three buses of each service at one stop
// The key is the secret LTA_ACCOUNT_KEY, added in the Cloudflare dashboard. It is sent only to LTA, in the AccountKey header,
// and is never logged or returned. The stop list is kept in the church's bucket as bus/stops.json and refreshed weekly.
// Answers about one stop are shared between phones for 20 seconds, so many members do not mean many LTA calls.
// The code has no dependencies.

export const LTA = 'https://datamall2.mytransport.sg/ltaodataservice';
export const STOPS_KEY = 'bus/stops.json';
export const PAGE = 500;                    // LTA returns at most 500 records a call; the next page is asked for with $skip
export const MAX_PAGES = 40;                // far more than Singapore has (about 5,200 stops), so a fault cannot loop for ever
export const STOPS_MAX_AGE = 7 * 24 * 3600 * 1000;
export const ARRIVALS_SECONDS = 20;
export const READY_SECONDS = 300;           // "ready" is believed for 5 minutes at most
export const NOT_READY_SECONDS = 30;        // "LTA refused the key" or "not answering" is checked again sooner
export const SENTENCES = { nokey: 'Waiting for the LTA key', refused: 'LTA refused the key', down: 'LTA is not answering', working: 'Working' };
const CACHE_ORIGIN = 'https://lifecentre-bus.cache'; // the names answers are kept under in Cloudflare's cache: not a real address

// What one copy of the running Worker remembers between requests. Cloudflare's cache (io.cache) is shared more widely.
const memory = { state: null, stops: null, arrivals: new Map() };
export const resetMemory = () => { memory.state = null; memory.stops = null; memory.arrivals.clear(); };

export default {
  fetch: (request, env, ctx) => handle(request, env, liveIo(ctx)),
  scheduled: (event, env, ctx) => ctx.waitUntil(refreshStops(env, liveIo(ctx)).catch(() => {})),
};

const liveIo = (ctx) => ({
  fetch: globalThis.fetch.bind(globalThis),
  now: () => Date.now(),
  cache: globalThis.caches?.default ?? null,
  later: (promise) => ctx?.waitUntil?.(promise),
});

// ---- Requests ----

export async function handle(request, env, io) {
  const url = new URL(request.url);
  const cors = corsHeaders(request.headers.get('Origin'), env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'GET') return json(405, { error: 'Not allowed.' }, cors);
  try {
    if (url.pathname === '/') return new Response(SENTENCES[await state(env, io)], { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...cors } });
    if (url.pathname === '/status') return json(200, { ready: (await state(env, io)) === 'working' }, { 'Cache-Control': 'no-store', ...cors });
    if (url.pathname === '/stops') {
      const list = await stopList(env, io);
      if (!list) return json(503, { error: 'Bus stops are not ready yet.' }, { 'Cache-Control': 'no-store', ...cors });
      return json(200, { updated: list.updated, stops: list.stops }, { 'Cache-Control': 'public, max-age=3600', ...cors });
    }
    if (url.pathname === '/arrivals') return await arrivals(url.searchParams.get('stop') || '', env, io, cors);
    return json(404, { error: 'Not found.' }, cors);
  } catch (err) {
    console.error('bus worker failed:', String(err?.message || err).slice(0, 200)); // a short message only: never a request, a header or the key
    return json(500, { error: 'Something went wrong.' }, { 'Cache-Control': 'no-store', ...cors });
  }
}

const json = (status, body, headers) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

export function corsHeaders(origin, env) {
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Max-Age': '600', Vary: 'Origin' };
}

// ---- LTA ----

const keyOf = (env) => (typeof env.LTA_ACCOUNT_KEY === 'string' ? env.LTA_ACCOUNT_KEY.trim() : '');

// One call to LTA. Resolves with { kind: 'ok', data } | { kind: 'refused' } | { kind: 'down' }.
async function lta(path, env, io) {
  let res;
  try {
    res = await io.fetch(`${LTA}/${path}`, { headers: { AccountKey: keyOf(env), accept: 'application/json' } });
  } catch {
    return { kind: 'down' };
  }
  if (res.status === 401 || res.status === 403) return { kind: 'refused' };
  // LTA's guide does not say how a wrong key is refused. A request with no key at all gets a 404 with these words (seen
  // 31 Dec 2026), so that counts as a refusal too, not as LTA being down.
  if (res.status === 404 && /requested API was not found/i.test(await res.text().catch(() => ''))) return { kind: 'refused' };
  if (!res.ok) return { kind: 'down' };
  try {
    return { kind: 'ok', data: await res.json() };
  } catch {
    return { kind: 'down' };
  }
}

// Kept in Cloudflare's cache (shared) and in this copy's memory, for `seconds`.
async function remember(io, name, value, seconds) {
  if (!io.cache) return;
  try {
    await io.cache.put(new Request(`${CACHE_ORIGIN}/${name}`), new Response(JSON.stringify(value), { headers: { 'Content-Type': 'application/json', 'Cache-Control': `public, max-age=${seconds}` } }));
  } catch { /* the cache is a help, not a need */ }
}
async function recall(io, name) {
  if (!io.cache) return null;
  try {
    const hit = await io.cache.match(new Request(`${CACHE_ORIGIN}/${name}`));
    return hit ? await hit.json() : null;
  } catch {
    return null;
  }
}

// 'nokey' | 'refused' | 'down' | 'working'. With a key, one small real call to LTA decides, and the answer is kept for a while.
export async function state(env, io) {
  if (!keyOf(env)) { memory.state = null; return 'nokey'; }
  const now = io.now();
  if (memory.state && memory.state.until > now) return memory.state.value;
  const shared = await recall(io, 'state');
  if (shared && shared.until > now && SENTENCES[shared.value] && shared.value !== 'nokey') { memory.state = shared; return shared.value; }
  const probe = await lta(`BusStops?$skip=${PAGE * MAX_PAGES}`, env, io); // past the last stop: a real, accepted call with an empty answer
  const value = probe.kind === 'ok' && Array.isArray(probe.data?.value) ? 'working' : probe.kind === 'refused' ? 'refused' : 'down';
  await noteState(value, io);
  return value;
}
async function noteState(value, io) {
  const seconds = value === 'working' ? READY_SECONDS : NOT_READY_SECONDS;
  memory.state = { value, until: io.now() + seconds * 1000 };
  await remember(io, 'state', memory.state, seconds);
}

// ---- The stop list ----

const text = (v, max) => String(v ?? '').trim().slice(0, max);

// LTA's records, as the short rows the app gets. Anything without a five-digit code or a place in Singapore is left out.
export function stopRows(records) {
  const rows = [];
  for (const r of records) {
    const code = text(r?.BusStopCode, 5);
    const lat = Number(r?.Latitude);
    const lng = Number(r?.Longitude);
    if (!/^\d{5}$/.test(code) || !(lat > 1 && lat < 1.6) || !(lng > 103.5 && lng < 104.2)) continue;
    rows.push([code, text(r.Description, 60), text(r.RoadName, 60), Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5]);
  }
  return rows;
}

// Reads every page from LTA and saves the list in the bucket. Resolves with the list, or null when LTA did not give all of it.
export async function refreshStops(env, io) {
  if (!keyOf(env) || !env.UPLOADS?.put) return null;
  const records = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const got = await lta(`BusStops?$skip=${page * PAGE}`, env, io);
    if (got.kind !== 'ok' || !Array.isArray(got.data?.value)) { if (got.kind !== 'ok') await noteState(got.kind, io); return null; }
    records.push(...got.data.value);
    if (got.data.value.length < PAGE) break;
  }
  const stops = stopRows(records);
  if (stops.length < 1000) return null; // Singapore has about 5,200: a short list is a fault, and the old one is kept
  const list = { updated: io.now(), stops };
  await env.UPLOADS.put(STOPS_KEY, JSON.stringify(list), { httpMetadata: { contentType: 'application/json' } });
  memory.stops = { list, codes: new Set(stops.map((s) => s[0])), read: io.now() };
  return list;
}

// The list from memory, else the bucket; fetched from LTA the first time, and again in the background when a week old.
export async function stopList(env, io) {
  const now = io.now();
  if (!memory.stops || now - memory.stops.read > 3600 * 1000) {
    let list = null;
    try {
      const object = await env.UPLOADS?.get?.(STOPS_KEY);
      list = object ? await object.json() : null;
    } catch { list = null; }
    if (list && Array.isArray(list.stops)) memory.stops = { list, codes: new Set(list.stops.map((s) => s[0])), read: now };
    else if (!memory.stops) {
      const fresh = await refreshStops(env, io);
      if (!fresh) return null;
    }
  }
  const { list } = memory.stops;
  if (now - list.updated > STOPS_MAX_AGE && keyOf(env) && !memory.stops.refreshing) {
    memory.stops.refreshing = true;
    const held = memory.stops;
    io.later?.(refreshStops(env, io).catch(() => null).finally(() => { held.refreshing = false; })); // if it fails, the old list stays
  }
  return list;
}

// ---- Arrivals ----

const LOADS = ['SEA', 'SDA', 'LSD']; // seats available, standing available, limited standing
const TYPES = ['SD', 'DD', 'BD'];    // single deck, double deck, bendy

// LTA's answer for one stop, as the app gets it: each service with up to three buses, in the order they come.
export function arrivalRows(data) {
  const services = [];
  for (const s of Array.isArray(data?.Services) ? data.Services : []) {
    const no = text(s?.ServiceNo, 6);
    if (!no) continue;
    const buses = [];
    for (const key of ['NextBus', 'NextBus2', 'NextBus3']) {
      const b = s[key];
      const at = Date.parse(b?.EstimatedArrival || '');
      if (!Number.isFinite(at)) continue; // LTA leaves the time empty when there is no such bus
      buses.push({ at, load: LOADS.includes(b.Load) ? b.Load : '', type: TYPES.includes(b.Type) ? b.Type : '', wheelchair: b.Feature === 'WAB' });
    }
    if (buses.length) services.push({ no, buses: buses.sort((a, b) => a.at - b.at) });
  }
  return services.sort((a, b) => a.no.localeCompare(b.no, 'en', { numeric: true }));
}

async function arrivals(stop, env, io, cors) {
  const fresh = { 'Cache-Control': 'no-store', ...cors };
  if (!/^\d{5}$/.test(stop)) return json(400, { error: 'That is not a bus stop code.' }, fresh);
  if (!keyOf(env)) return json(503, { error: 'Bus times are not switched on yet.', reason: 'nokey' }, fresh);
  const list = await stopList(env, io);
  if (!list) return json(503, { error: 'Bus times are not available right now.', reason: 'down' }, fresh);
  if (!memory.stops.codes.has(stop)) return json(404, { error: 'There is no bus stop with that code.' }, fresh);

  const now = io.now();
  const share = { 'Cache-Control': `public, max-age=${ARRIVALS_SECONDS}`, ...cors };
  const held = memory.arrivals.get(stop);
  if (held && held.until > now) return json(200, { ...held.body, shared: 'memory' }, share);
  const shared = await recall(io, `arrivals/${stop}`);
  if (shared && shared.until > now) { memory.arrivals.set(stop, shared); return json(200, { ...shared.body, shared: 'cache' }, share); }

  const got = await lta(`v3/BusArrival?BusStopCode=${stop}`, env, io);
  if (got.kind !== 'ok') {
    await noteState(got.kind, io);
    return json(got.kind === 'refused' ? 503 : 502, { error: 'Bus times are not available right now.', reason: got.kind }, fresh);
  }
  const entry = { body: { stop, at: now, services: arrivalRows(got.data) }, until: now + ARRIVALS_SECONDS * 1000 };
  if (memory.arrivals.size > 500) memory.arrivals.clear();
  memory.arrivals.set(stop, entry);
  await remember(io, `arrivals/${stop}`, entry, ARRIVALS_SECONDS);
  return json(200, { ...entry.body, shared: 'no' }, share);
}
