// The install prompt: which browser gets which offer, when the app counts as installed, and the 14-day memory of the ✕.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { browserKind, iosVersion, isInstalled, stillDismissed, offerFor, barFor, DISMISS_MS } from '../js/install.js';

const UA = {
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  androidTablet: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
  firefoxAndroid: 'Mozilla/5.0 (Android 14; Mobile; rv:131.0) Gecko/131.0 Firefox/131.0',
  safari: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 16_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.3 Mobile/15E148 Safari/604.1',
  ipadAsMac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  chromeIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.153 Mobile/15E148 Safari/604.1',
  chromeIos164: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/112.0.5615.46 Mobile/15E148 Safari/604.1',
  chromeIosOld: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/110.0.5481.83 Mobile/15E148 Safari/604.1',
  edgeIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 EdgiOS/126.0.2592.56 Mobile/15E148 Safari/605.1.15',
  firefoxIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/127.0 Mobile/15E148 Safari/605.1.15',
  instagram: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 337.0.3.24.90',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0',
};

describe('the install prompt: which browser this is', () => {
  it('tells phones from computers', () => {
    assert.equal(browserKind({ ua: UA.android }), 'phone');
    assert.equal(browserKind({ ua: UA.androidTablet }), 'phone');
    assert.equal(browserKind({ ua: UA.firefoxAndroid }), 'phone');
    assert.equal(browserKind({ ua: UA.windows }), 'computer');
    assert.equal(browserKind({ ua: UA.mac, touchPoints: 0 }), 'computer');
    assert.equal(browserKind({ ua: UA.windows, uaMobile: true }), 'phone', 'the browser says it is a phone');
    assert.equal(browserKind({}), 'computer');
  });
  it('knows Safari on iPhone and iPad, including an iPad that calls itself a Mac', () => {
    assert.equal(browserKind({ ua: UA.safari }), 'ios-safari');
    assert.equal(browserKind({ ua: UA.ipad }), 'ios-safari');
    assert.equal(browserKind({ ua: UA.ipadAsMac, touchPoints: 5 }), 'ios-safari');
  });
  it('lets Chrome and Edge add to the Home Screen from iOS 16.4, and sends every other iOS browser to Safari', () => {
    assert.equal(browserKind({ ua: UA.chromeIos }), 'ios-browser');
    assert.equal(browserKind({ ua: UA.chromeIos164 }), 'ios-browser');
    assert.equal(browserKind({ ua: UA.edgeIos }), 'ios-browser');
    assert.equal(browserKind({ ua: UA.chromeIosOld }), 'ios-open-safari', 'iOS 16.3');
    assert.equal(browserKind({ ua: UA.firefoxIos }), 'ios-open-safari');
    assert.equal(browserKind({ ua: UA.instagram }), 'ios-open-safari', 'a page opened inside another app');
    assert.deepEqual([iosVersion(UA.safari), iosVersion(UA.chromeIosOld), iosVersion(UA.ipadAsMac), iosVersion('nothing')], [[17, 5], [16, 3], [17, 5], [0, 0]]);
  });
});

describe('the install prompt: when it is offered', () => {
  const win = ({ standalone, modes = [], referrer = '' } = {}) => ({ navigator: { standalone }, document: { referrer }, matchMedia: (q) => ({ matches: modes.some((m) => q === `(display-mode: ${m})`) }) });
  it('counts the app as installed from the home screen, on iPhone, and inside the Android app', () => {
    assert.equal(isInstalled(win()), false, 'a browser tab');
    assert.equal(isInstalled(win({ modes: ['standalone'] })), true);
    assert.equal(isInstalled(win({ modes: ['fullscreen'] })), true);
    assert.equal(isInstalled(win({ standalone: true })), true, 'navigator.standalone on iPhone');
    assert.equal(isInstalled(win({ standalone: false })), false);
    assert.equal(isInstalled(win({ referrer: 'android-app://sg.lifecentre.app/' })), true);
    assert.equal(isInstalled({}), false, 'nothing to ask');
  });
  it('offers nothing on a computer or once installed, the prompt when the browser has one, and steps otherwise', () => {
    assert.equal(offerFor({ kind: 'computer', installed: false, hasPrompt: true }), null);
    assert.equal(offerFor({ kind: 'phone', installed: true, hasPrompt: true }), null);
    assert.equal(offerFor({ kind: 'ios-safari', installed: true, hasPrompt: false }), null);
    assert.equal(offerFor({ kind: 'phone', installed: false, hasPrompt: true }), 'prompt');
    assert.equal(offerFor({ kind: 'phone', installed: false, hasPrompt: false }), 'menu');
    for (const kind of ['ios-safari', 'ios-browser', 'ios-open-safari']) assert.equal(offerFor({ kind, installed: false, hasPrompt: false }), kind);
  });
  it('labels the bar Install or How to install, and shows no bar when there is nothing to open', () => {
    assert.deepEqual(barFor('prompt'), { label: 'Install' });
    for (const offer of ['ios-safari', 'ios-browser', 'ios-open-safari']) assert.deepEqual(barFor(offer), { label: 'How to install' });
    assert.equal(barFor('menu'), null);
    assert.equal(barFor(null), null);
  });
  it('keeps the bar hidden for 14 days after the ✕', () => {
    const now = Date.parse('2026-12-07T04:00:00Z');
    assert.equal(stillDismissed(now, now), true);
    assert.equal(stillDismissed(now - DISMISS_MS + 1000, now), true, 'just under 14 days');
    assert.equal(stillDismissed(now - DISMISS_MS, now), false, '14 days to the second');
    assert.equal(stillDismissed(null, now), false, 'never dismissed');
    assert.equal(stillDismissed('yesterday', now), false, 'nonsense in storage');
    assert.equal(stillDismissed(now + 86400000, now), false, 'a date in the future (the clock was changed)');
    assert.equal(DISMISS_MS, 14 * 24 * 3600 * 1000);
  });
});
