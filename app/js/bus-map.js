// The map in the Bus arrivals tile: a pin for each stop near the middle of the map; tapping a pin opens that stop.
// The map library (MapLibre GL JS, in app/vendor) and the map itself are fetched only when the tile comes on screen.
// The map is drawn by OpenFreeMap from OpenStreetMap data: no key, no account. It is told which part of the map is being
// looked at, as any map is, and never where the person is. If the map cannot be drawn, it is simply not shown.
import { h } from './util.js';
import { ic } from './ui.js';
import { nearest } from './bus.js';

const TESTING = typeof location !== 'undefined' && new URLSearchParams(location.search).has('emulator');
// With the local test emulators the map is a plain colour, so the tests never ask another site for anything.
export const MAP_STYLE = TESTING
  ? { version: 8, sources: {}, layers: [{ id: 'ground', type: 'background', paint: { 'background-color': '#DCE4EE' } }] }
  : 'https://tiles.openfreemap.org/styles/positron';
export const MAP_ZOOM = 15.2;
export const MAP_PINS = 12;
const REFUSED = 'Location is off. Showing stops near Life Centre.';

let library = null;
function loadLibrary() {
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  library ??= new Promise((resolve, reject) => {
    document.head.append(h('link', { rel: 'stylesheet', href: new URL('../vendor/maplibre-gl.css', import.meta.url).href }));
    const script = document.createElement('script');
    script.src = new URL('../vendor/maplibre-gl.js', import.meta.url).href;
    script.onload = () => (window.maplibregl ? resolve(window.maplibregl) : reject(new Error('map')));
    script.onerror = () => { library = null; script.remove(); reject(new Error('map')); };
    document.head.append(script);
  });
  return library;
}

// church: { lat, lng }. getStops(): resolves to [{ code, name, road, lat, lng }]. onPick(stop): a pin was tapped.
export function createBusMap({ church, getStops, onPick }) {
  let alive = true;
  let map = null;
  let stops = [];
  let you = null;
  const pins = new Map(); // code -> marker
  const canvas = h('div', { class: 'bus-map-canvas own-drag' }); // own-drag: a mouse drag moves the map, not the page
  const locate = h('button', { type: 'button', class: 'bus-map-btn bus-map-locate', 'aria-label': 'Show my location on the map', onclick: () => useLocation() }, ic('nav', 18, 2.2));
  const zoomIn = h('button', { type: 'button', class: 'bus-map-btn', 'aria-label': 'Zoom in', onclick: () => map?.zoomIn() }, ic('plus', 18, 2.4));
  const zoomOut = h('button', { type: 'button', class: 'bus-map-btn', 'aria-label': 'Zoom out', onclick: () => map?.zoomOut() }, h('span', { 'aria-hidden': 'true' }, '−'));
  const note = h('p', { class: 'note bus-map-note', role: 'status', hidden: '' });
  const credit = h('p', { class: 'bus-map-credit' }, 'Map ',
    h('a', { href: 'https://www.openmaptiles.org/', target: '_blank', rel: 'noopener' }, '© OpenMapTiles'), ' Data from ',
    h('a', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, 'OpenStreetMap'));
  const frame = h('div', { class: 'bus-map-frame' }, canvas, h('div', { class: 'bus-map-btns' }, locate, zoomIn, zoomOut));
  const el = h('div', { class: 'bus-map', hidden: '' }, frame, note, credit);

  function drawPins() {
    if (!map || !stops.length) return;
    const centre = map.getCenter();
    const box = map.getBounds();
    const want = nearest(stops, { lat: centre.lat, lng: centre.lng }, MAP_PINS).filter((s) => box.contains([s.lng, s.lat]));
    const codes = new Set(want.map((s) => s.code));
    for (const [code, marker] of pins) if (!codes.has(code)) { marker.remove(); pins.delete(code); }
    for (const stop of want) {
      if (pins.has(stop.code)) continue;
      const pin = h('button', { type: 'button', class: 'bus-pin', 'data-pin': stop.code, 'aria-label': `${stop.name}, ${stop.road}, stop ${stop.code}`, onclick: (e) => { e.stopPropagation(); onPick(stop); } }, h('i', { 'aria-hidden': 'true' }));
      pins.set(stop.code, new window.maplibregl.Marker({ element: pin, anchor: 'center' }).setLngLat([stop.lng, stop.lat]).addTo(map));
    }
  }

  function dot(cls, at) {
    return new window.maplibregl.Marker({ element: h('span', { class: cls, 'aria-hidden': 'true' }), anchor: 'center' }).setLngLat([at.lng, at.lat]).addTo(map);
  }

  // Asked for only when this button is tapped. The place is used to move the map on this phone and goes nowhere else.
  function useLocation() {
    const refused = () => { note.textContent = REFUSED; note.hidden = false; map?.easeTo({ center: [church.lng, church.lat], zoom: MAP_ZOOM }); };
    if (!navigator.geolocation) { refused(); return; }
    locate.disabled = true;
    navigator.geolocation.getCurrentPosition((pos) => {
      locate.disabled = false;
      if (!alive || !map) return;
      const at = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      note.hidden = true;
      you?.remove();
      you = dot('bus-you', at);
      map.easeTo({ center: [at.lng, at.lat], zoom: MAP_ZOOM });
    }, () => { locate.disabled = false; if (alive) refused(); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  }

  async function build() {
    try {
      const lib = await loadLibrary();
      if (!alive) return;
      el.hidden = false; // the map needs its size before it is made
      map = new lib.Map({ container: canvas, style: MAP_STYLE, center: [church.lng, church.lat], zoom: MAP_ZOOM, minZoom: 11, maxZoom: 18, attributionControl: false, dragRotate: false, pitchWithRotate: false, scrollZoom: false, maxBounds: [[103.55, 1.15], [104.15, 1.50]] });
      map.setPadding({ right: 56 }); // keeps the middle of the map clear of the buttons
      map.touchZoomRotate.disableRotation();
      map.keyboard.disableRotation();
      canvas.querySelector('canvas')?.setAttribute('aria-label', 'Map of bus stops');
      dot('bus-church', church);
      map.on('moveend', drawPins);
      map.on('error', () => {}); // a tile that fails to arrive leaves a gap; it is not an app error
      stops = await getStops();
      if (alive) drawPins();
    } catch {
      el.hidden = true; // no map on this phone or right now: the list below still works
      try { map?.remove(); } catch { /* already gone */ }
      map = null;
    }
  }

  // Wait until the tile is near the screen: someone who never scrolls to it fetches no map.
  let watcher = null;
  function start() {
    if (typeof IntersectionObserver !== 'function') { build(); return; }
    el.hidden = false;
    watcher = new IntersectionObserver((seen) => { if (seen.some((s) => s.isIntersecting)) { watcher.disconnect(); watcher = null; build(); } }, { rootMargin: '300px' });
    watcher.observe(el);
  }

  return { el, start, stop: () => { alive = false; watcher?.disconnect(); try { map?.remove(); } catch { /* already gone */ } map = null; } };
}
