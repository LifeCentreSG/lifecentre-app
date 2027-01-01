// A simple hash router: "#/events/youth" loads the view for "/events/:id" and calls its render(root, params).
// render() may return a function that is called when the user leaves the screen.
// A route can also be { path, redirect } to send old links somewhere else.
const compile = (path) => {
  const keys = [];
  const re = new RegExp(`^${path.replace(/:([a-zA-Z]+)/g, (_, key) => { keys.push(key); return '([^/]+)'; })}$`);
  return { re, keys };
};

function match(routes, path) {
  for (const route of routes) {
    route.compiled ??= compile(route.path);
    const m = route.compiled.re.exec(path);
    if (m) return { route, params: Object.fromEntries(route.compiled.keys.map((key, i) => [key, decodeURIComponent(m[i + 1])])) };
  }
  return null;
}

// Moving to another page: the old one softens and fades, then the new one comes into focus from the top down (css: .page-out, .page-in).
const OUT_MS = 110;
const IN_MS = 900; // the last piece has settled by then
const lessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export function startRouter({ outlet, routes, tabs = [] }) {
  let cleanup = null;
  let ticket = 0;
  let shown = null; // the view on screen
  let inTimer = 0;

  const settle = () => { clearTimeout(inTimer); outlet.classList.remove('page-in'); };
  for (const type of ['pointerdown', 'keydown']) document.addEventListener(type, settle, { capture: true, passive: true }); // a tap never waits for it

  function light(route) {
    for (const tab of tabs) {
      if (tab.dataset.route === (route.tab ?? route.name)) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
  }

  async function show() {
    const mine = ++ticket;
    const path = location.hash.slice(1).split('?')[0] || '/';
    const found = match(routes, path) ?? { route: routes[0], params: {} };
    if (found.route.redirect) { location.replace(`#${found.route.redirect}`); return; }
    const { route, params } = found;

    if (cleanup) { try { cleanup(); } catch (e) { console.warn(e); } cleanup = null; }
    light(route); // the tapped tab lights up at once
    if (!shown) document.body.dataset.route = route.name; // the app is opening: its background and tabs are right from the start

    const view = await route.load();
    if (mine !== ticket) return;
    // The app's first page, and another day or location on the same page, change straight away.
    const moving = !!shown && view !== shown && !lessMotion() && document.visibilityState === 'visible';
    settle();
    if (moving) {
      outlet.classList.add('page-out');
      await wait(OUT_MS);
      if (mine !== ticket) return;
    }
    shown = view;
    document.body.dataset.route = route.name; // also changes the background (js/backdrop.js)
    light(route);
    document.title = `${route.title} · Life Centre`;
    outlet.replaceChildren();
    outlet.classList.remove('es-on'); // the Events stack's layout, kept until its page has faded
    outlet.scrollTop = 0;
    outlet.classList.remove('page-out');
    if (moving) { outlet.classList.add('page-in'); inTimer = setTimeout(settle, IN_MS); }
    const leave = await view.render(outlet, params);
    if (mine !== ticket) { if (typeof leave === 'function') leave(); return; }
    cleanup = typeof leave === 'function' ? leave : null;
    outlet.querySelector('h1')?.focus({ preventScroll: true });
  }

  addEventListener('hashchange', show);
  return show();
}
