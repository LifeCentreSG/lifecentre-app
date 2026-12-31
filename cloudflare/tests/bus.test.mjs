// The bus Worker, run in Node with LTA, the bucket and Cloudflare's cache faked. The LTA answers below are made up, in the
// format of LTA's DataMall API User Guide (Bus Arrival v3 and Bus Stops); no real key or real LTA data is used.
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import worker, { handle, state, stopRows, arrivalRows, refreshStops, resetMemory, SENTENCES, STOPS_KEY, PAGE, ARRIVALS_SECONDS, READY_SECONDS, STOPS_MAX_AGE } from '../bus/src/index.js';

const NOW = Date.parse('2027-01-03T02:00:00Z'); // Sunday 10 am in Singapore
const KEY = 'made-up-key-for-tests';
const ORIGIN = 'https://app.lifecentre.sg';
const baseEnv = { ALLOWED_ORIGINS: 'https://app.lifecentre.sg,http://localhost:8000' };

// 1,200 made-up stops (LTA gives 500 a page), the first few near the church.
const ltaStop = (i) => ({ BusStopCode: String(59000 + i).padStart(5, '0'), RoadName: i < 3 ? 'Yishun St 11' : `Road ${i}`, Description: i < 3 ? `Blk ${101 + i}` : `Stop ${i}`, Latitude: 1.43 + i * 0.0001, Longitude: 103.83 + i * 0.0001 });
const ALL_STOPS = Array.from({ length: 1200 }, (_, i) => ltaStop(i));
const iso = (minutes) => new Date(NOW + minutes * 60000 + 8 * 3600000).toISOString().replace('.000Z', '+08:00');
const bus = (minutes, Load = 'SEA', Type = 'SD') => ({ OriginCode: '59009', DestinationCode: '59009', EstimatedArrival: minutes === null ? '' : iso(minutes), Monitored: 1, Latitude: '1.43', Longitude: '103.83', VisitNumber: '1', Load: minutes === null ? '' : Load, Feature: minutes === null ? '' : 'WAB', Type: minutes === null ? '' : Type });
const ARRIVAL = (stop) => ({ 'odata.metadata': 'https://datamall2.mytransport.sg/ltaodataservice/v3/BusArrival', BusStopCode: stop, Services: [
  { ServiceNo: '804', Operator: 'SBST', NextBus: bus(0.5), NextBus2: bus(9, 'SDA', 'DD'), NextBus3: bus(null) },
  { ServiceNo: '85', Operator: 'SBST', NextBus: bus(4, 'LSD', 'BD'), NextBus2: bus(12), NextBus3: bus(21) },
] });

// Fakes LTA (mode: 'ok' | 'refused' | 'down' | 'throws' | 'nobuses'), the bucket and the cache. Records every LTA call.
function world({ mode = 'ok', key = KEY, bucket = {}, cache = true } = {}) {
  const w = { mode, calls: [], now: NOW, bucket: { ...bucket }, cached: new Map(), background: [] };
  w.env = { ...baseEnv, ...(key === null ? {} : { LTA_ACCOUNT_KEY: key }), UPLOADS: {
    get: async (k) => (k in w.bucket ? { json: async () => JSON.parse(w.bucket[k]) } : null),
    put: async (k, v) => { w.bucket[k] = v; },
  } };
  w.io = {
    now: () => w.now,
    later: (p) => w.background.push(p),
    cache: cache ? {
      put: async (req, res) => { const age = Number(/max-age=(\d+)/.exec(res.headers.get('Cache-Control'))[1]); w.cached.set(req.url, { body: await res.text(), until: w.now + age * 1000 }); },
      match: async (req) => { const hit = w.cached.get(req.url); return hit && hit.until > w.now ? new Response(hit.body) : undefined; },
    } : null,
    fetch: async (url, init = {}) => {
      w.calls.push(url);
      assert.equal(init.headers.AccountKey, w.env.LTA_ACCOUNT_KEY, 'the key goes in the AccountKey header');
      assert.ok(!url.includes(KEY), 'and never in the address');
      if (w.mode === 'throws') throw new Error('network');
      if (w.mode === 'refused') return new Response('Unauthorized', { status: 401 });
      if (w.mode === 'down') return new Response('Service Unavailable', { status: 503 });
      const u = new URL(url);
      if (u.pathname.endsWith('/BusStops')) { const skip = Number(u.searchParams.get('$skip')); return Response.json({ 'odata.metadata': 'x', value: ALL_STOPS.slice(skip, skip + PAGE) }); }
      if (u.pathname.endsWith('/v3/BusArrival')) { const stop = u.searchParams.get('BusStopCode'); return Response.json(w.mode === 'nobuses' ? { 'odata.metadata': 'x', BusStopCode: stop, Services: [] } : ARRIVAL(stop)); }
      return new Response('Not found', { status: 404 });
    },
  };
  w.get = (path, origin = ORIGIN) => handle(new Request(`https://lifecentre-bus.example.workers.dev${path}`, { headers: origin ? { Origin: origin } : {} }), w.env, w.io);
  return w;
}
const body = async (res) => (res.headers.get('Content-Type').startsWith('application/json') ? res.json() : res.text());
const savedList = () => JSON.stringify({ updated: NOW - 3600000, stops: stopRows(ALL_STOPS) });

beforeEach(() => resetMemory());

describe('the bus Worker: is it switched on?', () => {
  it('with no key: says it is waiting, is not ready, and never calls LTA', async () => {
    const w = world({ key: null });
    assert.equal(await body(await w.get('/')), 'Waiting for the LTA key');
    assert.deepEqual(await body(await w.get('/status')), { ready: false });
    assert.equal((await w.get('/arrivals?stop=59000')).status, 503);
    assert.equal((await w.get('/stops')).status, 503);
    assert.deepEqual(w.calls, []);
    const blank = world({ key: '   ' });
    assert.equal(await body(await blank.get('/')), 'Waiting for the LTA key');
  });
  it('with a key LTA refuses: says so, and is not ready', async () => {
    const w = world({ mode: 'refused' });
    assert.equal(await body(await w.get('/')), 'LTA refused the key');
    assert.deepEqual(await body(await w.get('/status')), { ready: false });
    assert.equal(w.calls.length, 1, 'asked once, then remembered for a short while');
  });
  it('LTA\'s "API was not found" answer, which it gives when it does not see a valid key, counts as refused too', async () => {
    const w = world();
    w.io.fetch = async () => new Response('The requested API was not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
    assert.equal(await body(await w.get('/')), 'LTA refused the key');
    resetMemory(); w.cached.clear();
    w.io.fetch = async () => new Response('Not Found', { status: 404 });
    assert.equal(await body(await w.get('/')), 'LTA is not answering', 'any other 404 is a fault');
  });
  it('with LTA down or unreachable: says it is not answering', async () => {
    for (const mode of ['down', 'throws']) {
      resetMemory();
      const w = world({ mode });
      assert.equal(await body(await w.get('/')), 'LTA is not answering');
      assert.deepEqual(await body(await w.get('/status')), { ready: false });
    }
  });
  it('with a working key: ready, after one real call, believed for five minutes at most', async () => {
    const w = world();
    assert.deepEqual(await body(await w.get('/status')), { ready: true });
    assert.equal(await body(await w.get('/')), 'Working');
    assert.equal(w.calls.length, 1);
    w.now += READY_SECONDS * 1000 + 1;
    await w.get('/status');
    assert.equal(w.calls.length, 2, 'checked again after five minutes');
    assert.equal((await w.get('/status')).headers.get('Cache-Control'), 'no-store');
  });
  it('switches on when the key arrives, off when it is taken away, with no new code', async () => {
    const w = world({ key: null });
    assert.equal(await state(w.env, w.io), 'nokey');
    w.env.LTA_ACCOUNT_KEY = KEY;
    assert.equal(await state(w.env, w.io), 'working');
    delete w.env.LTA_ACCOUNT_KEY;
    assert.equal(await state(w.env, w.io), 'nokey');
  });
  it('another copy of the Worker uses the shared answer rather than asking LTA again', async () => {
    const w = world();
    await w.get('/status');
    resetMemory(); // a different copy: nothing in memory, the same Cloudflare cache
    assert.deepEqual(await body(await w.get('/status')), { ready: true });
    assert.equal(w.calls.length, 1);
  });
  it('never puts the key in an answer', async () => {
    for (const mode of ['ok', 'refused', 'down', 'throws']) {
      resetMemory();
      const w = world({ mode });
      for (const path of ['/', '/status', '/stops', '/arrivals?stop=59000', '/arrivals?stop=1', '/nothing']) {
        const res = await w.get(path);
        assert.ok(!(await res.text()).includes(KEY), `${mode} ${path}`);
        assert.ok(![...res.headers.values()].join(' ').includes(KEY));
      }
    }
  });
});

describe('the bus Worker: the stop list', () => {
  it('is fetched from LTA page by page the first time, saved in the bucket, and then read from there', async () => {
    const w = world();
    const res = await w.get('/stops');
    const got = await body(res);
    assert.equal(got.stops.length, 1200);
    assert.deepEqual(got.stops[0], ['59000', 'Blk 101', 'Yishun St 11', 1.43, 103.83]);
    assert.deepEqual(w.calls.map((u) => new URL(u).searchParams.get('$skip')), ['0', '500', '1000'], 'three pages of 500');
    assert.equal(JSON.parse(w.bucket[STOPS_KEY]).stops.length, 1200);
    resetMemory();
    await w.get('/stops');
    assert.equal(w.calls.length, 3, 'a new copy reads the bucket, not LTA');
  });
  it('is refreshed in the background when a week old; if that fails the old list stays', async () => {
    const old = JSON.stringify({ updated: NOW - STOPS_MAX_AGE - 1, stops: stopRows(ALL_STOPS.slice(0, 1100)) });
    const w = world({ bucket: { [STOPS_KEY]: old }, mode: 'down' });
    assert.equal((await body(await w.get('/stops'))).stops.length, 1100, 'the old list is given straight away');
    await Promise.all(w.background);
    assert.equal(w.bucket[STOPS_KEY], old, 'LTA was down: nothing overwritten');
    resetMemory();
    const ok = world({ bucket: { [STOPS_KEY]: old } });
    await ok.get('/stops');
    await Promise.all(ok.background);
    assert.equal(JSON.parse(ok.bucket[STOPS_KEY]).stops.length, 1200, 'LTA answered: the new list is saved');
  });
  it('keeps the old list when LTA gives only part of a new one', async () => {
    const w = world({ bucket: { [STOPS_KEY]: savedList() } });
    const real = w.io.fetch;
    w.io.fetch = async (url, init) => (url.includes('$skip=500') ? new Response('x', { status: 500 }) : real(url, init));
    assert.equal(await refreshStops(w.env, w.io), null);
    assert.equal(JSON.parse(w.bucket[STOPS_KEY]).stops.length, 1200);
  });
  it('leaves out records that are not bus stops in Singapore', () => {
    assert.deepEqual(stopRows([{ BusStopCode: '1234', Latitude: 1.3, Longitude: 103.8 }, { BusStopCode: '12345', Latitude: 0, Longitude: 0 }, { BusStopCode: '12345', Description: ' A ', RoadName: 'B', Latitude: '1.3', Longitude: '103.8' }, null]), [['12345', 'A', 'B', 1.3, 103.8]]);
  });
});

describe('the bus Worker: arrivals', () => {
  it('gives each service with its next buses, soonest first, and how full they are', async () => {
    const w = world({ bucket: { [STOPS_KEY]: savedList() } });
    const got = await body(await w.get('/arrivals?stop=59001'));
    assert.equal(got.stop, '59001'); assert.equal(got.at, NOW);
    assert.deepEqual(got.services.map((s) => s.no), ['85', '804'], 'in number order');
    assert.deepEqual(got.services[0].buses.map((b) => [Math.round((b.at - NOW) / 60000), b.load, b.type]), [[4, 'LSD', 'BD'], [12, 'SEA', 'SD'], [21, 'SEA', 'SD']]);
    assert.equal(got.services[1].buses.length, 2, 'an empty third bus is left out');
    assert.equal(got.services[1].buses[0].wheelchair, true);
  });
  it('shares one answer between phones for 20 seconds', async () => {
    const w = world({ bucket: { [STOPS_KEY]: savedList() } });
    const first = await w.get('/arrivals?stop=59001');
    assert.equal(first.headers.get('Cache-Control'), `public, max-age=${ARRIVALS_SECONDS}`);
    for (let i = 0; i < 20; i++) await w.get('/arrivals?stop=59001');
    resetMemory(); // another copy of the Worker
    assert.equal((await body(await w.get('/arrivals?stop=59001'))).shared, 'cache');
    assert.equal(w.calls.filter((u) => u.includes('BusArrival')).length, 1, '22 phones, one LTA call');
    w.now += ARRIVALS_SECONDS * 1000 + 1;
    assert.equal((await body(await w.get('/arrivals?stop=59001'))).shared, 'no');
    assert.equal(w.calls.filter((u) => u.includes('BusArrival')).length, 2, 'asked again after 20 seconds');
  });
  it('still shares within one copy when Cloudflare\'s cache is not there', async () => {
    const w = world({ bucket: { [STOPS_KEY]: savedList() }, cache: false });
    await w.get('/arrivals?stop=59001'); await w.get('/arrivals?stop=59001');
    assert.equal(w.calls.filter((u) => u.includes('BusArrival')).length, 1);
  });
  it('refuses anything that is not a five-digit code on the stop list, without calling LTA', async () => {
    const w = world({ bucket: { [STOPS_KEY]: savedList() } });
    for (const stop of ['', '5900', '590001', 'abcde', '59001&x=1', '5900１', ' 59001']) assert.equal((await w.get(`/arrivals?stop=${encodeURIComponent(stop)}`)).status, 400, stop);
    assert.equal((await w.get('/arrivals?stop=11111')).status, 404, 'five digits, but no such stop');
    assert.deepEqual(w.calls, []);
  });
  it('no buses running: an empty list, not an error', async () => {
    const w = world({ bucket: { [STOPS_KEY]: savedList() }, mode: 'nobuses' });
    const res = await w.get('/arrivals?stop=59001');
    assert.equal(res.status, 200);
    assert.deepEqual((await body(res)).services, []);
    assert.deepEqual(arrivalRows({ Services: [{ ServiceNo: '85', NextBus: bus(null), NextBus2: bus(null), NextBus3: bus(null) }] }), [], 'a service with no buses is left out');
    assert.deepEqual(arrivalRows(null), []);
  });
  it('LTA down or refusing: says so, is not kept, and the app is told it is no longer ready', async () => {
    const w = world({ bucket: { [STOPS_KEY]: savedList() } });
    assert.deepEqual(await body(await w.get('/status')), { ready: true });
    w.mode = 'down';
    const res = await w.get('/arrivals?stop=59001');
    assert.equal(res.status, 502); assert.equal(res.headers.get('Cache-Control'), 'no-store');
    assert.deepEqual(await body(await w.get('/status')), { ready: false });
    resetMemory(); w.cached.clear(); w.mode = 'refused';
    assert.equal((await w.get('/arrivals?stop=59002')).status, 503);
  });
});

describe('the bus Worker: who may ask', () => {
  it('answers the app\'s addresses, read-only', async () => {
    const w = world({ key: null });
    assert.equal((await w.get('/status')).headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.equal((await w.get('/status', 'https://elsewhere.example')).headers.get('Access-Control-Allow-Origin'), null);
    const pre = await handle(new Request('https://x.workers.dev/arrivals', { method: 'OPTIONS', headers: { Origin: ORIGIN } }), w.env, w.io);
    assert.equal(pre.status, 204); assert.equal(pre.headers.get('Access-Control-Allow-Methods'), 'GET, OPTIONS');
    assert.equal((await handle(new Request('https://x.workers.dev/status', { method: 'POST' }), w.env, w.io)).status, 405);
    assert.equal((await w.get('/nothing')).status, 404);
    assert.equal(typeof worker.fetch, 'function'); assert.equal(typeof worker.scheduled, 'function');
    assert.deepEqual(Object.values(SENTENCES), ['Waiting for the LTA key', 'LTA refused the key', 'LTA is not answering', 'Working']);
  });
});
