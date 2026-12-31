// The waves behind the app. Home plays the clear film; the other pages play a small copy that is already blurred. Only the one
// on screen plays, both stop while the app is in the background, and the clear film (2.4 MB) is not fetched until Home is shown.
// People who ask their phone for less motion or less data see a still picture instead, as does a phone that will not autoplay.
import { h } from './util.js';

const NONE = ['watch', 'story-post', 'daily']; // these fill the screen themselves
const FILMS = { sea: 'media/sea.mp4', frost: 'media/sea-frost.mp4' };

export const filmFor = (route) => (!route || NONE.includes(route) ? null : route === 'home' ? 'sea' : 'frost');

export function startBackdrop(root = document.querySelector('.bg')) {
  if (!root) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 761px)'); // the frosted film also fills the window beside the app
  const films = {};

  function film(name) {
    if (films[name]) return films[name];
    const video = h('video', { muted: '', loop: '', playsinline: '', 'webkit-playsinline': '', disablepictureinpicture: '', tabindex: '-1', 'aria-hidden': 'true', preload: 'auto' });
    video.muted = true; video.defaultMuted = true; video.playsInline = true; // needed for autoplay when made in script
    video.addEventListener('playing', () => video.classList.add('on'));
    video.src = FILMS[name];
    root.querySelector(`.bg-${name}`).append(video);
    films[name] = video;
    return video;
  }

  let pauseTimer = 0;
  function update() {
    clearTimeout(pauseTimer);
    const name = still.matches || navigator.connection?.saveData || document.hidden ? null : filmFor(document.body.dataset.route);
    const wanted = name ? [name, ...(wide.matches && name !== 'frost' ? ['frost'] : [])] : [];
    for (const key of wanted) film(key).play().catch(() => {}); // refused (low power mode): the still picture stays
    // The other film keeps moving while the two cross-fade, then stops.
    const stop = () => { for (const [key, video] of Object.entries(films)) if (!wanted.includes(key)) video.pause(); };
    if (name) pauseTimer = setTimeout(stop, 800); else stop();
    if (still.matches) for (const video of Object.values(films)) video.classList.remove('on');
  }

  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['data-route'] });
  document.addEventListener('visibilitychange', update);
  still.addEventListener?.('change', update);
  wide.addEventListener?.('change', update);
  update();
}
