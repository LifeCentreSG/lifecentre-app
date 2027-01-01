// The Pinboard on Home (design: Main.dc.html): a person's own verses, pictures and notes, two across, newest first.
// Pin offers the three kinds. A verse or note opens in a sheet to change it; a picture opens full screen first.
import { h, icon } from './util.js';
import { ic } from './ui.js';
import { listPins, savePin, deletePin, makePin, pictureForPin, PIN_LIMITS } from './pins.js';

const PUSHPIN = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6l-1 6 3 3H7l3-3z"/><path d="M12 15v6"/></svg>';
const NAMES = { verse: 'verse', photo: 'picture', note: 'note' };

// Something over the whole app that keeps the keyboard inside it. Returns its close function.
function layer(wrap, dialog, opener) {
  const close = () => { wrap.remove(); try { (opener?.isConnected ? opener : document.querySelector('.pb-add'))?.focus?.({ preventScroll: true }); } catch { /* the opener may be gone */ } };
  wrap.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const items = [...dialog.querySelectorAll('input, textarea, button')].filter((el) => !el.closest('[hidden]') && el.tabIndex >= 0);
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  document.querySelector('.app').append(wrap);
  return close;
}

// "Delete" that asks once more in place. onDelete runs after "Yes, delete".
function deleteAsk(label, onDelete) {
  const ask = h('div', { class: 'sheet-confirm', hidden: '' },
    h('b', {}, 'Delete this pin for good?'),
    h('div', { class: 'sheet-confirm-row' },
      h('button', { type: 'button', class: 'btn danger', onclick: onDelete }, 'Yes, delete'),
      h('button', { type: 'button', class: 'btn', onclick: () => { ask.hidden = true; button.hidden = false; button.focus(); } }, 'Keep it')));
  const button = h('button', { type: 'button', class: 'sheet-delete', onclick: () => { ask.hidden = false; button.hidden = true; ask.querySelector('button').focus(); } }, label);
  return [button, ask];
}

export function createPinboard() {
  let pins = [];
  let close = null;
  let alive = true;
  const show = (fn) => { close?.(); close = fn; };

  const kinds = h('div', { class: 'pb-kinds glass', id: 'pin-kinds', hidden: '' },
    [['verse', 'Verse', 'verse'], ['photo', 'Picture', 'image'], ['note', 'Note', 'edit']].map(([type, label, pic]) => h('button', { type: 'button', onclick: () => { setKinds(false); openSheet({ type }); } }, ic(pic, 20), label)));
  const add = h('button', { type: 'button', class: 'pb-add lg', 'aria-expanded': 'false', 'aria-controls': 'pin-kinds', onclick: () => setKinds(kinds.hidden) }, ic('plus', 16, 2.4), 'Pin');
  const setKinds = (open) => { kinds.hidden = !open; add.setAttribute('aria-expanded', String(open)); };
  const board = h('div', { class: 'pb-board' });
  const el = h('section', { class: 'pinboard', 'aria-labelledby': 'pins-h' },
    h('div', { class: 'pb-head' }, h('h2', { id: 'pins-h' }, 'Pinboard'), add), kinds, board);

  function tile(p) {
    const photo = p.type === 'photo';
    return h('button', { type: 'button', class: `pb-tile pb-${p.type}`, 'data-pin': p.id, 'aria-haspopup': 'dialog', onclick: () => (photo ? openPicture(p) : openSheet(p)) },
      photo ? h('img', { src: p.img, alt: p.caption ? '' : 'Pinned picture', loading: 'lazy' }) : null,
      photo ? (p.caption ? h('span', { class: 'pb-caption' }, p.caption) : null) : h('span', { class: 'pb-text' }, p.type === 'verse' ? `“${p.text}”` : p.text),
      p.type === 'verse' && p.ref ? h('span', { class: 'pb-ref' }, p.ref) : null,
      h('span', { class: 'pb-mark' }, icon(PUSHPIN)));
  }
  const draw = () => board.replaceChildren(...(pins.length ? pins.map(tile) : [h('p', { class: 'pb-none glass' }, 'Nothing pinned yet.')]));
  const refresh = async () => { try { pins = await listPins(); } catch { pins = []; } if (alive) draw(); };

  // Add a pin ({ type }) or change one (the pin itself).
  function openSheet(p) {
    const editing = !!p.id;
    const f = { text: '', ref: '', caption: '', img: '', ...p };
    const heading = `${editing ? 'Change your' : 'Pin a'} ${NAMES[f.type]}`;
    const opener = editing ? board.querySelector(`[data-pin="${p.id}"]`) : add;
    const error = h('p', { class: 'note bk-error', role: 'alert', hidden: '' });
    const complain = (text) => { error.textContent = text; error.hidden = false; };
    const field = (label, control) => h('label', { class: 'bk-field' }, h('span', {}, label), control);
    const typed = (key) => ({ name: `pin-${key}`, maxlength: PIN_LIMITS[key], oninput: (e) => { f[key] = e.target.value; } });

    let first;
    const parts = [];
    if (f.type === 'photo') {
      const preview = h('img', { class: 'pb-preview', alt: 'Your picture', hidden: '' });
      const pickLabel = h('span', {}, 'Choose a picture');
      const drop = h('span', { class: 'pb-pick' }, preview, h('span', { class: 'pb-pick-label' }, ic('image', 20), pickLabel));
      const showImg = () => { if (!f.img) return; preview.src = f.img; preview.hidden = false; pickLabel.textContent = 'Change picture'; };
      first = h('input', { type: 'file', accept: 'image/*', name: 'pin-img', 'aria-label': 'Choose a picture', onchange: async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        error.hidden = true;
        try { f.img = await pictureForPin(file); showImg(); } catch { complain('That picture could not be opened. Try another one.'); }
      } });
      showImg();
      parts.push(h('label', { class: 'pb-file' }, first, drop), field('Caption (optional)', h('input', { type: 'text', autocomplete: 'off', value: f.caption, ...typed('caption') })));
    } else {
      first = h('textarea', { class: 'cr-area', rows: '4', ...typed('text') }, f.text);
      parts.push(field(f.type === 'verse' ? 'Verse' : 'Note', first));
      if (f.type === 'verse') parts.push(field('Reference (optional)', h('input', { type: 'text', autocomplete: 'off', value: f.ref, ...typed('ref') })));
    }

    let saving = false;
    const save = async () => {
      if (saving) return;
      const made = makePin(f);
      if (made.error) { complain(made.error); if (f.type !== 'photo') first.focus(); return; }
      saving = true;
      try { await savePin(made.pin); await refresh(); shut(); } catch { complain('Not saved. This phone may be out of space.'); }
      saving = false;
    };
    const wrap = h('div', { class: 'sheet-wrap task-sheet pb-sheet' });
    const dialog = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': heading },
      h('div', { class: 'sheet-top' }, h('h2', {}, heading), h('button', { type: 'button', class: 'round-btn sheet-x', 'aria-label': 'Close', onclick: () => shut() }, ic('close', 18, 2.2))),
      h('form', { class: 'bk-form', novalidate: '', onsubmit: (e) => { e.preventDefault(); save(); } }, parts, error, h('button', { type: 'submit', class: 'sheet-done' }, 'Save')),
      editing ? deleteAsk('Delete this pin', () => remove(p.id, () => shut(), complain)) : null);
    wrap.append(h('button', { type: 'button', class: 'sheet-back', 'aria-label': 'Close', tabindex: '-1', onclick: () => shut() }), dialog);
    const shut = layer(wrap, dialog, opener);
    show(shut);
    first.focus({ preventScroll: true });
  }

  function openPicture(p) {
    const wrap = h('div', { class: 'pb-view', role: 'dialog', 'aria-modal': 'true', 'aria-label': p.caption || 'Pinned picture' });
    const error = h('p', { class: 'note bk-error', role: 'alert', hidden: '' });
    const x = h('button', { type: 'button', class: 'pb-view-x', 'aria-label': 'Close', onclick: () => shut() }, ic('close', 20, 2.2));
    wrap.append(x, h('img', { src: p.img, alt: p.caption || 'Pinned picture' }),
      h('div', { class: 'pb-view-foot' }, p.caption ? h('p', {}, p.caption) : null, error,
        h('button', { type: 'button', class: 'pb-view-edit', onclick: () => { shut(); openSheet(p); } }, 'Change'),
        ...deleteAsk('Delete', () => remove(p.id, () => shut(), (t) => { error.textContent = t; error.hidden = false; }))));
    const shut = layer(wrap, wrap, board.querySelector(`[data-pin="${p.id}"]`));
    show(shut);
    x.focus();
  }

  async function remove(id, after, complain) {
    try { await deletePin(id); await refresh(); after(); } catch { complain('Not deleted. Please try again.'); }
  }

  draw();
  refresh();
  return { el, stop: () => { alive = false; close?.(); } };
}
