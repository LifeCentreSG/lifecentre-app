// Bus arrivals: distances, search, the minutes shown, saved stops, and what the app makes of the Worker's answers.
import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const { metres, distanceText, nearest, searchStops, minutesText, minutesWords, savedStops, saveStops, busReady, loadStops, forgetStops, loadArrivals, CHURCH, LOADS, BUS_API } = await import('../js/bus.js');

const STOPS = [
  { code: '59241', name: 'Blk 101', road: 'Yishun St 11', lat: 1.4313, lng: 103.8331 },
  { code: '59249', name: 'Opp Blk 101', road: 'Yishun St 11', lat: 1.4316, lng: 103.8335 },
  { code: '59009', name: 'Yishun Int', road: 'Yishun Ave 2', lat: 1.4285, lng: 103.8362 },
  { code: '09048', name: 'Orchard Stn', road: 'Orchard Rd', lat: 1.3038, lng: 103.8322 },
  { code: '59019', name: 'Blk 743', road: 'Yishun Ave 5', lat: 1.4297, lng: 103.8338 },
];
beforeEach(() => { store.clear(); forgetStops(); });

describe('bus stops: near and far', () => {
  it('measures distance in metres and says it shortly', () => {
    const m = metres({ lat: 1.43, lng: 103.83 }, { lat: 1.431, lng: 103.83 });
    assert.ok(m > 110 && m < 112, String(m));
    assert.equal(metres(CHURCH, CHURCH), 0);
    assert.deepEqual([4, 84, 126, 994, 995, 1249, 14200].map(distanceText), ['10 m', '80 m', '130 m', '990 m', '1.0 km', '1.2 km', '14.2 km']);
  });
  it('finds the three stops nearest the church from the list, nearest first', () => {
    const three = nearest(STOPS, CHURCH, 3);
    assert.deepEqual(three.map((s) => s.code), ['59241', '59249', '59019']);
    assert.ok(three[0].metres < three[1].metres && three[1].metres < three[2].metres);
  });
  it('searches by name, road or stop code', () => {
    assert.deepEqual(searchStops(STOPS, 'orchard').map((s) => s.code), ['09048']);
    assert.deepEqual(searchStops(STOPS, 'yishun st').map((s) => s.code), ['59241', '59249']);
    assert.deepEqual(searchStops(STOPS, '590').map((s) => s.code), ['59019', '59009'], 'codes that start with it, by name');
    assert.deepEqual(searchStops(STOPS, 'YISHUN int').map((s) => s.code), ['59009']);
    assert.deepEqual(searchStops(STOPS, '   '), []);
    assert.deepEqual(searchStops(STOPS, 'zzz'), []);
    assert.equal(searchStops(STOPS, 'yishun', 2).length, 2);
  });
});

describe('bus times', () => {
  it('shows "Arr" under a minute, then whole minutes rounded down', () => {
    const now = 1000000;
    assert.deepEqual([-30000, 0, 59999, 60000, 119999, 720000].map((d) => minutesText(now + d, now)), ['Arr', 'Arr', 'Arr', '1 min', '1 min', '12 min']);
    assert.deepEqual([0, 60000, 300000].map((d) => minutesWords(now + d, now)), ['arriving', '1 minute', '5 minutes']);
  });
  it('has words as well as a colour for how full a bus is', () => {
    assert.deepEqual(Object.keys(LOADS), ['SEA', 'SDA', 'LSD']);
    for (const l of Object.values(LOADS)) assert.ok(l.words && l.key);
  });
});

describe('saved bus stops', () => {
  it('are not there until the person saves one; an emptied list stays empty', () => {
    assert.equal(savedStops(), null, 'never saved: the church stops are shown');
    saveStops([STOPS[0]]);
    assert.deepEqual(savedStops(), [{ code: '59241', name: 'Blk 101', road: 'Yishun St 11' }], 'only what is needed to show it');
    saveStops([]);
    assert.deepEqual(savedStops(), [], 'removed them all: the church stops do not come back');
  });
  it('ignores anything in storage that is not a stop', () => {
    store.set('lc:v1:busStops', JSON.stringify([{ code: 'x' }, null, { code: '59009', name: 'Yishun Int', road: 'Yishun Ave 2', extra: 1 }]));
    assert.deepEqual(savedStops(), [{ code: '59009', name: 'Yishun Int', road: 'Yishun Ave 2' }]);
    store.set('lc:v1:busStops', '{bad');
    assert.equal(savedStops(), null);
  });
});

describe('asking the bus Worker', () => {
  const answer = (status, body) => async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const dead = async () => { throw new TypeError('Failed to fetch'); };
  it('ready only when the Worker says so; not reachable is its own answer', async () => {
    assert.equal(await busReady(answer(200, { ready: true })), true);
    assert.equal(await busReady(answer(200, { ready: false })), false);
    assert.equal(await busReady(answer(200, { ready: 'yes' })), false);
    assert.equal(await busReady(answer(500, {})), null);
    assert.equal(await busReady(dead), null);
    assert.equal(await busReady(async () => new Response('<html>', { status: 200 })), null);
  });
  it('reads the stop list once, and tries again after a failure', async () => {
    let calls = 0;
    const ok = async (url) => { calls++; assert.equal(url, `${BUS_API}/stops`); return new Response(JSON.stringify({ updated: 1, stops: [['59241', 'Blk 101', 'Yishun St 11', 1.4313, 103.8331]] })); };
    await assert.rejects(loadStops(dead));
    assert.deepEqual(await loadStops(ok), [{ code: '59241', name: 'Blk 101', road: 'Yishun St 11', lat: 1.4313, lng: 103.8331 }]);
    await loadStops(ok);
    assert.equal(calls, 1);
  });
  it('reads arrivals, and tells offline from LTA not answering', async () => {
    const got = await loadArrivals('59241', answer(200, { stop: '59241', at: 5000, services: [{ no: '85', buses: [{ at: 65000, load: 'SEA' }] }] }));
    assert.equal(got.now, 5000); assert.equal(got.services[0].no, '85');
    assert.deepEqual((await loadArrivals('59241', answer(200, { stop: '59241', at: 1, services: [] }))).services, [], 'no buses running is not an error');
    await assert.rejects(loadArrivals('59241', answer(502, { error: 'x' })), (e) => e.reason === 'down');
    await assert.rejects(loadArrivals('59241', answer(200, { nonsense: true })), (e) => e.reason === 'down');
    await assert.rejects(loadArrivals('59241', dead), (e) => e.reason === 'down');
    const real = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
    await assert.rejects(loadArrivals('59241', dead), (e) => e.reason === 'offline');
    if (real) Object.defineProperty(globalThis, 'navigator', real); else delete globalThis.navigator;
  });
});
