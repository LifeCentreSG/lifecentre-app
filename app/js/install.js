// The install prompt: for people who open the app in a phone browser, a slim bar on Home (and a row in Account) that helps
// them add it to their home screen. Never shown inside the installed app, and never on a computer.
// - Android and other browsers that offer their own install prompt (the beforeinstallprompt event): the button opens it.
// - iPhone and iPad: there is no such prompt, so the button opens a short sheet with the two taps to make.
// The ✕ hides the bar for 14 days, remembered on the phone. The launch pop-up goes first: on a visit where it showed,
// the bar waits until the next visit.
import { h, icon } from './util.js';
import { ic } from './ui.js';
import { load, save, INSTALL_DISMISSED } from './local.js';

export const DISMISS_MS = 14 * 86400000;
export const BAR_DELAY = 3000; // how long after Home is drawn the bar appears
const POPUP_WAIT = 4000; // how much longer the bar waits to hear whether the launch pop-up is showing
const HOST = 'app.lifecentre.sg';

// ---- What is this browser? Plain functions, tested in app/tests/install.test.mjs ----

// iOS apps that show web pages without an "Add to Home Screen" of their own.
const IOS_NO_ADD = /FxiOS|OPiOS|OPT\/|GSA\/|FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|WhatsApp|DuckDuckGo|YaBrowser|Brave|TikTok|musical_ly|Snapchat|Twitter|LinkedInApp/i;

// [major, minor] of iOS from the user agent, or [0, 0].
export function iosVersion(ua) {
  const m = /\bOS (\d+)[_.](\d+)/.exec(ua) ?? /\bVersion\/(\d+)\.(\d+)/.exec(ua);
  return m ? [Number(m[1]), Number(m[2])] : [0, 0];
}

// 'computer', 'phone' (Android and other phone browsers), or on iPhone and iPad: 'ios-safari', 'ios-browser' (Chrome or
// Edge on iOS 16.4 and later, which have Add to Home Screen in their Share menu) or 'ios-open-safari' (everything else).
export function browserKind({ ua = '', touchPoints = 0, uaMobile = false } = {}) {
  // An iPad asks for desktop sites by default and then calls itself a Mac: only the touch screen gives it away.
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1);
  if (ios) {
    if (/CriOS|EdgiOS/.test(ua)) {
      const [major, minor] = iosVersion(ua);
      return major > 16 || (major === 16 && minor >= 4) ? 'ios-browser' : 'ios-open-safari';
    }
    return !IOS_NO_ADD.test(ua) && /Version\/[\d.]+/.test(ua) && /Safari\//.test(ua) ? 'ios-safari' : 'ios-open-safari';
  }
  return /Android|Mobile|Tablet/i.test(ua) || uaMobile ? 'phone' : 'computer';
}

// Already running as the installed app (from the home screen, or the Android app that wraps this site)?
export function isInstalled(win = globalThis) {
  try {
    if (win.navigator?.standalone === true) return true; // iPhone and iPad
    if (String(win.document?.referrer ?? '').startsWith('android-app://')) return true;
    return ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some((mode) => win.matchMedia(`(display-mode: ${mode})`).matches);
  } catch {
    return false;
  }
}

// Whether a ✕ at `at` still hides the bar at `now`.
export const stillDismissed = (at, now = Date.now()) => typeof at === 'number' && at <= now && now - at < DISMISS_MS;

// What can be offered: null (nothing: a computer, or already installed), 'prompt' (the browser's own install prompt),
// 'ios-safari' / 'ios-browser' / 'ios-open-safari' (a sheet of steps), or 'menu' (a phone browser with no prompt to open).
export function offerFor({ kind, installed, hasPrompt }) {
  if (kind === 'computer' || installed) return null;
  if (hasPrompt) return 'prompt';
  return kind === 'phone' ? 'menu' : kind;
}

// The bar is for the offers that have something to open straight away.
export const barFor = (offer) => (offer && offer !== 'menu' ? { label: offer === 'prompt' ? 'Install' : 'How to install' } : null);

// ---- This phone, now ----

let saved = null; // the browser's install prompt, kept from beforeinstallprompt until the button is tapped
let installedNow = false; // installed during this visit
let popupThisVisit = false; // the launch pop-up showed during this visit
let popupKnown = () => {};
const popupReady = new Promise((done) => { popupKnown = done; });
const listeners = new Set();

const kindHere = () => browserKind({ ua: navigator.userAgent, touchPoints: navigator.maxTouchPoints, uaMobile: navigator.userAgentData?.mobile === true });
export const installOffer = () => offerFor({ kind: kindHere(), installed: installedNow || isInstalled(window), hasPrompt: !!saved });

function changed() {
  syncBar();
  for (const fn of listeners) fn();
}

// Tells a screen when the offer changes (the browser's prompt arrived, or the app was installed). Returns a stop function.
export function onInstallChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Called once at start. The browser's own small install banner is replaced by ours.
export function watchInstall() {
  if (kindHere() === 'computer') return;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); saved = e; changed(); });
  window.addEventListener('appinstalled', () => { saved = null; installedNow = true; changed(); });
}

// Called each time the launch pop-up has decided: `shown` is true when it opened.
export function launchPopupSettled(shown) {
  if (shown) popupThisVisit = true;
  popupKnown();
  syncBar();
}

// ---- The bar on Home ----

let bar = null;
let onHome = false;
let due = false; // Home has been open long enough
let visit = 0; // each time Home opens
let timer;

const SHARE_IOS = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 14.5V2.8M8.4 6.2 12 2.6l3.6 3.6"/><path d="M8.5 9.5H7A1.5 1.5 0 0 0 5.5 11v8.5A1.5 1.5 0 0 0 7 21h10a1.5 1.5 0 0 0 1.5-1.5V11A1.5 1.5 0 0 0 17 9.5h-1.5"/></svg>';
const ADD_IOS = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5"/><path d="M12 8v8M8 12h8"/></svg>';
const MENU_DOTS = '<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg>';

function removeBar() {
  if (!bar) return;
  const held = bar.contains(document.activeElement);
  bar.remove();
  bar = null;
  document.body.classList.remove('has-install-bar');
  if (held) document.getElementById('page-title')?.focus({ preventScroll: true }); // the keyboard goes back to the page
}

function syncBar() {
  if (typeof document === 'undefined') return;
  const look = barFor(installOffer());
  const show = look && onHome && due && !popupThisVisit && !document.querySelector('.pu-layer') && !stillDismissed(load(INSTALL_DISMISSED, null));
  if (!show) { removeBar(); return; }
  if (bar) { bar.querySelector('.ins-go').textContent = look.label; return; }
  const go = h('button', { type: 'button', class: 'btn primary ins-go', onclick: () => openInstall(go) }, look.label);
  bar = h('section', { class: 'ins-bar', 'aria-label': 'Install the app' },
    h('img', { class: 'ins-icon', src: 'icons/icon-192.png', alt: '', width: '36', height: '36' }),
    h('p', { class: 'ins-text' }, 'Get the Life Centre app'),
    go,
    h('button', { type: 'button', class: 'ins-x', 'aria-label': 'Not now: hide this for 14 days', onclick: () => { save(INSTALL_DISMISSED, Date.now()); syncBar(); } }, ic('close', 18, 2.2)));
  // Before the tab bar, so the keyboard reaches it after the page and before the tabs.
  const tabbar = document.querySelector('.tabbar');
  if (tabbar) tabbar.before(bar); else document.querySelector('.app')?.append(bar);
  document.body.classList.add('has-install-bar');
}

// Home calls this when it is drawn; the function it returns is called when Home is left.
export function startInstallBar({ delay = BAR_DELAY } = {}) {
  const mine = ++visit;
  onHome = true;
  due = false;
  clearTimeout(timer);
  timer = setTimeout(async () => {
    // The pop-up goes first: wait to hear whether it is showing (not for ever, in case the connection is slow).
    await Promise.race([popupReady, new Promise((done) => setTimeout(done, POPUP_WAIT))]);
    if (mine !== visit || !onHome) return;
    due = true;
    syncBar();
  }, delay);
  return () => {
    if (mine !== visit) return;
    onHome = false;
    due = false;
    clearTimeout(timer);
    syncBar();
  };
}

// ---- The button: the browser's prompt, or the sheet of steps ----

// Opens whatever this browser offers. Resolves with a function that closes the sheet, or null when there is no sheet.
export async function openInstall(opener) {
  const offer = installOffer();
  if (!offer) return null;
  if (offer !== 'prompt') return openInstallSheet(offer, opener);
  const event = saved;
  saved = null; // a prompt can be used once
  try {
    const choice = (await event.prompt()) ?? (await event.userChoice);
    if (choice?.outcome === 'accepted') installedNow = true;
    else if (choice?.outcome === 'dismissed') save(INSTALL_DISMISSED, Date.now()); // "no" to the browser is "not now" to the bar too
  } catch { /* the browser would not open it */ }
  changed();
  return null;
}

const STEPS = {
  'ios-safari': [
    [SHARE_IOS, 'ios', 'Tap the Share button', 'It is in Safari’s toolbar. If you can’t see it, tap ••• first.'],
    [ADD_IOS, 'ios', 'Tap “Add to Home Screen”, then Add', 'Scroll down the list to find it.'],
  ],
  'ios-browser': [
    [SHARE_IOS, 'ios', 'Tap the Share button', 'It is at the end of the address bar, or in the browser’s menu.'],
    [ADD_IOS, 'ios', 'Tap “Add to Home Screen”, then Add', 'Scroll down the list to find it.'],
  ],
  menu: [
    [MENU_DOTS, '', 'Open your browser’s menu', 'Usually three dots at the top or bottom of the screen.'],
    [ADD_IOS, '', 'Tap “Add to Home screen” or “Install app”', 'Then confirm.'],
  ],
};

export function openInstallSheet(offer, opener) {
  const wrap = h('div', { class: 'sheet-wrap ins-sheet' });
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    wrap.remove();
    try { if (opener?.isConnected) opener.focus({ preventScroll: true }); else document.getElementById('page-title')?.focus({ preventScroll: true }); } catch { /* gone */ }
  };
  const x = h('button', { type: 'button', class: 'round-btn sheet-x', 'aria-label': 'Close', onclick: close }, ic('close', 18, 2.2));
  let body;
  if (STEPS[offer]) {
    body = h('ol', { class: 'ins-steps' }, STEPS[offer].map(([markup, cls, title, hint], i) => h('li', {},
      h('span', { class: `ins-step-ic ${cls}`.trim(), 'aria-hidden': 'true' }, icon(markup)),
      h('span', { class: 'ins-step-text' }, h('b', {}, `${i + 1}. ${title}`), h('small', {}, hint)))));
  } else {
    // An iOS browser with no Add to Home Screen of its own.
    const label = h('span', {}, 'Copy the address');
    const copy = h('button', { type: 'button', class: 'btn ins-copy', onclick: async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(`https://${HOST}/`); ok = true; } catch {
        // Clipboard blocked (common inside other apps): copy from a hidden field instead.
        const field = h('textarea', { 'aria-hidden': 'true', tabindex: '-1', readonly: '', style: 'position:fixed;opacity:0;left:-9999px' });
        field.value = `https://${HOST}/`;
        document.body.append(field);
        field.select();
        try { ok = document.execCommand('copy'); } catch { /* not supported: the address is on screen to type */ }
        field.remove();
        copy.focus({ preventScroll: true });
      }
      label.textContent = ok ? 'Copied' : 'Could not copy';
      setTimeout(() => { label.textContent = 'Copy the address'; }, 2000);
    } }, ic('copy', 16, 2), label);
    body = h('div', { class: 'ins-safari' },
      h('p', {}, 'This browser can’t add apps to the Home Screen. Open ', h('b', {}, HOST), ' in Safari instead, then tap “How to install” there.'),
      copy);
  }
  const done = h('button', { type: 'button', class: 'sheet-done', onclick: close }, 'Done');
  const dialog = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ins-title' },
    h('div', { class: 'sheet-top' }, h('h2', { id: 'ins-title' }, 'Install the Life Centre app'), x),
    body, done);
  // Escape closes it, and the keyboard stays inside while it is open.
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const stops = [...dialog.querySelectorAll('button')];
    const i = stops.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); stops.at(-1).focus(); }
    else if (!e.shiftKey && (i === -1 || i === stops.length - 1)) { e.preventDefault(); stops[0].focus(); }
  }
  document.addEventListener('keydown', onKey, true);
  wrap.append(h('button', { type: 'button', class: 'sheet-back', 'aria-label': 'Close', tabindex: '-1', onclick: close }), dialog);
  (document.querySelector('.app') ?? document.body).append(wrap);
  x.focus();
  return close;
}
