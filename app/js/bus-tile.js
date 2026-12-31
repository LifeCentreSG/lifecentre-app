// "Around you" on Home: the Bus arrivals tile and the "Find a bus stop" sheet (design: Main.dc.html, without air quality and,
// with a map of the stops nearby). Nothing at all shows until the church's bus Worker says it is switched on.
import { h, enableDragScroll } from './util.js';
import { ic } from './ui.js';
import { load, save } from './local.js';
import { createBusMap } from './bus-map.js';
import { BUS_ON, CHURCH, CHURCH_STOPS, REFRESH_MS, LOADS, busReady, loadStops, loadArrivals, savedStops, saveStops, nearest, searchStops, distanceText, minutesText, minutesWords } from './bus.js';

const MESSAGES = { none: 'No buses running now.', down: 'Bus times are not available right now.', offline: 'You’re offline.' };
const NEAR_COUNT = 8;

export function createBusSection() {
  let alive = true;
  let shown = [];             // the stops on the tile: [{ code, name, road }]
  let saved = savedStops();   // null until this person saves or removes a stop
  const open = new Map();     // code -> { state: 'loading' | 'ok' | 'none' | 'down' | 'offline', services, now, got }
  let timer = null;
  let closeSheet = null;
  const map = createBusMap({ church: CHURCH, getStops: loadStops, onPick: (stop) => showStop(stop) });

  const list = h('div', { class: 'bus-stops' });
  const find = h('button', { type: 'button', class: 'bus-find', 'aria-haspopup': 'dialog', onclick: () => openSearch() }, ic('search', 16, 2.2), 'Search stops');
  const el = h('section', { class: 'around', 'aria-labelledby': 'around-h', hidden: '' },
    h('h2', { id: 'around-h' }, 'Around you'),
    h('div', { class: 'glass bus' },
      h('div', { class: 'bus-head' }, h('h3', {}, 'Bus arrivals'), find),
      map.el,
      list,
      h('p', { class: 'bus-source' }, 'Source: LTA DataMall, under the Singapore Open Data Licence.')));

  const isSaved = (code) => !!saved?.some((s) => s.code === code);

  // ---- The tile ----

  function heart(stop, after) {
    const on = isSaved(stop.code);
    return h('button', { type: 'button', class: 'bus-heart', 'aria-pressed': String(on), 'aria-label': `${on ? 'Remove' : 'Save'} ${stop.name}`, onclick: () => { toggleSave(stop); after?.(); } }, ic('heart', 20, 2));
  }

  function times(entry) {
    if (entry.state === 'loading') return h('p', { class: 'bus-msg' }, 'Loading…');
    if (entry.state !== 'ok') return h('p', { class: 'bus-msg', role: 'status' }, MESSAGES[entry.state]);
    const now = entry.now + (Date.now() - entry.got); // the Worker's clock, moved on by the time since
    return h('ul', { class: 'bus-services' }, entry.services.map((s) => h('li', {},
      h('b', { class: 'bus-no' }, h('span', { class: 'sr' }, 'Bus '), s.no),
      h('span', { class: 'bus-times' }, s.buses.slice(0, 3).map((b) => {
        const fill = LOADS[b.load];
        return h('span', { class: `bus-time${fill ? ` bus-${fill.key}` : ''}` },
          h('i', { 'aria-hidden': 'true' }),
          h('span', { 'aria-hidden': 'true' }, minutesText(b.at, now)),
          h('span', { class: 'sr' }, `${minutesWords(b.at, now)}${fill ? `, ${fill.words}` : ''}. `));
      })))));
  }

  function row(stop) {
    const entry = open.get(stop.code);
    const panelId = `bus-${stop.code}`;
    return h('div', { class: 'bus-stop', 'data-stop': stop.code },
      h('div', { class: 'bus-row' },
        h('button', { type: 'button', class: 'bus-open', 'aria-expanded': String(!!entry), 'aria-controls': panelId, onclick: () => toggleOpen(stop.code) },
          h('span', { class: 'bus-name' }, stop.name),
          h('span', { class: 'bus-road' }, `${stop.road} · ${stop.code}`),
          h('span', { class: 'bus-chev', 'aria-hidden': 'true' }, ic('down', 18, 2.2))),
        heart(stop, draw)),
      h('div', { class: 'bus-panel', id: panelId, hidden: entry ? null : '' }, entry ? times(entry) : null));
  }

  function draw() {
    if (!alive) return;
    const focus = document.activeElement?.closest?.('.bus-stop')?.dataset.stop;
    const which = document.activeElement?.classList.contains('bus-heart') ? '.bus-heart' : '.bus-open';
    list.replaceChildren(...(shown.length ? shown.map(row) : [h('p', { class: 'bus-msg' }, 'No stops saved.')]));
    if (focus) list.querySelector(`[data-stop="${focus}"] ${which}`)?.focus({ preventScroll: true });
  }

  async function refresh(code) {
    const entry = open.get(code);
    if (!entry) return;
    try {
      const got = await loadArrivals(code);
      if (open.get(code) !== entry) return;
      open.set(code, got.services.length ? { state: 'ok', services: got.services, now: got.now, got: Date.now() } : { state: 'none' });
    } catch (err) {
      if (open.get(code) !== entry) return;
      open.set(code, { state: err.reason === 'offline' ? 'offline' : 'down' }); // the old times go: they are never shown as if live
    }
    draw();
  }
  const refreshAll = () => { if (alive && !el.hidden && document.visibilityState === 'visible') for (const code of open.keys()) refresh(code); };

  function toggleOpen(code) {
    if (open.has(code)) open.delete(code);
    else { open.set(code, { state: 'loading' }); refresh(code); }
    draw();
  }

  function toggleSave(stop) {
    const keep = { code: stop.code, name: stop.name, road: stop.road };
    if (isSaved(stop.code)) saved = saved.filter((s) => s.code !== stop.code);
    else saved = [...(saved ?? []), keep];
    saveStops(saved);
    if (!shown.some((s) => s.code === stop.code)) shown = [...shown, keep]; // stays on the tile for this visit even when removed
  }

  // Puts a stop on the tile (from the sheet) and opens it.
  function showStop(stop) {
    if (!shown.some((s) => s.code === stop.code)) shown = [...shown, { code: stop.code, name: stop.name, road: stop.road }];
    if (!open.has(stop.code)) { open.set(stop.code, { state: 'loading' }); refresh(stop.code); }
    draw();
    list.querySelector(`[data-stop="${stop.code}"] .bus-open`)?.focus();
  }

  // ---- The sheet ----

  function openSearch() {
    closeSheet?.();
    let from = CHURCH;
    let fromLabel = 'Nearest Life Centre';
    let stops = null;
    let failed = false;
    const input = h('input', { type: 'search', class: 'bus-q', name: 'bus-q', autocomplete: 'off', enterkeyhint: 'search', 'aria-label': 'Search by name, road or stop code', placeholder: 'Name, road or stop code', oninput: () => results() });
    const locate = h('button', { type: 'button', class: 'bus-locate', onclick: useLocation }, ic('pin', 18, 2.2), 'Use my location');
    const note = h('p', { class: 'note bus-note', role: 'status', hidden: '' });
    const heading = h('h3', { class: 'bus-list-h' });
    const found = h('ul', { class: 'bus-found' });
    const scroller = h('div', { class: 'bus-scroll' }, heading, found);
    const wrap = h('div', { class: 'sheet-wrap task-sheet bus-sheet' });
    const dialog = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Find a bus stop' },
      h('div', { class: 'sheet-top' }, h('h2', {}, 'Find a bus stop'), h('button', { type: 'button', class: 'round-btn sheet-x', 'aria-label': 'Close', onclick: () => shut() }, ic('close', 18, 2.2))),
      input, locate, note, scroller);
    wrap.append(h('button', { type: 'button', class: 'sheet-back', 'aria-label': 'Close', tabindex: '-1', onclick: () => shut() }), dialog);
    enableDragScroll(scroller, 'y');

    function results() {
      const q = input.value.trim();
      if (failed) { heading.textContent = ''; found.replaceChildren(h('li', { class: 'bus-msg' }, MESSAGES[navigator.onLine === false ? 'offline' : 'down'])); return; }
      if (!stops) { heading.textContent = ''; found.replaceChildren(h('li', { class: 'bus-msg' }, 'Loading…')); return; }
      const rows = q ? searchStops(stops, q).map((s) => ({ ...s, metres: null })) : nearest(stops, from, NEAR_COUNT);
      heading.textContent = q ? 'Stops found' : fromLabel;
      found.replaceChildren(...(rows.length ? rows.map((s) => h('li', { class: 'bus-row', 'data-stop': s.code },
        h('button', { type: 'button', class: 'bus-open', onclick: () => { shut(false); showStop(s); } },
          h('span', { class: 'bus-name' }, s.name),
          h('span', { class: 'bus-road' }, `${s.road} · ${s.code}`),
          s.metres === null ? null : h('span', { class: 'bus-far' }, distanceText(s.metres))),
        heart(s, () => { const code = s.code; results(); found.querySelector(`[data-stop="${code}"] .bus-heart`)?.focus(); draw(); }))) : [h('li', { class: 'bus-msg' }, 'No stops found.')]));
    }

    // Asked for only when this button is tapped. The place stays on the phone: it is used to sort the list, nothing more.
    function useLocation() {
      const refused = () => { note.textContent = 'Location is off. Showing stops near Life Centre.'; note.hidden = false; from = CHURCH; fromLabel = 'Nearest Life Centre'; results(); };
      if (!navigator.geolocation) { refused(); return; }
      locate.disabled = true;
      navigator.geolocation.getCurrentPosition((pos) => {
        locate.disabled = false;
        if (!wrap.isConnected) return;
        from = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        fromLabel = 'Nearest you';
        note.hidden = true;
        input.value = '';
        results();
      }, () => { locate.disabled = false; if (wrap.isConnected) refused(); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
    }

    wrap.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); shut(); return; }
      if (e.key !== 'Tab') return;
      const items = [...dialog.querySelectorAll('input, button')].filter((x) => !x.disabled && !x.closest('[hidden]'));
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    const shut = (refocus = true) => { wrap.remove(); closeSheet = null; if (refocus) find.focus({ preventScroll: true }); };
    closeSheet = () => shut(false);
    document.querySelector('.app').append(wrap);
    results();
    input.focus({ preventScroll: true });
    loadStops().then((all) => { stops = all; }, () => { failed = true; }).then(() => { if (wrap.isConnected) results(); });
  }

  // ---- Switching on ----

  async function start() {
    const ready = await busReady();
    if (!alive) return;
    if (ready === false || (ready === null && !load(BUS_ON, false))) return; // stays hidden: no heading, no gap
    if (ready) save(BUS_ON, true);
    if (saved) shown = saved.slice();
    el.hidden = false;
    draw();
    map.start();
    if (!saved) {
      try {
        const church = nearest(await loadStops(), CHURCH, CHURCH_STOPS);
        if (!alive || saved) return;
        shown = church.map(({ code, name, road }) => ({ code, name, road }));
        draw();
      } catch {
        if (alive && !saved) list.replaceChildren(h('p', { class: 'bus-msg', role: 'status' }, MESSAGES[navigator.onLine === false ? 'offline' : 'down']));
      }
    }
  }

  const onVisible = () => { if (document.visibilityState === 'visible') refreshAll(); };
  document.addEventListener('visibilitychange', onVisible);
  timer = setInterval(refreshAll, REFRESH_MS); // only open stops, only while Home is on screen and the app is in front
  start();

  return { el, stop: () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); closeSheet?.(); map.stop(); } };
}
