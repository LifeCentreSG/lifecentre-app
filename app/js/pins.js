// The Pinboard's pins: verses, pictures and notes a person keeps for themselves. They live only in this phone's own database
// (IndexedDB, which has room for pictures) and are never sent anywhere.
const DB = 'lc-pins';
const STORE = 'pins';
export const PIN_TYPES = ['verse', 'photo', 'note'];
export const PIN_LIMITS = { text: 600, ref: 80, caption: 120 };
const MAX_SIDE = 1400; // px: sharp full screen, a few hundred kB each
const PHOTO = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

const clean = (v, max) => String(v ?? '').trim().slice(0, max);

// Takes what the sheet holds. Returns { pin } ready to keep, or { error, field }.
export function makePin(f, { now = Date.now(), id = null } = {}) {
  if (!PIN_TYPES.includes(f.type)) return { error: 'Choose what to pin.' };
  const pin = { id: f.id || id || `p${now}-${Math.random().toString(36).slice(2, 8)}`, type: f.type, at: f.at || now };
  if (f.type === 'photo') {
    if (!PHOTO.test(f.img ?? '')) return { error: 'Choose a picture.', field: 'img' };
    return { pin: { ...pin, img: f.img, caption: clean(f.caption, PIN_LIMITS.caption) } };
  }
  const text = clean(f.text, PIN_LIMITS.text);
  if (!text) return { error: f.type === 'verse' ? 'Write the verse.' : 'Write your note.', field: 'text' };
  return { pin: { ...pin, text, ...(f.type === 'verse' ? { ref: clean(f.ref, PIN_LIMITS.ref) } : {}) } };
}

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}
async function run(mode, work) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error || new Error('not saved'));
    });
  } finally { db.close(); }
}

// Newest first.
export const listPins = () => run('readonly', (s) => s.getAll()).then((all) => all.sort((a, b) => b.at - a.at));
export const deletePin = (id) => run('readwrite', (s) => s.delete(id));
export async function savePin(pin) {
  await run('readwrite', (s) => s.put(pin));
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* not offered: pins are still saved */ } // asks the browser not to clear them when space runs low
}

// A chosen picture as a JPEG small enough to keep, the right way up.
export async function pictureForPin(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; // behind see-through pictures
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL('image/jpeg', 0.82);
}
